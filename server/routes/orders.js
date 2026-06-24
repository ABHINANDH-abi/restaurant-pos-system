const express = require("express");
const router = express.Router();
const prisma = require("../db");
const { getIsSalesActive } = require("../shiftState");
const { emitToStore } = require("../socket");

// Get all orders with details for the kitchen list
router.get("/", async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      where: {
        store_name: req.storeName
      },
      include: {
        order_items: {
          include: {
            products: true,
          },
        },
        payments: true,
      },
      orderBy: {
        id: "desc",
      },
    });

    // Format fields for frontend consumption
    const formattedOrders = orders.map((order) => ({
      id: order.id,
      bill_no: order.bill_no || order.id,
      table_number: order.table_number,
      order_type: order.order_type,
      status: order.status,
      total_amount: parseFloat(order.total_amount),
      discount: parseFloat(order.discount || 0),
      created_at: order.created_at,
      notes: order.notes || "",
      items: order.order_items.map((item) => ({
        id: item.id,
        product_id: item.product_id,
        product_name: item.products.name,
        quantity: item.quantity,
        price: parseFloat(item.price),
      })),
      payment: order.payments.length > 0 ? {
        id: order.payments[0].id,
        method: order.payments[0].payment_method,
        amount: parseFloat(order.payments[0].amount),
        status: order.payments[0].status,
        paid_at: order.payments[0].paid_at,
      } : null,
    }));

    res.json(formattedOrders);
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({ success: false, message: "Error fetching orders" });
  }
});

// Create a new order (saves order, items, and payment status)
router.post("/create", async (req, res) => {
  try {
    // 1. Verify shift status before continuing
    if (!getIsSalesActive()) {
      return res.status(400).json({
        success: false,
        message: "Sales are currently closed for the day. Please open a daily sales shift first.",
      });
    }

    const {
      table_number,
      order_type,
      payment_method,
      items,
      total_amount,
      discount,
      status, // Accepting status from frontend
      employee_name,
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: "Order must contain items" });
    }

    const calculatedTotal = parseFloat(total_amount) || 0;
    const initialStatus = status || "pending"; // Default to pending for kitchen visibility

    // Execute order creation sequence in a database transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Get the next bill number
      let nextBillNo;
      const seqExists = await tx.invoice_sequence.findUnique({
        where: { name: "invoice" }
      });
      
      if (!seqExists) {
        // If sequence doesn't exist, initialize it
        const maxOrder = await tx.orders.aggregate({
          _max: { id: true }
        });
        
        let initialVal = maxOrder._max.id || 0;
        
        // Also check archived days
        const lastArchive = await tx.archived_days.findFirst({
          orderBy: { id: "desc" }
        });
        
        if (lastArchive) {
          try {
            const bills = JSON.parse(lastArchive.bills_json);
            if (Array.isArray(bills) && bills.length > 0) {
              const maxArchivedId = Math.max(...bills.map(b => parseInt(b.bill_no || b.id || 0)));
              if (maxArchivedId > initialVal) {
                initialVal = maxArchivedId;
              }
            }
          } catch (e) {
            console.error("Error parsing last archive to init invoice sequence:", e);
          }
        }
        
        const createdSeq = await tx.invoice_sequence.create({
          data: { name: "invoice", val: initialVal + 1 }
        });
        nextBillNo = createdSeq.val;
      } else {
        // Increment existing sequence
        const updatedSeq = await tx.invoice_sequence.update({
          where: { name: "invoice" },
          data: { val: { increment: 1 } }
        });
        nextBillNo = updatedSeq.val;
      }

      // 2. Create order
      const newOrder = await tx.orders.create({
        data: {
          bill_no: nextBillNo,
          table_number: table_number || null,
          order_type: order_type || "Dine In",
          status: initialStatus,
          total_amount: calculatedTotal,
          employee_name: employee_name || null,
          notes: req.body.notes || null,
          store_name: req.storeName,
          employee_rating: req.body.employee_rating ? parseInt(req.body.employee_rating) : null,
          discount: parseFloat(discount) || 0,
        },
      });

      // 2. Create order items and decrement product stocks
      const itemPromises = items.map(async (item) => {
        const productId = parseInt(item.product_id || item.id);
        const qty = parseInt(item.quantity || item.qty);

        // Decrement product stock inside database
        await tx.products.update({
          where: { id: productId },
          data: {
            stock: {
              decrement: qty,
            },
          },
        });

        return tx.order_items.create({
          data: {
            order_id: newOrder.id,
            product_id: productId,
            quantity: qty,
            price: parseFloat(item.price),
          },
        });
      });
      await Promise.all(itemPromises);

      // 3. Create payment record
      await tx.payments.create({
        data: {
          order_id: newOrder.id,
          payment_method: payment_method || "Cash",
          amount: calculatedTotal,
          status: initialStatus === "completed" ? "paid" : "pending",
        },
      });

      return { newOrder };
    });

    // Real-time push: notify all clients in the store about the new order
    emitToStore(req.storeName, "order_update", { action: "created", orderId: result.newOrder.id });

    // Try to silently print KOT if order is pending
    if (initialStatus === "pending") {
      const { printKOT } = require("../utils/printer");
      try {
        await printKOT(req.body);
      } catch (printErr) {
        console.error("Silent KOT Print failed (Kitchen Printer Offline):", printErr.message);
        // We don't fail the order if the printer is offline
      }
    }

    res.json({
      success: true,
      message: "Order registered successfully",
      orderId: result.newOrder.id,
    });
  } catch (error) {
    console.error("Error creating order:", error);
    res.status(500).json({ success: false, message: "Server error creating order" });
  }
});

