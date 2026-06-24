const express = require("express");
const router = express.Router();
const prisma = require("../db");

// Get all products
router.get("/", async (req, res) => {
  try {
    // Ensure "Parcel" product charge exists for this store
    const parcelProduct = await prisma.products.findFirst({
      where: {
        name: "Parcel",
        store_name: req.storeName
      }
    });

    if (!parcelProduct) {
      await prisma.products.create({
        data: {
          name: "Parcel",
          category: "Charges",
          price: 10.00,
          stock: 999999,
          is_available: true,
          unit: null,
          tax_percentage: 0.00,
          store_name: req.storeName
        }
      });
    }

    const products = await prisma.products.findMany({
      where: {
        OR: [
          { store_name: req.storeName },
          { store_name: null }
        ]
      },
      orderBy: { id: "asc" },
    });
    // Format price from Decimal to float
    const formattedProducts = products.map((p) => ({
      ...p,
      price: parseFloat(p.price),
      tax_percentage: parseFloat(p.tax_percentage || 0),
    }));
    res.json(formattedProducts);
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ success: false, message: "Error fetching products" });
  }
});

// Add a product
router.post("/", async (req, res) => {
  try {
    const { name, category, price, stock, unit, tax_percentage } = req.body;
    if (!name || !price) {
      return res.status(400).json({ success: false, message: "Name and price are required" });
    }

    const newProduct = await prisma.products.create({
      data: {
        name,
        category: category || "General",
        price: parseFloat(price),
        stock: stock ? parseInt(stock) : 0,
        is_available: true,
        unit: unit || null,
        tax_percentage: tax_percentage ? parseFloat(tax_percentage) : 5.0,
        store_name: req.storeName,
      },
    });

    res.json({
      success: true,
      message: "Product added successfully",
      product: {
        ...newProduct,
        price: parseFloat(newProduct.price),
        tax_percentage: parseFloat(newProduct.tax_percentage),
      },
    });
  } catch (error) {
    console.error("Error adding product:", error);
    res.status(500).json({ success: false, message: "Error adding product" });
  }
});

// Delete a product
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await prisma.products.delete({
      where: { id },
    });
    res.json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    console.error("Error deleting product:", error);
    res.status(500).json({ success: false, message: "Error deleting product" });
  }
});

// Update product stock
router.patch("/:id/stock", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { stock } = req.body;

    if (stock === undefined) {
      return res.status(400).json({ success: false, message: "Stock value is required" });
    }

    const updatedProduct = await prisma.products.update({
      where: { id },
      data: {
        stock: parseInt(stock),
      },
    });

    res.json({
      success: true,
      message: "Stock updated successfully",
      product: {
        ...updatedProduct,
        price: parseFloat(updatedProduct.price),
      },
    });
  } catch (error) {
    console.error("Error updating product stock:", error);
    res.status(500).json({ success: false, message: "Error updating stock" });
  }
});

// Bulk update product stocks
router.post("/bulk-stock", async (req, res) => {
  try {
    const { stockSheet } = req.body; // Array of { id, stock }

    if (!stockSheet || !Array.isArray(stockSheet)) {
      return res.status(400).json({ success: false, message: "Valid stockSheet array is required" });
    }

    // Execute bulk updates in a database transaction
    await prisma.$transaction(
      stockSheet.map((item) =>
        prisma.products.update({
          where: { id: parseInt(item.id) },
          data: { stock: parseInt(item.stock) },
        })
      )
    );

    res.json({ success: true, message: "Bulk stockheet updated successfully" });
  } catch (error) {
    console.error("Error bulk updating product stocks:", error);
    res.status(500).json({ success: false, message: "Error bulk updating product stocks" });
  }
});

module.exports = router;
