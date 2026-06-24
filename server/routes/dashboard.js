const express = require("express");
const router = express.Router();
const prisma = require("../db");
const { getIsSalesActive, setIsSalesActive } = require("../shiftState");

// Get live POS shift and operations statistics
router.get("/stats", async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // 1. Get today's total revenue (Sum of all completed/paid orders today)
    const todayOrders = await prisma.orders.findMany({
      where: {
        created_at: {
          gte: todayStart,
        },
        store_name: req.storeName,
      },
      include: {
        payments: true,
      },
    });

    const todayRevenue = todayOrders.reduce((sum, order) => {
      const isPaid = order.payments.some((p) => p.status === "paid");
      return sum + (isPaid ? parseFloat(order.total_amount || 0) : 0);
    }, 0);

    // 2. Today's orders count
    const todayOrdersCount = await prisma.orders.count({
      where: {
        created_at: {
          gte: todayStart,
        },
        store_name: req.storeName,
      },
    });

    // 3. Active tables (Unique table numbers with pending status)
    const activeTables = await prisma.orders.findMany({
      where: {
        status: "pending",
        table_number: {
          not: null,
        },
        store_name: req.storeName,
      },
      select: {
        table_number: true,
      },
      distinct: ["table_number"],
    });

    const activeTablesCount = activeTables.length;

    // 4. Kitchen load (Count of pending/preparing orders)
    const kitchenPendingCount = await prisma.orders.count({
      where: {
        status: "pending",
        store_name: req.storeName,
      },
    });

    let kitchenLoad = "Low";
    if (kitchenPendingCount > 8) {
      kitchenLoad = "High";
    } else if (kitchenPendingCount > 3) {
      kitchenLoad = "Medium";
    }

    // 5. Get recent orders of today
    const recentOrders = await prisma.orders.findMany({
      where: {
        created_at: {
          gte: todayStart,
        },
        store_name: req.storeName,
      },
      take: 5,
      orderBy: {
        id: "desc",
      },
      include: {
        order_items: {
          include: {
            products: true,
          },
        },
      },
    });

    const formattedRecentOrders = recentOrders.map((order) => ({
      id: order.id,
      table_number: order.table_number,
      order_type: order.order_type,
      status: order.status,
      total_amount: parseFloat(order.total_amount),
      created_at: order.created_at,
      customer_name: "Guest",
      items_count: order.order_items.reduce((sum, item) => sum + item.quantity, 0),
    }));

    // 6. Category breakdown stats (sales grouped by category)
    const orderItems = await prisma.order_items.findMany({
      include: {
        products: true,
        orders: true,
      },
      where: {
        orders: {
          created_at: {
            gte: todayStart,
          },
          store_name: req.storeName,
        },
      },
    });

    const categorySalesMap = {};
    orderItems.forEach((item) => {
      const category = item.products.category || "General";
      const totalSales = parseFloat(item.price) * item.quantity;
      categorySalesMap[category] = (categorySalesMap[category] || 0) + totalSales;
    });

    const categoryBreakdown = Object.keys(categorySalesMap).map((cat) => ({
      category: cat,
      sales: categorySalesMap[cat],
    }));

    res.json({
      success: true,
      isSalesActive: getIsSalesActive(),
      stats: {
        todayRevenue,
        totalOrders: todayOrdersCount,
        activeTables: activeTablesCount,
        kitchenLoad,
        kitchenPendingCount,
      },
      recentOrders: formattedRecentOrders,
      categoryBreakdown,
    });
  } catch (error) {
    console.error("Error fetching dashboard statistics:", error);
    res.status(500).json({ success: false, message: "Error fetching dashboard stats" });
  }
});

// GET active daily sales shift status
router.get("/shift-status", (req, res) => {
  res.json({
    success: true,
    isSalesActive: getIsSalesActive(),
  });
});

// POST open daily sales shift
router.post("/open-shift", (req, res) => {
  setIsSalesActive(true);
  res.json({
    success: true,
    message: "POS Shift opened successfully. Sales are now enabled.",
    isSalesActive: true,
  });
});

// POST close daily sales shift (freeze billing transactions)
router.post("/close-shift", (req, res) => {
  setIsSalesActive(false);
  res.json({
    success: true,
    message: "POS Shift closed successfully. Sales are now disabled.",
    isSalesActive: false,
  });
});

