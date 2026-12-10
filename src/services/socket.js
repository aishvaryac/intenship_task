import { io } from "socket.io-client";

const API_ROOT = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api")
  .replace(/\/api\/?$/, "");

let socket;

export function getSocket() {
  if (!socket) {
    socket = io(API_ROOT, {
      autoConnect: false,
      withCredentials: true,
      transports: ["websocket", "polling"]
    });
  }
  return socket;
}
