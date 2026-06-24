const express = require("express");
const router = express.Router();
const prisma = require("../db");
const { emitToStore } = require("../socket");

// Get all tables for the current store
router.get("/", async (req, res) => {
  try {
    let storeTables = await prisma.tables.findMany({
      where: { store_name: req.storeName },
      orderBy: { id: "asc" }
    });

    // Auto-seed default 24 tables if none exist for this store
    if (storeTables.length === 0) {
      const defaultTables = [];
      for (let i = 1; i <= 12; i++) {
        defaultTables.push({ table_number: `AC-${i}`, section: "AC", store_name: req.storeName });
      }
      for (let i = 1; i <= 12; i++) {
        defaultTables.push({ table_number: `Non-AC-${i}`, section: "Non-AC", store_name: req.storeName });
      }

      await prisma.tables.createMany({
        data: defaultTables
      });

      storeTables = await prisma.tables.findMany({
        where: { store_name: req.storeName },
        orderBy: { id: "asc" }
      });
    }

    res.json({ success: true, tables: storeTables });
  } catch (error) {
    console.error("Error fetching tables:", error);
    res.status(500).json({ success: false, message: "Error fetching tables" });
  }
});

// Add a new table dynamically
router.post("/add", async (req, res) => {
  try {
    const { table_number, section } = req.body;
    if (!table_number || !section) {
      return res.status(400).json({ success: false, message: "Table number and section are required" });
    }

    // Check if table already exists in this store context
    const existing = await prisma.tables.findFirst({
      where: {
        table_number,
        store_name: req.storeName
      }
    });

    if (existing) {
      return res.status(400).json({ success: false, message: `Table "${table_number}" already exists in this branch.` });
    }

    const newTable = await prisma.tables.create({
      data: {
        table_number,
        section,
        store_name: req.storeName
      }
    });

    // Real-time push: notify all clients about new table
    emitToStore(req.storeName, "table_update", { action: "added", table: newTable });

    res.json({ success: true, message: `Table ${table_number} added successfully.`, table: newTable });
  } catch (error) {
    console.error("Error adding table:", error);
    res.status(500).json({ success: false, message: "Error adding table" });
  }
});

module.exports = router;