// GET detailed End of Day (EOD) Business report
router.get("/eod-report", async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // 1. Get all today's orders
    const todayOrders = await prisma.orders.findMany({
      where: {
        created_at: {
          gte: todayStart,
        },
        store_name: req.storeName,
      },
      include: {
        payments: true,
        order_items: {
          include: {
            products: true,
          },
        },
      },
    });

    // 2. Financial Metrics Summation
    let cashSales = 0;
    let upiSales = 0;
    let cardSales = 0;
    let totalRevenue = 0;

    let pendingCount = 0;
    let preparingCount = 0;
    let servedCount = 0;
    let completedCount = 0;

    const productSalesMap = {};

    todayOrders.forEach((order) => {
      const isPaid = order.payments.some((p) => p.status === "paid");
      const orderAmount = parseFloat(order.total_amount || 0);

      // Status splits
      switch (order.status.toLowerCase()) {
        case "completed":
          completedCount++;
          break;
        case "served":
          servedCount++;
          break;
        case "preparing":
          preparingCount++;
          break;
        case "pending":
        default:
          pendingCount++;
          break;
      }

      if (isPaid || order.status === "completed") {
        totalRevenue += orderAmount;

        // Payment Method splits
        order.payments.forEach((payment) => {
          const method = payment.payment_method.toLowerCase();
          const amt = parseFloat(payment.amount);
          if (method === "cash") {
            cashSales += amt;
          } else if (method === "upi") {
            upiSales += amt;
          } else if (method === "card") {
            cardSales += amt;
          }
        });
      }

      // Populate item sales metrics
      order.order_items.forEach((item) => {
        const prodId = item.product_id;
        const name = item.products.name;
        const category = item.products.category || "General";
        const quantity = item.quantity;
        const salesVal = parseFloat(item.price) * quantity;

        if (!productSalesMap[prodId]) {
          productSalesMap[prodId] = {
            id: prodId,
            name,
            category,
            quantity: 0,
            revenue: 0,
          };
        }

        productSalesMap[prodId].quantity += quantity;
        productSalesMap[prodId].revenue += salesVal;
      });
    });

    const itemSalesPerformance = Object.values(productSalesMap).sort(
      (a, b) => b.quantity - a.quantity
    );

    res.json({
      success: true,
      report: {
        date: todayStart.toDateString(),
        totalOrders: todayOrders.length,
        totalRevenue,
        cashSales,
        upiSales,
        cardSales,
        statusBreakdown: {
          pending: pendingCount,
          preparing: preparingCount,
          served: servedCount,
          completed: completedCount,
        },
        itemsSalesList: itemSalesPerformance,
      },
    });
  } catch (error) {
    console.error("Error creating End of Day report:", error);
    res.status(500).json({ success: false, message: "Error generating EOD report" });
  }
});