// Update order status (used by kitchen staff to progress statuses)
router.patch("/:id/status", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, discount, total_amount } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, message: "Status is required" });
    }

    const dataUpdate = {
      status,
      employee_rating: req.body.employee_rating !== undefined ? parseInt(req.body.employee_rating) : undefined,
    };

    if (discount !== undefined) {
      dataUpdate.discount = parseFloat(discount);
    }
    if (total_amount !== undefined) {
      dataUpdate.total_amount = parseFloat(total_amount);
    }

    const updatedOrder = await prisma.orders.update({
      where: { id },
      data: dataUpdate,
    });

    // Also update payment status to 'paid' if the order is completed, and sync payment amounts
    if (status === "completed") {
      const paymentUpdate = { status: "paid" };
      if (req.body.payment_method) {
        paymentUpdate.payment_method = req.body.payment_method;
      }
      if (total_amount !== undefined) {
        paymentUpdate.amount = parseFloat(total_amount);
      }
      await prisma.payments.updateMany({
        where: { order_id: id },
        data: paymentUpdate,
      });
    } else if (total_amount !== undefined) {
      // Sync payment amount even if not yet paid (e.g. printed status)
      await prisma.payments.updateMany({
        where: { order_id: id },
        data: {
          amount: parseFloat(total_amount),
        },
      });
    }

    // Real-time push: notify all clients about status change
    emitToStore(req.storeName, "order_update", { action: "status_changed", orderId: id, status });

    res.json({
      success: true,
      message: `Order status updated to ${status}`,
      order: updatedOrder,
    });
  } catch (error) {
    console.error("Error updating order status:", error);
    res.status(500).json({ success: false, message: "Error updating order status" });
  }
});

// Submit or update order employee rating (called by public customer rating screen)
router.patch("/:id/rating", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { rating } = req.body;

    if (rating === undefined || rating === null) {
      return res.status(400).json({ success: false, message: "Rating is required" });
    }

    const ratingVal = parseInt(rating);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ success: false, message: "Rating must be an integer between 1 and 5" });
    }

    // 1. Try to update active order
    const activeOrder = await prisma.orders.findUnique({
      where: { id }
    });

    if (activeOrder) {
      const updated = await prisma.orders.update({
        where: { id },
        data: { employee_rating: ratingVal }
      });
      return res.json({ success: true, message: "Rating saved successfully", order: updated });
    }

    // 2. Try to update archived order in archived_days
    const archives = await prisma.archived_days.findMany();
    let foundAndUpdated = false;

    for (const archive of archives) {
      try {
        const bills = JSON.parse(archive.bills_json);
        if (Array.isArray(bills)) {
          const index = bills.findIndex(b => b.id === id);
          if (index !== -1) {
            bills[index].employee_rating = ratingVal;
            
            await prisma.archived_days.update({
              where: { id: archive.id },
              data: {
                bills_json: JSON.stringify(bills)
              }
            });
            foundAndUpdated = true;
            break;
          }
        }
      } catch (e) {
        console.error("Error updating archived rating:", e);
      }
    }

    if (foundAndUpdated) {
      return res.json({ success: true, message: "Archived rating saved successfully" });
    }

    res.status(404).json({ success: false, message: "Order not found in active or archived records." });
  } catch (error) {
    console.error("Error saving rating:", error);
    res.status(500).json({ success: false, message: "Server error saving rating" });
  }
});

