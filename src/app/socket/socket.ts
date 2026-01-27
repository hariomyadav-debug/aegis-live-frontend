// @ts-nocheck
import Cookies from "js-cookie";
import { io } from "socket.io-client";

let socket: SocketIOClient | null = null;

/**
 * Get the WebSocket URL with proper protocol (WSS for HTTPS, WS for HTTP)
 * This fixes Mixed Content errors by automatically upgrading to WSS when needed
 */
const getSocketUrl = () => {
  // Get the raw base URL without protocol
  let rawUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
  
  // Remove any existing protocol from the raw URL
  if (rawUrl) {
    rawUrl = rawUrl.replace(/^(https?|wss?):\/\//, "");
  } else {
    // Default to aegislive.com for production
    rawUrl = "aegislive.com";
  }
  
  // Use WSS for HTTPS pages, WS for HTTP pages
  const isHttps = typeof window !== 'undefined' && window.location.protocol === "https:";
  const protocol = isHttps ? "wss://" : "ws://";
  
  return `${protocol}${rawUrl}`;
};

export const socketInstance = () => {
  // Skip socket initialization during SSR
  if (typeof window === 'undefined') {
    return null;
  }
  
  if (!socket) {
    const token = Cookies.get("AegisLive_auth_token");
    const socketUrl = getSocketUrl();
    
    socket = io(socketUrl, {
      path: "/socket",
      transports: ["websocket"],
      auth: { token },
    });

    socket.on("connect", () => {
      if (socket) {
        Cookies.set("socketId", socket.id);
      }
    });

    socket.on("connect_error", (err) => {
      // console.error("❌ Socket connection error:", err.message);
    });
  }
  return socket;
};