// POST /dashboard/archive-and-reset - Archive all active orders and reset active tables
router.post("/archive-and-reset", async (req, res) => {
  try {
    // 1. Fetch all orders (with items, payments, and customers) in the active table
    const allOrders = await prisma.orders.findMany({
      where: {
        store_name: req.storeName
      },
      include: {
        order_items: {
          include: {
            products: true
          }
        },
        payments: true,
        customers: true
      }
    });

    if (allOrders.length === 0) {
      return res.json({
        success: true,
        message: "Active tables are already empty. No orders to archive."
      });
    }

    // 2. Calculate totals
    const totalOrders = allOrders.length;
    const totalAmount = allOrders.reduce((sum, order) => {
      return sum + parseFloat(order.total_amount || 0);
    }, 0);

    // 3. Save as archived snapshot
    const billsJson = JSON.stringify(allOrders);
    
    await prisma.archived_days.create({
      data: {
        total_orders: totalOrders,
        total_amount: totalAmount,
        bills_json: billsJson,
        date: new Date()
      }
    });

    // --- AUTOMATIC EMAIL DISPATCH START ---
    try {
      const isConfigured = process.env.SMTP_PASS && process.env.SMTP_PASS !== "your-google-app-password-here";
      if (isConfigured) {
        // Calculate report values
        let cashSales = 0;
        let upiSales = 0;
        let cardSales = 0;
        let totalRevenue = 0;
        let pendingCount = 0, preparingCount = 0, servedCount = 0, completedCount = 0;
        const productSalesMap = {};

        allOrders.forEach((order) => {
          const isPaid = order.payments.some((p) => p.status === "paid");
          const orderAmount = parseFloat(order.total_amount || 0);

          switch (order.status.toLowerCase()) {
            case "completed": completedCount++; break;
            case "served": servedCount++; break;
            case "preparing": preparingCount++; break;
            case "pending": default: pendingCount++; break;
          }

          if (isPaid || order.status === "completed") {
            totalRevenue += orderAmount;
            order.payments.forEach((payment) => {
              const method = payment.payment_method.toLowerCase();
              const amt = parseFloat(payment.amount);
              if (method === "cash") cashSales += amt;
              else if (method === "upi") upiSales += amt;
              else if (method === "card") cardSales += amt;
            });
          }

          order.order_items.forEach((item) => {
            const prodId = item.product_id;
            const name = item.products.name;
            const category = item.products.category || "General";
            const quantity = item.quantity;
            const salesVal = parseFloat(item.price) * quantity;

            if (!productSalesMap[prodId]) {
              productSalesMap[prodId] = { id: prodId, name, category, quantity: 0, revenue: 0 };
            }
            productSalesMap[prodId].quantity += quantity;
            productSalesMap[prodId].revenue += salesVal;
          });
        });

        const itemSalesPerformance = Object.values(productSalesMap).sort((a, b) => b.quantity - a.quantity);
        const timestamp = new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
        const storeLabel = req.storeName || "Persian Qureshi Mandi";
        const targetEmail = process.env.SALES_REPORT_RECIPIENT || process.env.SUPPORT_EMAIL || "6abhi6nad6@gmail.com";

        const nodemailer = require("nodemailer");
        const transporter = nodemailer.createTransport({
          host: "smtp.gmail.com",
          port: 465,
          secure: true,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        });

        let itemsRows = "";
        itemSalesPerformance.slice(0, 15).forEach((item, idx) => {
          itemsRows += `
            <tr style="border-bottom: 1px solid #e5e7eb;">
              <td style="padding: 8px 12px; font-size: 13px; color: #4b5563;">#${idx + 1}</td>
              <td style="padding: 8px 12px; font-size: 13px; font-weight: bold; color: #111827;">${item.name}</td>
              <td style="padding: 8px 12px; font-size: 12px; color: #6b7280;">${item.category}</td>
              <td style="padding: 8px 12px; font-size: 13px; text-align: center; font-weight: bold; color: #111827;">${item.quantity}</td>
              <td style="padding: 8px 12px; font-size: 13px; text-align: right; font-weight: bold; color: #111827;">₹${item.revenue.toFixed(2)}</td>
            </tr>
          `;
        });

        const emailBody = `
          <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 16px; padding: 28px; background-color: #ffffff; color: #1f2937;">
            <div style="text-align: center; border-bottom: 3px solid #f97316; padding-bottom: 20px; margin-bottom: 24px;">
              <h1 style="color: #ea580c; margin: 0; font-size: 26px; font-weight: 900; text-transform: uppercase; letter-spacing: 1.5px;">Daily Sales Report (Archived)</h1>
              <p style="margin: 6px 0 0 0; font-size: 13px; color: #4b5563; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">${storeLabel}</p>
              <p style="margin: 4px 0 0 0; font-size: 11px; color: #9ca3af; font-family: monospace;">Report Date: ${timestamp}</p>
            </div>
            <!-- KPI Grid -->
            <div style="display: flex; gap: 12px; margin-bottom: 24px; justify-content: space-between;">
              <div style="flex: 1; background-color: #fffaf0; border: 1px solid #ffedd5; border-radius: 12px; padding: 16px; text-align: center;">
                <span style="font-size: 10px; text-transform: uppercase; font-weight: bold; color: #c2410c; display: block; margin-bottom: 4px;">Total Revenue</span>
                <span style="font-size: 20px; font-weight: 900; color: #111827;">₹${totalRevenue.toFixed(2)}</span>
              </div>
              <div style="flex: 1; background-color: #f0fdf4; border: 1px solid #dcfce7; border-radius: 12px; padding: 16px; text-align: center;">
                <span style="font-size: 10px; text-transform: uppercase; font-weight: bold; color: #15803d; display: block; margin-bottom: 4px;">Total Orders</span>
                <span style="font-size: 20px; font-weight: 900; color: #111827;">${allOrders.length}</span>
              </div>
              <div style="flex: 1; background-color: #f0f9ff; border: 1px solid #e0f2fe; border-radius: 12px; padding: 16px; text-align: center;">
                <span style="font-size: 10px; text-transform: uppercase; font-weight: bold; color: #0369a1; display: block; margin-bottom: 4px;">Avg Order Value</span>
                <span style="font-size: 20px; font-weight: 900; color: #111827;">₹${allOrders.length > 0 ? (totalRevenue / allOrders.length).toFixed(0) : 0}</span>
              </div>
            </div>
            <!-- Payment Breakdown -->
            <h3 style="color: #ea580c; font-size: 15px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px; margin-bottom: 12px;">💳 Payment Breakdown</h3>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
              <tr style="background-color: #f9fafb; border-bottom: 1px solid #e5e7eb;">
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; text-align: left; color: #6b7280;">Payment Method</th>
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; text-align: right; color: #6b7280;">Sales Amount</th>
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; text-align: right; color: #6b7280;">Share</th>
              </tr>
              <tr>
                <td style="padding: 10px 12px; font-size: 13px; color: #111827; border-bottom: 1px solid #f3f4f6;">💵 Cash Sales</td>
                <td style="padding: 10px 12px; font-size: 13px; font-weight: bold; text-align: right; color: #111827; border-bottom: 1px solid #f3f4f6;">₹${cashSales.toFixed(2)}</td>
                <td style="padding: 10px 12px; font-size: 13px; text-align: right; color: #6b7280; border-bottom: 1px solid #f3f4f6;">${totalRevenue > 0 ? ((cashSales / totalRevenue) * 100).toFixed(1) : 0}%</td>
              </tr>
              <tr>
                <td style="padding: 10px 12px; font-size: 13px; color: #111827; border-bottom: 1px solid #f3f4f6;">📱 UPI / Digital</td>
                <td style="padding: 10px 12px; font-size: 13px; font-weight: bold; text-align: right; color: #111827; border-bottom: 1px solid #f3f4f6;">₹${upiSales.toFixed(2)}</td>
                <td style="padding: 10px 12px; font-size: 13px; text-align: right; color: #6b7280; border-bottom: 1px solid #f3f4f6;">${totalRevenue > 0 ? ((upiSales / totalRevenue) * 100).toFixed(1) : 0}%</td>
              </tr>
              <tr>
                <td style="padding: 10px 12px; font-size: 13px; color: #111827; border-bottom: 1px solid #f3f4f6;">💳 Card Payments</td>
                <td style="padding: 10px 12px; font-size: 13px; font-weight: bold; text-align: right; color: #111827; border-bottom: 1px solid #f3f4f6;">₹${cardSales.toFixed(2)}</td>
                <td style="padding: 10px 12px; font-size: 13px; text-align: right; color: #6b7280; border-bottom: 1px solid #f3f4f6;">${totalRevenue > 0 ? ((cardSales / totalRevenue) * 100).toFixed(1) : 0}%</td>
              </tr>
            </table>
            <!-- Top Sold Items -->
            <h3 style="color: #ea580c; font-size: 15px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px; margin-bottom: 12px;">🍗 Top Sold Items Performance</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <thead>
                <tr style="background-color: #f9fafb; border-bottom: 1px solid #e5e7eb; text-align: left;">
                  <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; width: 8%;">Rank</th>
                  <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280;">Item Name</th>
                  <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; width: 25%;">Category</th>
                  <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; text-align: center; width: 15%;">Qty Sold</th>
                  <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; text-align: right; width: 20%;">Revenue</th>
                </tr>
              </thead>
              <tbody>
                ${itemsRows || '<tr><td colspan="5" style="padding: 20px; text-align: center; color: #6b7280; font-size: 13px;">No items sold today.</td></tr>'}
              </tbody>
            </table>
            <div style="font-size: 11px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 16px; margin-top: 28px;">
              This is an automated EOD business digest dispatched from your Persian Qureshi Mandi terminal.
            </div>
          </div>
        `;

        transporter.sendMail({
          from: `"${storeLabel} POS" <${process.env.SMTP_USER}>`,
          to: targetEmail,
          subject: `📊 [EOD Report - Archived] - ${storeLabel} - ${timestamp}`,
          html: emailBody
        }).then((info) => {
          console.log("[EOD Mail] Automatically sent sales digest on archive:", info.messageId);
        }).catch((err) => {
          console.error("[EOD Mail] Automatic archive dispatch error:", err.message);
        });
      }
    } catch (eodMailErr) {
      console.error("[EOD Mail] Failed to compile and trigger auto mail:", eodMailErr);
    }
    // --- AUTOMATIC EMAIL DISPATCH END ---

    // 4. Reset active tables
    await prisma.orders.deleteMany({
      where: {
        store_name: req.storeName
      }
    });

    res.json({
      success: true,
      message: "Daily sales archived and active transaction tables successfully reset."
    });
  } catch (err) {
    console.error("Error during archive and reset:", err);
    res.status(500).json({ success: false, message: "Server error during archive and reset" });
  }
});

