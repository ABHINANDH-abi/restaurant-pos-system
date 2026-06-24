/**
 * routes/print.js
 * KOT and receipt print dispatch via ESC/POS over TCP (WiFi thermal printers).
 * Bill receipt printing is done via browser window.print() on the client side.
 */

const express = require("express");
const net = require("net"); // Node.js built-in TCP
const router = express.Router();

// ─── ESC/POS Helper constants ────────────────────────────────────────────────
const ESC = 0x1b;
const GS  = 0x1d;

const CMD = {
  INIT:        Buffer.from([ESC, 0x40]),                  // Initialize printer
  BOLD_ON:     Buffer.from([ESC, 0x45, 0x01]),
  BOLD_OFF:    Buffer.from([ESC, 0x45, 0x00]),
  ALIGN_LEFT:  Buffer.from([ESC, 0x61, 0x00]),
  ALIGN_CENTER:Buffer.from([ESC, 0x61, 0x01]),
  ALIGN_RIGHT: Buffer.from([ESC, 0x61, 0x02]),
  DOUBLE_HEIGHT:Buffer.from([ESC, 0x21, 0x10]),
  NORMAL_SIZE: Buffer.from([ESC, 0x21, 0x00]),
  CUT:         Buffer.from([GS,  0x56, 0x42, 0x00]),      // Full cut
  LF:          Buffer.from([0x0a]),                         // Line feed
  DIVIDER:     Buffer.from(Buffer.from("--------------------------------\n", "ascii")),
  DOUBLE_DIV:  Buffer.from(Buffer.from("================================\n", "ascii")),
};

function line(text = "") {
  return Buffer.from(text + "\n", "ascii");
}

function padEnd(str, len) {
  return String(str).substring(0, len).padEnd(len, " ");
}

function padStart(str, len) {
  return String(str).substring(0, len).padStart(len, " ");
}

/**
 * Build KOT (Kitchen Order Ticket) ESC/POS buffer.
 */
function buildKOTBuffer({ items, tableNo, orderType, orderNo, waiterName, note }) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-IN", { hour12: true, hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString("en-IN");

  const chunks = [
    CMD.INIT,
    CMD.ALIGN_CENTER,
    CMD.BOLD_ON,
    CMD.DOUBLE_HEIGHT,
    line("KITCHEN ORDER TICKET"),
    CMD.NORMAL_SIZE,
    CMD.BOLD_OFF,
    line("PERSIAN QURESHI MANDI"),
    CMD.DOUBLE_DIV,
    CMD.ALIGN_LEFT,
    line(`Date : ${dateStr}   Time : ${timeStr}`),
    line(`Table: ${tableNo || "Takeaway"}   Order#: ${orderNo || "N/A"}`),
    line(`Type : ${orderType || "Dine In"}   Waiter: ${waiterName || "N/A"}`),
    CMD.DIVIDER,
    CMD.BOLD_ON,
    line(`${"#".padEnd(3)} ${"ITEM".padEnd(22)} ${"QTY".padStart(4)}`),
    CMD.BOLD_OFF,
    CMD.DIVIDER,
  ];

  (items || []).forEach((item, i) => {
    const sl = String(i + 1).padEnd(3);
    const name = padEnd(item.name || item.product_name || "Item", 22);
    const qty = padStart(String(item.quantity || 1), 4);
    chunks.push(line(`${sl} ${name} ${qty}`));
    if (item.note) {
      chunks.push(line(`   ** ${item.note}`));
    }
  });

  chunks.push(
    CMD.DIVIDER,
    line(`Total Items: ${(items || []).length}`),
  );

  if (note) {
    chunks.push(
      CMD.BOLD_ON,
      line(`Note: ${note}`),
      CMD.BOLD_OFF,
    );
  }

  chunks.push(
    CMD.DIVIDER,
    CMD.ALIGN_CENTER,
    line("** KITCHEN COPY **"),
    CMD.LF,
    CMD.LF,
    CMD.LF,
    CMD.CUT,
  );

  return Buffer.concat(chunks);
}

/**
 * Build a TEST ticket ESC/POS buffer.
 */
function buildTestBuffer() {
  return Buffer.concat([
    CMD.INIT,
    CMD.ALIGN_CENTER,
    CMD.BOLD_ON,
    CMD.DOUBLE_HEIGHT,
    line("TEST PRINT"),
    CMD.NORMAL_SIZE,
    CMD.BOLD_OFF,
    line("PERSIAN QURESHI MANDI"),
    CMD.DIVIDER,
    CMD.ALIGN_LEFT,
    line("KOT Printer connection is working!"),
    line("All systems operational."),
    CMD.DIVIDER,
    CMD.ALIGN_CENTER,
    CMD.LF,
    CMD.LF,
    CMD.LF,
    CMD.CUT,
  ]);
}

/**
 * Send a raw buffer to a TCP printer (ESC/POS WiFi thermal).
 */
function sendToPrinter(ip, port, buffer) {
  return new Promise((resolve, reject) => {
    const client = new net.Socket();
    const timeout = 8000; // 8 second timeout

    client.setTimeout(timeout);

    client.connect(parseInt(port) || 9100, ip, () => {
      client.write(buffer, (err) => {
        if (err) {
          client.destroy();
          return reject(err);
        }
        // Give printer time to receive data before closing
        setTimeout(() => {
          client.destroy();
          resolve();
        }, 500);
      });
    });

    client.on("timeout", () => {
      client.destroy();
      reject(new Error(`Connection to ${ip}:${port} timed out after ${timeout}ms`));
    });

    client.on("error", (err) => {
      client.destroy();
      reject(err);
    });
  });
}

// ─── Routes ──────────────────────────────────────────────────────────────────

/**
 * POST /print/kot
 * Send a KOT to the WiFi kitchen printer via TCP.
 * Body: { kotIp, kotPort, items, tableNo, orderType, orderNo, waiterName, note }
 */
router.post("/kot", async (req, res) => {
  const { kotIp, kotPort, items, tableNo, orderType, orderNo, waiterName, note } = req.body;

  if (!kotIp) {
    return res.status(400).json({ success: false, message: "kotIp is required" });
  }
  if (!items || items.length === 0) {
    return res.status(400).json({ success: false, message: "No items provided for KOT" });
  }

  try {
    const buffer = buildKOTBuffer({ items, tableNo, orderType, orderNo, waiterName, note });
    await sendToPrinter(kotIp, kotPort || "9100", buffer);
    res.json({ success: true, message: `KOT sent to ${kotIp}:${kotPort}` });
  } catch (err) {
    console.error("[KOT Print Error]", err.message);
    res.status(500).json({ success: false, message: `Print failed: ${err.message}` });
  }
});

/**
 * POST /print/kot-test
 * Send a test ticket to the KOT printer to verify connection.
 * Body: { kotIp, kotPort }
 */
router.post("/kot-test", async (req, res) => {
  const { kotIp, kotPort } = req.body;

  if (!kotIp) {
    return res.status(400).json({ success: false, message: "kotIp is required" });
  }

  try {
    const buffer = buildTestBuffer();
    await sendToPrinter(kotIp, kotPort || "9100", buffer);
    res.json({ success: true, message: `Test ticket sent to ${kotIp}:${kotPort} successfully!` });
  } catch (err) {
    console.error("[KOT Test Print Error]", err.message);
    res.status(500).json({
      success: false,
      message: `Could not reach printer at ${kotIp}:${kotPort}. Check IP, port, and WiFi network. Error: ${err.message}`,
    });
  }
});

module.exports = router;
