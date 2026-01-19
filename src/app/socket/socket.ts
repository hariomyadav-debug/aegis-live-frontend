// @ts-nocheck
import Cookies from "js-cookie";
import { io } from "socket.io-client";

let socket: SocketIOClient | null = null;
export const socketInstance = () => {
  // Skip socket initialization during SSR
  if (typeof window === 'undefined') {
    return null;
  }
  
  if (!socket) {
    const token = Cookies.get("AegisLive_auth_token");
    socket = io(`${process.env.NEXT_PUBLIC_SOCKET_URL}`, {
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


