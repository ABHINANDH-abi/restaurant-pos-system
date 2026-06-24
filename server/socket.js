/**
 * socket.js — Singleton Socket.io instance
 * Exported so any route file can emit events without re-importing io.
 */

let _io = null;

/**
 * Initialize the Socket.io server.
 * Call this once from server.js with the http.Server instance.
 * @param {import('http').Server} httpServer
 */
function init(httpServer) {
  const { Server } = require("socket.io");
  _io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    },
  });

  _io.on("connection", (socket) => {
    const store = socket.handshake.query.store || "default";
    socket.join(store); // Join store-specific room
    console.log(`[Socket.io] Client connected: ${socket.id} → room: "${store}"`);

    socket.on("disconnect", () => {
      console.log(`[Socket.io] Client disconnected: ${socket.id}`);
    });
  });

  return _io;
}

/**
 * Get the initialized Socket.io instance.
 * @returns {import('socket.io').Server}
 */
function getIO() {
  if (!_io) throw new Error("Socket.io not initialized. Call init(httpServer) first.");
  return _io;
}

/**
 * Emit an event to all clients in the given store room.
 * @param {string} storeName
 * @param {string} event
 * @param {*} data
 */
function emitToStore(storeName, event, data) {
  if (!_io) return;
  _io.to(storeName).emit(event, data);
}

module.exports = { init, getIO, emitToStore };