// GET /dashboard/archives - Fetch all archived day snapshots
router.get("/archives", async (req, res) => {
  try {
    const archives = await prisma.archived_days.findMany({
      orderBy: {
        date: "desc"
      }
    });
    const filteredArchives = archives.map(archive => {
      try {
        const bills = JSON.parse(archive.bills_json);
        const storeBills = bills.filter(b => b.store_name === req.storeName || (!b.store_name && req.storeName === "Persian Qureshi Mandi - Kochi (HQ)"));
        const totalOrders = storeBills.length;
        const totalAmount = storeBills.reduce((sum, b) => sum + parseFloat(b.total_amount || 0), 0);
        return {
          ...archive,
          total_orders: totalOrders,
          total_amount: totalAmount,
        };
      } catch (e) {
        return archive;
      }
    }).filter(a => a.total_orders > 0);
    res.json({ success: true, archives: filteredArchives });
  } catch (err) {
    console.error("Error fetching archives:", err);
    res.status(500).json({ success: false, message: "Error fetching archives" });
  }
});

// GET /dashboard/sales-report - Fetch sales report combining active completed orders and archived orders
router.get("/sales-report", async (req, res) => {
  try {
    const { startDate, endDate, orderType } = req.query;

    const start = startDate ? new Date(startDate) : new Date();
    if (!startDate) start.setHours(0, 0, 0, 0);
    const end = endDate ? new Date(endDate) : new Date();
    if (!endDate) end.setHours(23, 59, 59, 999);
    else end.setHours(23, 59, 59, 999);

    // 1. Fetch completed orders from active tables
    const activeOrders = await prisma.orders.findMany({
      where: {
        created_at: {
          gte: start,
          lte: end,
        },
        status: "completed",
        store_name: req.storeName,
      },
      include: {
        payments: true,
        customers: true,
        order_items: {
          include: {
            products: true,
          },
        },
      },
    });

    // 2. Fetch archived days within range
    const archivedDays = await prisma.archived_days.findMany({
      where: {
        date: {
          gte: start,
          lte: end,
        },
      },
    });

    // 3. Fetch customers lookup map to resolve customer name/phone in old archives
    const customersList = await prisma.customers.findMany();
    const customerMap = {};
    customersList.forEach((c) => {
      customerMap[c.id] = c;
    });

    // 4. Parse archived day bills
    let archivedOrders = [];
    archivedDays.forEach((day) => {
      try {
        const parsed = JSON.parse(day.bills_json);
        if (Array.isArray(parsed)) {
          // Filter archived orders to only completed and inside range
          const filtered = parsed.filter((o) => {
            const oDate = new Date(o.created_at);
            const inRange = oDate >= start && oDate <= end;
            const isCompleted = o.status?.toLowerCase() === "completed";
            const belongsToStore = o.store_name === req.storeName || (!o.store_name && req.storeName === "Persian Qureshi Mandi - Kochi (HQ)");
            return inRange && isCompleted && belongsToStore;
          });
          archivedOrders = archivedOrders.concat(filtered);
        }
      } catch (e) {
        console.error("Error parsing bills_json for archive:", day.id, e);
      }
    });

    // 5. Combine and sort
    const allOrders = [...activeOrders, ...archivedOrders];
    allOrders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    // 6. Filter by orderType
    const filteredByType = allOrders.filter((o) => {
      if (!orderType || orderType === "All") return true;
      return o.order_type === orderType;
    });

    // 7. Format according to the columns
    const formattedSales = filteredByType.map((o) => {
      const grand = parseFloat(o.total_amount || 0);
      const discount = parseFloat(o.discount || 0);
      const grossSale = grand + discount;
      
      let taxable = 0;
      let cgst = 0;
      let sgst = 0;
      
      const items = o.order_items || o.items || [];
      if (items.length > 0) {
        items.forEach((item) => {
          const qty = item.quantity || item.qty || 0;
          const price = parseFloat(item.price || 0);
          const itemTotal = price * qty;
          
          // Use product tax percentage if available, otherwise default to 5%
          const prodTaxRate = parseFloat(item.products?.tax_percentage !== undefined ? item.products.tax_percentage : 5.0);
          
          const itemTaxable = itemTotal / (1 + prodTaxRate / 100);
          const itemTax = itemTotal - itemTaxable;
          
          taxable += itemTaxable;
          cgst += itemTax / 2;
          sgst += itemTax / 2;
        });
      } else {
        // Fallback to flat 5%
        taxable = grand / 1.05;
        cgst = taxable * 0.025;
        sgst = taxable * 0.025;
      }
      
      // Proportional tax adjustment for discounts
      if (grossSale > 0 && discount > 0) {
        const scale = grand / grossSale;
        taxable *= scale;
        cgst *= scale;
        sgst *= scale;
      }
      
      const cid = o.customer_id;
      const cust = o.customers || (cid ? customerMap[cid] : null);
      const customerName = cust?.name || "Guest";
      const customerPhone = cust?.phone || "Guest";

      return {
        id: o.id, // Expose raw order id for editing/deleting
        invoiceNo: `AA${o.bill_no || o.id}`,
        customer: customerName,
        mobile: customerPhone,
        date: o.created_at,
        grossSale: grossSale,
        itemDiscount: 0.0,
        billDiscount: discount,
        promotionalDiscount: 0.0,
        cost: 0.0,
        cgst: cgst,
        sgst: sgst,
        cess: 0.0,
        taxableAmount: taxable,
        charges: 0.0,
        tip: 0.0,
        grand: grand,
        orderType: o.order_type,
        employee: o.employee_name || "Admin",
        items: o.order_items || o.items || [],
        notes: o.notes || "",
        paymentMethod: o.payments?.[0]?.payment_method || "Cash",
      };
    });

    res.json({
      success: true,
      sales: formattedSales,
    });
  } catch (err) {
    console.error("Error generating sales report:", err);
    res.status(500).json({ success: false, message: "Error generating sales report" });
  }
});

