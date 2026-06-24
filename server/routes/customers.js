const express = require("express");
const router = express.Router();
const prisma = require("../db");

// Get all customers
router.get("/", async (req, res) => {
  try {
    const customersList = await prisma.customers.findMany({
      orderBy: { name: "asc" },
    });
    res.json(customersList);
  } catch (error) {
    console.error("Error fetching customers:", error);
    res.status(500).json({ success: false, message: "Error fetching customers" });
  }
});

// Add a customer
router.post("/", async (req, res) => {
  try {
    const { name, phone } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ success: false, message: "Name and phone are required" });
    }

    // Check if phone number already exists
    const existing = await prisma.customers.findUnique({
      where: { phone },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "Customer with this phone number already exists",
        customer: existing,
      });
    }

    const newCustomer = await prisma.customers.create({
      data: {
        name,
        phone,
        loyalty_points: 0,
        total_visits: 0,
      },
    });

    res.json({
      success: true,
      message: "Customer added successfully",
      customer: newCustomer,
    });
  } catch (error) {
    console.error("Error adding customer:", error);
    res.status(500).json({ success: false, message: "Error adding customer" });
  }
});

module.exports = router;