// Get single order details
router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const order = await prisma.orders.findFirst({
      where: {
        id,
        store_name: req.storeName,
      },
      include: {
        order_items: {
          include: {
            products: true,
          },
        },
        payments: true,
      },
    });

    if (!order) {
      // Look up in archived_days
      const archives = await prisma.archived_days.findMany();
      let archivedOrder = null;
      for (const arch of archives) {
        try {
          const bills = JSON.parse(arch.bills_json);
          if (Array.isArray(bills)) {
            const found = bills.find(b => b.id === id);
            if (found) {
              archivedOrder = found;
              break;
            }
          }
        } catch (e) {
          console.error(e);
        }
      }

      if (!archivedOrder) {
        return res.status(404).json({ success: false, message: "Order not found" });
      }

      const formattedOrder = {
        id: archivedOrder.id,
        bill_no: archivedOrder.bill_no || archivedOrder.id,
        table_number: archivedOrder.table_number,
        order_type: archivedOrder.order_type,
        status: archivedOrder.status,
        total_amount: parseFloat(archivedOrder.total_amount),
        discount: parseFloat(archivedOrder.discount || 0),
        created_at: archivedOrder.created_at,
        notes: archivedOrder.notes || "",
        items: (archivedOrder.order_items || archivedOrder.items || []).map((item) => ({
          id: item.id,
          product_id: item.product_id,
          product_name: item.products?.name || "Item",
          quantity: item.quantity,
          price: parseFloat(item.price),
        })),
        payment: archivedOrder.payments && archivedOrder.payments.length > 0 ? {
          id: archivedOrder.payments[0].id,
          method: archivedOrder.payments[0].payment_method,
          amount: parseFloat(archivedOrder.payments[0].amount),
          status: archivedOrder.payments[0].status,
          paid_at: archivedOrder.payments[0].paid_at,
        } : null,
      };

      return res.json(formattedOrder);
    }

    const formattedOrder = {
      id: order.id,
      bill_no: order.bill_no || order.id,
      table_number: order.table_number,
      order_type: order.order_type,
      status: order.status,
      total_amount: parseFloat(order.total_amount),
      discount: parseFloat(order.discount || 0),
      created_at: order.created_at,
      notes: order.notes || "",
      items: order.order_items.map((item) => ({
        id: item.id,
        product_id: item.product_id,
        product_name: item.products.name,
        quantity: item.quantity,
        price: parseFloat(item.price),
      })),
      payment: order.payments.length > 0 ? {
        id: order.payments[0].id,
        method: order.payments[0].payment_method,
        amount: parseFloat(order.payments[0].amount),
        status: order.payments[0].status,
        paid_at: order.payments[0].paid_at,
      } : null,
    };

    res.json(formattedOrder);
  } catch (error) {
    console.error("Error fetching order details:", error);
    res.status(500).json({ success: false, message: "Error fetching order details" });
  }
});

