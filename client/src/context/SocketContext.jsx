/**
 * SocketContext.jsx
 * Provides a single shared Socket.io-client instance to the entire React app.
 * Components subscribe to real-time events via the useSocket() hook.
 */

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { getAPIUrl } from "../api";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const storeName =
      localStorage.getItem("pd_store") || "Persian Qureshi Mandi - Kochi (HQ)";

    const socket = io(getAPIUrl(), {
      query: { store: storeName },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setIsConnected(true);
      console.log("[Socket.io] Connected:", socket.id);
    });

    socket.on("disconnect", () => {
      setIsConnected(false);
      console.log("[Socket.io] Disconnected");
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

/**
 * useSocket() — hook to access the socket instance and connection status.
 * @returns {{ socket: import('socket.io-client').Socket, isConnected: boolean }}
 */
export function useSocket() {
  return useContext(SocketContext);
}

export default SocketContext;