// DELETE /dashboard/bills/:id - Delete an active or archived order permanently
router.delete("/bills/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const orderId = parseInt(id);

    // 1. Check if it's an active order in the orders table
    const activeOrder = await prisma.orders.findFirst({
      where: {
        store_name: req.storeName,
        OR: [
          { id: orderId },
          { bill_no: orderId }
        ]
      }
    });

    if (activeOrder) {
      await prisma.orders.delete({
        where: { id: activeOrder.id }
      });
      return res.json({ success: true, message: `Active invoice #AA${activeOrder.bill_no || activeOrder.id} deleted successfully.` });
    }

    // 2. If not found in active orders, search in archived_days
    const archives = await prisma.archived_days.findMany();
    let foundAndDeleted = false;

    for (const archive of archives) {
      try {
        const bills = JSON.parse(archive.bills_json);
        if (Array.isArray(bills)) {
          const index = bills.findIndex((b) => (b.bill_no === orderId || b.id === orderId) && (b.store_name === req.storeName || (!b.store_name && req.storeName === "Persian Qureshi Mandi - Kochi (HQ)")));
          if (index !== -1) {
            // Remove the order from the array
            bills.splice(index, 1);
            
            // Re-calculate the archive totals
            const newTotalOrders = bills.length;
            const newTotalAmount = bills.reduce((sum, b) => sum + parseFloat(b.total_amount || 0), 0);

            // Update the archive record
            await prisma.archived_days.update({
              where: { id: archive.id },
              data: {
                total_orders: newTotalOrders,
                total_amount: newTotalAmount,
                bills_json: JSON.stringify(bills)
              }
            });

            foundAndDeleted = true;
            break;
          }
        }
      } catch (e) {
        console.error(`Error processing archive ID ${archive.id} during delete:`, e);
      }
    }

    if (foundAndDeleted) {
      return res.json({ success: true, message: `Archived invoice #AA${orderId} deleted successfully.` });
    }

    res.status(404).json({ success: false, message: "Invoice not found in active or archived records." });
  } catch (error) {
    console.error("Error deleting bill:", error);
    res.status(500).json({ success: false, message: "Error deleting bill" });
  }
});

// DELETE /dashboard/archives/:id - Delete a daily shift archive snapshot
router.delete("/archives/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const archiveId = parseInt(id);

    const archive = await prisma.archived_days.findUnique({
      where: { id: archiveId }
    });

    if (!archive) {
      return res.status(404).json({ success: false, message: "Archive snapshot not found." });
    }

    await prisma.archived_days.delete({
      where: { id: archiveId }
    });

    res.json({ success: true, message: "Daily shift archive deleted successfully." });
  } catch (error) {
    console.error("Error deleting archive:", error);
    res.status(500).json({ success: false, message: "Error deleting archive" });
  }
});