// Edit an existing order (updates items, adjusts stocks, recalculates total)
router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { items, total_amount, discount, payment_method } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: "Order must contain items" });
    }

    const calculatedTotal = parseFloat(total_amount) || 0;
    const discountVal = parseFloat(discount) || 0;

    // Fetch existing order items to restore product stocks before updating
    const existingOrder = await prisma.orders.findFirst({
      where: {
        id,
        store_name: req.storeName,
      },
      include: { order_items: true },
    });

    if (!existingOrder) {
      // Lookup in archived_days
      const archives = await prisma.archived_days.findMany();
      let foundArchive = null;
      let parsedBills = null;
      let archivedOrderIndex = -1;

      for (const arch of archives) {
        try {
          const bills = JSON.parse(arch.bills_json);
          if (Array.isArray(bills)) {
            const idx = bills.findIndex(b => b.id === id);
            if (idx !== -1) {
              foundArchive = arch;
              parsedBills = bills;
              archivedOrderIndex = idx;
              break;
            }
          }
        } catch (e) {
          console.error(e);
        }
      }

      if (!foundArchive) {
        return res.status(404).json({ success: false, message: "Order not found" });
      }

      const archivedOrder = parsedBills[archivedOrderIndex];
      const oldItems = archivedOrder.order_items || archivedOrder.items || [];

      // Perform stock operations and archive JSON rewrite in a prisma transaction
      await prisma.$transaction(async (tx) => {
        // 1. Restore product stocks for old items
        for (const item of oldItems) {
          await tx.products.update({
            where: { id: item.product_id },
            data: {
              stock: {
                increment: item.quantity,
              },
            },
          });
        }

        // 2. Deduct product stocks for new items
        for (const item of items) {
          const productId = parseInt(item.product_id || item.id);
          const qty = parseInt(item.quantity || item.qty);
          await tx.products.update({
            where: { id: productId },
            data: {
              stock: {
                decrement: qty,
              },
            },
          });
        }

        // Fetch products to build formatted items inside archive JSON
        const productIds = items.map(item => parseInt(item.product_id || item.id));
        const dbProducts = await tx.products.findMany({
          where: { id: { in: productIds } }
        });
        const productMap = {};
        dbProducts.forEach(p => { productMap[p.id] = p; });

        const updatedOrderItems = items.map((item, index) => {
          const productId = parseInt(item.product_id || item.id);
          return {
            id: -(index + 1),
            order_id: id,
            product_id: productId,
            quantity: parseInt(item.quantity || item.qty),
            price: parseFloat(item.price),
            products: productMap[productId] || null
          };
        });

        // 3. Update the archived order properties in the array
        archivedOrder.total_amount = calculatedTotal;
        archivedOrder.discount = discountVal;
        archivedOrder.notes = req.body.notes !== undefined ? req.body.notes : archivedOrder.notes;
        archivedOrder.employee_rating = req.body.employee_rating !== undefined ? parseInt(req.body.employee_rating) : archivedOrder.employee_rating;
        archivedOrder.order_items = updatedOrderItems;
        archivedOrder.payments = [{
          id: -1,
          order_id: id,
          payment_method: payment_method || "Cash",
          amount: calculatedTotal,
          status: "paid",
          paid_at: new Date()
        }];

        // Re-calculate the archive totals
        const newTotalAmount = parsedBills.reduce((sum, b) => sum + parseFloat(b.total_amount || 0), 0);

        // 4. Update the archive record in db
        await tx.archived_days.update({
          where: { id: foundArchive.id },
          data: {
            total_amount: newTotalAmount,
            bills_json: JSON.stringify(parsedBills)
          }
        });
      });

      return res.json({
        success: true,
        message: "Archived order updated successfully",
        orderId: id,
      });
    }

    await prisma.$transaction(async (tx) => {
      // 1. Restore product stocks for previous items in this order
      for (const item of existingOrder.order_items) {
        await tx.products.update({
          where: { id: item.product_id },
          data: {
            stock: {
              increment: item.quantity,
            },
          },
        });
      }

      // 2. Delete all existing order_items for this order
      await tx.order_items.deleteMany({
        where: { order_id: id },
      });

      // 3. Create new order items and decrement product stocks
      for (const item of items) {
        const productId = parseInt(item.product_id || item.id);
        const qty = parseInt(item.quantity || item.qty);

        await tx.products.update({
          where: { id: productId },
          data: {
            stock: {
              decrement: qty,
            },
          },
        });

        await tx.order_items.create({
          data: {
            order_id: id,
            product_id: productId,
            quantity: qty,
            price: parseFloat(item.price),
          },
        });
      }

      // 4. Update the order total amount, discount and notes
      await tx.orders.update({
        where: { id },
        data: {
          total_amount: calculatedTotal,
          discount: discountVal,
          notes: req.body.notes !== undefined ? req.body.notes : undefined,
          employee_rating: req.body.employee_rating !== undefined ? parseInt(req.body.employee_rating) : undefined,
        },
      });

      // 5. Update or create the payment record
      const existingPayment = await tx.payments.findFirst({
        where: { order_id: id },
      });

      if (existingPayment) {
        await tx.payments.update({
          where: { id: existingPayment.id },
          data: {
            amount: calculatedTotal,
            payment_method: payment_method || existingPayment.payment_method,
          },
        });
      } else {
        await tx.payments.create({
          data: {
            order_id: id,
            payment_method: payment_method || "Cash",
            amount: calculatedTotal,
            status: "pending",
          },
        });
      }
    });

    // Real-time push: notify all clients about edited order
    emitToStore(req.storeName, "order_update", { action: "edited", orderId: id });

    // Try to silently print KOT if order is edited and still pending
    if (!req.body.status || req.body.status === "pending") {
      const { printKOT } = require("../utils/printer");
      try {
        await printKOT(req.body);
      } catch (printErr) {
        console.error("Silent KOT Print failed (Kitchen Printer Offline):", printErr.message);
      }
    }

    res.json({
      success: true,
      message: "Order updated successfully",
      orderId: id,
    });
  } catch (error) {
    console.error("Error editing order:", error);
    res.status(500).json({ success: false, message: "Server error editing order" });
  }
});

