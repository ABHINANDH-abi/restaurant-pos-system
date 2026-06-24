const http = require("http");
const express = require("express");
const cors = require("cors");
const orderRoutes = require("./routes/orders");
const productRoutes = require("./routes/products");
const customerRoutes = require("./routes/customers");
const dashboardRoutes = require("./routes/dashboard");
const authRoutes = require("./routes/auth");
const tableRoutes = require("./routes/tables");
const printRoutes = require("./routes/print");
const socketManager = require("./socket");

const app = express();
const server = http.createServer(app); // Wrap Express in raw HTTP server for Socket.io

// Initialize Socket.io on the HTTP server
socketManager.init(server);

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  req.storeName = req.headers["x-store-name"] || "Persian Qureshi Mandi - Kochi (HQ)";
  next();
});

app.use("/orders", orderRoutes);
app.use("/products", productRoutes);
app.use("/customers", customerRoutes);
app.use("/dashboard", dashboardRoutes);
app.use("/auth", authRoutes);
app.use("/tables", tableRoutes);
app.use("/print", printRoutes);

// Health check — used by the APK setup screen to verify server connection
app.get("/health", (req, res) => {
  res.json({ ok: true, server: "Persian Qureshi Mandi POS", version: "1.0" });
});

// In-memory registry for waiter/cashier devices
global.connectedDevices = {};

// Device Heartbeat Route
app.post("/devices/heartbeat", (req, res) => {
  const { deviceId, deviceName, waiterName, email, role } = req.body;
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
  
  if (!deviceId) {
    return res.status(400).json({ success: false, message: "deviceId is required" });
  }

  global.connectedDevices[deviceId] = {
    deviceId,
    deviceName: deviceName || "Unknown Device",
    waiterName: waiterName || "Anonymous",
    email: email || "",
    role: role || "Worker",
    ip: ip.replace("::ffff:", ""), // clean ipv6-mapped ipv4 loopback prefixes
    userAgent: req.headers["user-agent"],
    lastActive: new Date(),
    storeName: req.storeName,
  };

  res.json({ success: true });
});

// Get active devices (last active within 60 seconds) for the current store
app.get("/devices", (req, res) => {
  const now = new Date();
  const threshold = 60 * 1000;
  
  const activeDevices = Object.values(global.connectedDevices).filter(device => {
    return (now - new Date(device.lastActive) < threshold) && (device.storeName === req.storeName);
  });

  res.json({ success: true, devices: activeDevices });
});


app.get("/", (req, res) => {
  res.send("Persian Qureshi Mandi — POS API Running");
});

// Use http server (not app.listen) so Socket.io shares the same port
server.listen(5000, "0.0.0.0", () => {
  console.log("Server + Socket.io running on port 5000");
});