// GET /dashboard/employee-performance - Fetch analytics performance and ratings for each employee
router.get("/employee-performance", async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      where: {
        store_name: req.storeName
      },
      select: {
        employee_name: true,
        total_amount: true,
        employee_rating: true
      }
    });

    const performanceMap = {};

    orders.forEach((o) => {
      const emp = o.employee_name || "Admin";
      const amt = parseFloat(o.total_amount || 0);
      const rating = o.employee_rating;

      if (!performanceMap[emp]) {
        performanceMap[emp] = {
          username: emp,
          ordersCount: 0,
          totalRevenue: 0,
          totalRatingSum: 0,
          ratingCount: 0
        };
      }

      performanceMap[emp].ordersCount++;
      performanceMap[emp].totalRevenue += amt;
      if (rating !== null && rating !== undefined) {
        performanceMap[emp].totalRatingSum += rating;
        performanceMap[emp].ratingCount++;
      }
    });

    const performanceList = Object.values(performanceMap).map((emp) => ({
      username: emp.username,
      ordersCount: emp.ordersCount,
      totalRevenue: emp.totalRevenue,
      avgRating: emp.ratingCount > 0 ? parseFloat((emp.totalRatingSum / emp.ratingCount).toFixed(1)) : null,
      ratingCount: emp.ratingCount
    }));

    res.json({ success: true, performance: performanceList });
  } catch (error) {
    console.error("Error fetching employee performance:", error);
    res.status(500).json({ success: false, message: "Error fetching employee performance" });
  }
});

