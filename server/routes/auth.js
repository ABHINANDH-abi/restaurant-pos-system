const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../db");

const JWT_SECRET = process.env.JWT_SECRET || "mandhi_super_secret_pos_key_123";

// User Registration Route
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email, and password are required" });
    }

    // Check if email already registered
    const existingUser = await prisma.users.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(400).json({ success: false, message: "Email is already registered" });
    }

    // Hash the password securely
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const newUser = await prisma.users.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: role || "cashier", // Defaults to cashier
      },
    });

    res.json({
      success: true,
      message: "User registered successfully",
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error) {
    console.error("Error during registration:", error);
    res.status(500).json({ success: false, message: "Server error during registration" });
  }
});

// User Login Route
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    // Find the user by email or name (username)
    const user = await prisma.users.findFirst({
      where: {
        OR: [
          { email: email },
          { name: email }
        ]
      },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: "Invalid email or password" });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Invalid email or password" });
    }

    // Generate JWT Token
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Error during login:", error);
    res.status(500).json({ success: false, message: "Server error during login" });
  }
});

// GET /auth/employees - List all worker/cashier employees
router.get("/employees", async (req, res) => {
  try {
    const employees = await prisma.users.findMany({
      where: {
        role: {
          not: "admin"
        }
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        created_at: true
      },
      orderBy: {
        created_at: "desc"
      }
    });
    res.json({ success: true, employees });
  } catch (error) {
    console.error("Error fetching employees:", error);
    res.status(500).json({ success: false, message: "Error fetching employees" });
  }
});

// POST /auth/employees - Add a new cashier/worker account
router.post("/employees", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: "Username and password are required" });
    }

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      return res.status(400).json({ success: false, message: "Invalid username" });
    }

    // Check if username already exists in either name or email columns
    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [
          { email: trimmedUsername },
          { name: trimmedUsername }
        ]
      }
    });

    if (existingUser) {
      return res.status(400).json({ success: false, message: "Username or email is already registered" });
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const newEmployee = await prisma.users.create({
      data: {
        name: trimmedUsername,
        email: trimmedUsername, // Set email to username to maintain uniqueness and ease lookup
        password: hashedPassword,
        role: "worker"
      }
    });

    res.json({
      success: true,
      message: "Employee added successfully",
      employee: {
        id: newEmployee.id,
        name: newEmployee.name,
        email: newEmployee.email,
        role: newEmployee.role
      }
    });
  } catch (error) {
    console.error("Error adding employee:", error);
    res.status(500).json({ success: false, message: "Server error during adding employee" });
  }
});

// DELETE /auth/employees/:id - Remove an employee account
router.delete("/employees/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const employeeId = parseInt(id);

    const user = await prisma.users.findUnique({
      where: { id: employeeId }
    });

    if (!user) {
      return res.status(404).json({ success: false, message: "Employee account not found" });
    }

    if (user.role === "admin") {
      return res.status(400).json({ success: false, message: "Cannot delete an administrator account" });
    }

    await prisma.users.delete({
      where: { id: employeeId }
    });

    res.json({ success: true, message: "Employee removed successfully" });
  } catch (error) {
    console.error("Error deleting employee:", error);
    res.status(500).json({ success: false, message: "Error deleting employee" });
  }
});

module.exports = router;