// PATCH /orders/:id/date - Update the order creation date
router.patch("/:id/date", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { created_at } = req.body;

    if (!created_at) {
      return res.status(400).json({ success: false, message: "Date is required" });
    }

    const newDate = new Date(created_at);

    // 1. Check if it's an active order
    const activeOrder = await prisma.orders.findFirst({
      where: { id },
    });

    if (activeOrder) {
      const updatedOrder = await prisma.orders.update({
        where: { id },
        data: { created_at: newDate },
      });
      return res.json({
        success: true,
        message: "Order date updated successfully",
        order: updatedOrder,
      });
    }

    // 2. If not found in active orders, check archived_days
    const archives = await prisma.archived_days.findMany();
    let foundAndUpdated = false;

    for (const archive of archives) {
      try {
        const bills = JSON.parse(archive.bills_json);
        if (Array.isArray(bills)) {
          const index = bills.findIndex((b) => b.id === id);
          if (index !== -1) {
            // Update the date of the order inside the archived days json
            bills[index].created_at = newDate;

            // Re-save archive
            await prisma.archived_days.update({
              where: { id: archive.id },
              data: {
                bills_json: JSON.stringify(bills)
              }
            });

            foundAndUpdated = true;
            break;
          }
        }
      } catch (e) {
        console.error("Error parsing/updating archived days:", e);
      }
    }

    if (foundAndUpdated) {
      return res.json({
        success: true,
        message: "Archived order date updated successfully",
      });
    }

    res.status(404).json({ success: false, message: "Order not found" });
  } catch (error) {
    console.error("Error updating order date:", error);
    res.status(500).json({ success: false, message: "Error updating order date" });
  }
});

// Merge a Takeaway order into a Dine-In order
router.post("/merge", async (req, res) => {
  try {
    const { dineInOrderId, takeawayOrderId } = req.body;

    if (!dineInOrderId || !takeawayOrderId) {
      return res.status(400).json({ success: false, message: "Both Dine-In and Takeaway Order IDs are required" });
    }

    const dineInOrder = await prisma.orders.findFirst({
      where: { id: parseInt(dineInOrderId), store_name: req.storeName },
      include: { order_items: true },
    });

    const takeawayOrder = await prisma.orders.findFirst({
      where: { id: parseInt(takeawayOrderId), store_name: req.storeName },
      include: { order_items: true },
    });

    if (!dineInOrder || !takeawayOrder) {
      return res.status(404).json({ success: false, message: "One or both orders not found" });
    }

    // Execute merge in a transaction
    await prisma.$transaction(async (tx) => {
      // For each item in the takeaway order
      for (const tItem of takeawayOrder.order_items) {
        // Check if this product is already in the dine-in order
        const existingDineItem = dineInOrder.order_items.find(
          (dItem) => dItem.product_id === tItem.product_id
        );

        if (existingDineItem) {
          // Update quantity of existing dine-in item
          await tx.order_items.update({
            where: { id: existingDineItem.id },
            data: {
              quantity: existingDineItem.quantity + tItem.quantity,
            },
          });
        } else {
          // Create new order_item for dine-in order
          await tx.order_items.create({
            data: {
              order_id: dineInOrder.id,
              product_id: tItem.product_id,
              quantity: tItem.quantity,
              price: parseFloat(tItem.price),
            },
          });
        }
      }

      // Calculate new total amount for Dine-In order
      const updatedDineItems = await tx.order_items.findMany({
        where: { order_id: dineInOrder.id },
      });
      
      const newTotal = updatedDineItems.reduce((sum, item) => {
        return sum + parseFloat(item.price) * item.quantity;
      }, 0);

      // Update Dine-In order total
      await tx.orders.update({
        where: { id: dineInOrder.id },
        data: {
          total_amount: newTotal,
        },
      });

      // Update associated payment amount
      const dinePayment = await tx.payments.findFirst({
        where: { order_id: dineInOrder.id },
      });
      if (dinePayment) {
        await tx.payments.update({
          where: { id: dinePayment.id },
          data: {
            amount: newTotal,
          },
        });
      }

      // Delete the takeaway order (will cascade delete its order_items and payments)
      await tx.orders.delete({
        where: { id: takeawayOrder.id },
      });
    });

    // Real-time push: notify all clients about the merge
    emitToStore(req.storeName, "order_update", { action: "merged", dineInOrderId, takeawayOrderId });

    res.json({
      success: true,
      message: `Successfully merged takeaway order #${takeawayOrderId} into dine-in order #${dineInOrderId}.`,
    });
  } catch (error) {
    console.error("Error merging orders:", error);
    res.status(500).json({ success: false, message: "Server error merging orders" });
  }
});

module.exports = router;