// POST /dashboard/help-desk - Log issue and send email silently in the background
router.post("/help-desk", async (req, res) => {
  try {
    const { problemDescription, adminUser, storeName } = req.body;

    if (!problemDescription) {
      return res.status(400).json({ success: false, message: "Problem description is required" });
    }

    const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
    const emailSubject = `🚨 [Persian Qureshi Mandi POS - Support Request]`;
    const targetEmail = process.env.SUPPORT_EMAIL || "6abhi6nad6@gmail.com";

    console.log("========================================");
    console.log(`SUPPORT EMAIL DISPATCHED TO: ${targetEmail}`);
    console.log(`SUBJECT: ${emailSubject}`);
    console.log(`PROBLEM: ${problemDescription}`);
    console.log("========================================");

    // Check if configuration is default
    const isConfigured = process.env.SMTP_PASS && process.env.SMTP_PASS !== "your-google-app-password-here";

    if (!isConfigured) {
      console.warn("[Support Mail] SMTP Password is not configured in .env. Email dispatch skipped.");
      return res.json({
        success: true,
        message: "Support ticket logged locally. Please configure SMTP_PASS in server/.env with your Google App Password to enable automated email dispatching.",
        targetEmail: targetEmail,
        warning: "SMTP_PASS_NOT_CONFIGURED"
      });
    }

    const nodemailer = require("nodemailer");

    // Create the SMTP transporter
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER || "6abhi6nad6@gmail.com",
        pass: process.env.SMTP_PASS
      }
    });

    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; background-color: #ffffff; color: #1f2937;">
        <div style="text-align: center; border-bottom: 2px solid #f97316; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="color: #f97316; margin: 0; font-size: 24px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px;">Persian Qureshi Mandi Support</h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #6b7280; text-transform: uppercase; font-weight: 600;">Automated Help Desk Alert</p>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr>
            <td style="padding: 10px 0; font-weight: bold; color: #4b5563; font-size: 14px; border-bottom: 1px solid #f3f4f6; width: 35%;">Store Location:</td>
            <td style="padding: 10px 0; color: #111827; font-size: 14px; border-bottom: 1px solid #f3f4f6;">${storeName || req.storeName || "Kochi (HQ)"}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; font-weight: bold; color: #4b5563; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Reported By:</td>
            <td style="padding: 10px 0; color: #111827; font-size: 14px; border-bottom: 1px solid #f3f4f6;">${adminUser || "Admin"}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; font-weight: bold; color: #4b5563; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Date & Time:</td>
            <td style="padding: 10px 0; color: #111827; font-size: 14px; border-bottom: 1px solid #f3f4f6;">${timestamp}</td>
          </tr>
        </table>
        
        <div style="background-color: #fcf8f2; border-left: 4px solid #f97316; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
          <h4 style="margin: 0 0 8px 0; color: #ea580c; font-size: 14px; font-weight: 700; text-transform: uppercase;">Problem Description:</h4>
          <p style="margin: 0; color: #374151; font-size: 13px; line-height: 1.6; white-space: pre-wrap;">${problemDescription}</p>
        </div>
        
        <div style="font-size: 11px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 16px; margin-top: 24px;">
          This is an automated support ticket dispatched directly from the Persian Qureshi Mandi POS terminal.
        </div>
      </div>
    `;

    const senderDisplayName = storeName || req.storeName || "Persian Qureshi Mandi POS";
    // Asynchronously dispatch the email in the background
    transporter.sendMail({
      from: `"${senderDisplayName}" <${process.env.SMTP_USER || "6abhi6nad6@gmail.com"}>`,
      to: targetEmail,
      subject: emailSubject,
      html: emailBody
    })
      .then((info) => {
        console.log("[Support Mail] Direct SMTP Dispatch successful:", info.messageId);
      })
      .catch((err) => {
        console.error("[Support Mail] SMTP Dispatch error:", err.message);
      });

    res.json({
      success: true,
      message: `Help Desk support ticket logged and dispatched silently via SMTP to: ${targetEmail}.`,
      targetEmail: targetEmail
    });
  } catch (error) {
    console.error("Error logging Help Desk issue:", error);
    res.status(500).json({ success: false, message: "Server error logging Help Desk issue" });
  }
});

// POST /dashboard/email-eod-report - Email EOD sales report to the configured recipient
router.post("/email-eod-report", async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Get today's orders
    const todayOrders = await prisma.orders.findMany({
      where: {
        created_at: {
          gte: todayStart,
        },
        store_name: req.storeName,
      },
      include: {
        payments: true,
        order_items: {
          include: {
            products: true,
          },
        },
      },
    });

    if (todayOrders.length === 0) {
      return res.status(400).json({ success: false, message: "No orders recorded today to send a report." });
    }

    // Calculations
    let cashSales = 0;
    let upiSales = 0;
    let cardSales = 0;
    let totalRevenue = 0;

    let pendingCount = 0;
    let preparingCount = 0;
    let servedCount = 0;
    let completedCount = 0;

    const productSalesMap = {};

    todayOrders.forEach((order) => {
      const isPaid = order.payments.some((p) => p.status === "paid");
      const orderAmount = parseFloat(order.total_amount || 0);

      switch (order.status.toLowerCase()) {
        case "completed":
          completedCount++;
          break;
        case "served":
          servedCount++;
          break;
        case "preparing":
          preparingCount++;
          break;
        case "pending":
        default:
          pendingCount++;
          break;
      }

      if (isPaid || order.status === "completed") {
        totalRevenue += orderAmount;

        order.payments.forEach((payment) => {
          const method = payment.payment_method.toLowerCase();
          const amt = parseFloat(payment.amount);
          if (method === "cash") {
            cashSales += amt;
          } else if (method === "upi") {
            upiSales += amt;
          } else if (method === "card") {
            cardSales += amt;
          }
        });
      }

      order.order_items.forEach((item) => {
        const prodId = item.product_id;
        const name = item.products.name;
        const category = item.products.category || "General";
        const quantity = item.quantity;
        const salesVal = parseFloat(item.price) * quantity;

        if (!productSalesMap[prodId]) {
          productSalesMap[prodId] = {
            id: prodId,
            name,
            category,
            quantity: 0,
            revenue: 0,
          };
        }

        productSalesMap[prodId].quantity += quantity;
        productSalesMap[prodId].revenue += salesVal;
      });
    });

    const itemSalesPerformance = Object.values(productSalesMap).sort(
      (a, b) => b.quantity - a.quantity
    );

    const timestamp = new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
    const storeLabel = req.storeName || "Persian Qureshi Mandi";

    const targetEmail = process.env.SALES_REPORT_RECIPIENT || process.env.SUPPORT_EMAIL || "6abhi6nad6@gmail.com";

    // SMTP check
    const isConfigured = process.env.SMTP_PASS && process.env.SMTP_PASS !== "your-google-app-password-here";
    if (!isConfigured) {
      return res.status(400).json({ success: false, message: "SMTP credentials are not configured. Please fill SMTP_PASS in server/.env." });
    }

    const nodemailer = require("nodemailer");
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    // Constructing a beautiful EOD Report email
    let itemsRows = "";
    itemSalesPerformance.slice(0, 15).forEach((item, idx) => {
      itemsRows += `
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 8px 12px; font-size: 13px; color: #4b5563;">#${idx + 1}</td>
          <td style="padding: 8px 12px; font-size: 13px; font-weight: bold; color: #111827;">${item.name}</td>
          <td style="padding: 8px 12px; font-size: 12px; color: #6b7280;">${item.category}</td>
          <td style="padding: 8px 12px; font-size: 13px; text-align: center; font-weight: bold; color: #111827;">${item.quantity}</td>
          <td style="padding: 8px 12px; font-size: 13px; text-align: right; font-weight: bold; color: #111827;">₹${item.revenue.toFixed(2)}</td>
        </tr>
      `;
    });

    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 16px; padding: 28px; background-color: #ffffff; color: #1f2937;">
        <div style="text-align: center; border-bottom: 3px solid #f97316; padding-bottom: 20px; margin-bottom: 24px;">
          <h1 style="color: #ea580c; margin: 0; font-size: 26px; font-weight: 900; text-transform: uppercase; letter-spacing: 1.5px;">Daily Sales Report</h1>
          <p style="margin: 6px 0 0 0; font-size: 13px; color: #4b5563; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">${storeLabel}</p>
          <p style="margin: 4px 0 0 0; font-size: 11px; color: #9ca3af; font-family: monospace;">Report Date: ${timestamp}</p>
        </div>

        <!-- KPI Grid -->
        <div style="display: flex; gap: 12px; margin-bottom: 24px; justify-content: space-between;">
          <div style="flex: 1; background-color: #fffaf0; border: 1px solid #ffedd5; border-radius: 12px; padding: 16px; text-align: center;">
            <span style="font-size: 10px; text-transform: uppercase; font-weight: bold; color: #c2410c; display: block; margin-bottom: 4px;">Total Revenue</span>
            <span style="font-size: 20px; font-weight: 900; color: #111827;">₹${totalRevenue.toFixed(2)}</span>
          </div>
          <div style="flex: 1; background-color: #f0fdf4; border: 1px solid #dcfce7; border-radius: 12px; padding: 16px; text-align: center;">
            <span style="font-size: 10px; text-transform: uppercase; font-weight: bold; color: #15803d; display: block; margin-bottom: 4px;">Total Orders</span>
            <span style="font-size: 20px; font-weight: 900; color: #111827;">${todayOrders.length}</span>
          </div>
          <div style="flex: 1; background-color: #f0f9ff; border: 1px solid #e0f2fe; border-radius: 12px; padding: 16px; text-align: center;">
            <span style="font-size: 10px; text-transform: uppercase; font-weight: bold; color: #0369a1; display: block; margin-bottom: 4px;">Avg Order Value</span>
            <span style="font-size: 20px; font-weight: 900; color: #111827;">₹${todayOrders.length > 0 ? (totalRevenue / todayOrders.length).toFixed(0) : 0}</span>
          </div>
        </div>

        <!-- Payment Method Breakdown -->
        <h3 style="color: #ea580c; font-size: 15px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px; margin-bottom: 12px; margin-top: 24px;">💳 Payment Breakdown</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr style="background-color: #f9fafb; border-bottom: 1px solid #e5e7eb;">
            <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; text-align: left; color: #6b7280;">Payment Method</th>
            <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; text-align: right; color: #6b7280;">Sales Amount</th>
            <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; text-align: right; color: #6b7280;">Share</th>
          </tr>
          <tr>
            <td style="padding: 10px 12px; font-size: 13px; color: #111827; border-bottom: 1px solid #f3f4f6;">💵 Cash Sales</td>
            <td style="padding: 10px 12px; font-size: 13px; font-weight: bold; text-align: right; color: #111827; border-bottom: 1px solid #f3f4f6;">₹${cashSales.toFixed(2)}</td>
            <td style="padding: 10px 12px; font-size: 13px; text-align: right; color: #6b7280; border-bottom: 1px solid #f3f4f6;">${totalRevenue > 0 ? ((cashSales / totalRevenue) * 100).toFixed(1) : 0}%</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; font-size: 13px; color: #111827; border-bottom: 1px solid #f3f4f6;">📱 UPI / Digital</td>
            <td style="padding: 10px 12px; font-size: 13px; font-weight: bold; text-align: right; color: #111827; border-bottom: 1px solid #f3f4f6;">₹${upiSales.toFixed(2)}</td>
            <td style="padding: 10px 12px; font-size: 13px; text-align: right; color: #6b7280; border-bottom: 1px solid #f3f4f6;">${totalRevenue > 0 ? ((upiSales / totalRevenue) * 100).toFixed(1) : 0}%</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; font-size: 13px; color: #111827; border-bottom: 1px solid #f3f4f6;">💳 Card Payments</td>
            <td style="padding: 10px 12px; font-size: 13px; font-weight: bold; text-align: right; color: #111827; border-bottom: 1px solid #f3f4f6;">₹${cardSales.toFixed(2)}</td>
            <td style="padding: 10px 12px; font-size: 13px; text-align: right; color: #6b7280; border-bottom: 1px solid #f3f4f6;">${totalRevenue > 0 ? ((cardSales / totalRevenue) * 100).toFixed(1) : 0}%</td>
          </tr>
        </table>

        <!-- Order Status Summary -->
        <h3 style="color: #ea580c; font-size: 15px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px; margin-bottom: 12px;">📊 Order Status Summary</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr style="text-align: center;">
            <td style="width: 25%; padding: 12px; border: 1px solid #f3f4f6; border-radius: 8px; background-color: #fbfbfb;">
              <span style="font-size: 16px; font-weight: 900; color: #10b981; display: block;">${completedCount}</span>
              <span style="font-size: 10px; text-transform: uppercase; color: #6b7280; font-weight: 700;">Completed</span>
            </td>
            <td style="width: 25%; padding: 12px; border: 1px solid #f3f4f6; border-radius: 8px; background-color: #fbfbfb;">
              <span style="font-size: 16px; font-weight: 900; color: #3b82f6; display: block;">${servedCount}</span>
              <span style="font-size: 10px; text-transform: uppercase; color: #6b7280; font-weight: 700;">Served</span>
            </td>
            <td style="width: 25%; padding: 12px; border: 1px solid #f3f4f6; border-radius: 8px; background-color: #fbfbfb;">
              <span style="font-size: 16px; font-weight: 900; color: #f97316; display: block;">${preparingCount}</span>
              <span style="font-size: 10px; text-transform: uppercase; color: #6b7280; font-weight: 700;">Preparing</span>
            </td>
            <td style="width: 25%; padding: 12px; border: 1px solid #f3f4f6; border-radius: 8px; background-color: #fbfbfb;">
              <span style="font-size: 16px; font-weight: 900; color: #eab308; display: block;">${pendingCount}</span>
              <span style="font-size: 10px; text-transform: uppercase; color: #6b7280; font-weight: 700;">Pending</span>
            </td>
          </tr>
        </table>

        <!-- Top Sold Items -->
        <h3 style="color: #ea580c; font-size: 15px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px; margin-bottom: 12px;">🍗 Top Sold Items Performance</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background-color: #f9fafb; border-bottom: 1px solid #e5e7eb; text-align: left;">
              <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; width: 8%;">Rank</th>
              <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280;">Item Name</th>
              <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; width: 25%;">Category</th>
              <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; text-align: center; width: 15%;">Qty Sold</th>
              <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #6b7280; text-align: right; width: 20%;">Revenue</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows || '<tr><td colspan="5" style="padding: 20px; text-align: center; color: #6b7280; font-size: 13px;">No items sold today.</td></tr>'}
          </tbody>
        </table>

        <div style="font-size: 11px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 16px; margin-top: 28px;">
          This is an automated EOD business digest dispatched from your Persian Qureshi Mandi terminal.
        </div>
      </div>
    `;

    // Dispatch the email
    await transporter.sendMail({
      from: `"${storeLabel} POS" <${process.env.SMTP_USER}>`,
      to: targetEmail,
      subject: `📊 [EOD Report] - ${storeLabel} - ${timestamp}`,
      html: emailBody
    });

    res.json({
      success: true,
      message: `Daily sales report emailed successfully to: ${targetEmail}`,
      targetEmail: targetEmail
    });
  } catch (error) {
    console.error("Error sending EOD report email:", error);
    res.status(500).json({ success: false, message: error.message || "Failed to send EOD report email." });
  }
});

module.exports = router;
