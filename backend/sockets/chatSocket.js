const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Message = require("../models/Message");
const Notification = require("../models/Notification");

function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  const item = cookieHeader.split(";").map(v => v.trim()).find(v => v.startsWith(`${name}=`));
  if (!item) return null;
  try { return decodeURIComponent(item.slice(name.length + 1)); }
  catch { return null; }
}

function initializeChatSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = readCookie(socket.handshake.headers.cookie, "token");
      if (!token) return next(new Error("Authentication required"));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("_id name email role");
      if (!user) return next(new Error("User account not found"));
      socket.user = user;
      next();
    } catch {
      next(new Error("Invalid or expired session"));
    }
  });

  io.on("connection", socket => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);
    socket.join("workspace:main");

    socket.on("chat_message", async (payload = {}, acknowledge = () => {}) => {
      try {
        const receiverId = String(payload.receiverId || "");
        const content = String(payload.content || "").trim();
        if (!/^[a-f\d]{24}$/i.test(receiverId)) {
          return acknowledge({ success: false, message: "Choose a valid recipient" });
        }
        if (receiverId === userId) {
          return acknowledge({ success: false, message: "You cannot message yourself" });
        }
        if (!content || content.length > 2000) {
          return acknowledge({ success: false, message: "Message must contain 1–2000 characters" });
        }
        const receiver = await User.findById(receiverId).select("_id name");
        if (!receiver) return acknowledge({ success: false, message: "Recipient not found" });

        const saved = await Message.create({
          sender: socket.user._id,
          receiver: receiver._id,
          content
        });
        const message = await Message.findById(saved._id)
          .populate("sender", "name email role")
          .populate("receiver", "name email role");

        io.to(`user:${receiverId}`).emit("receive_msg", message);
        io.to(`user:${receiverId}`).emit("notification:new", {
          type: "message",
          title: `New message from ${socket.user.name}`,
          body: content.length > 90 ? `${content.slice(0, 87)}...` : content,
          link: "/chat",
          createdAt: message.createdAt,
          _id: String(message._id)
        });

        await Notification.create({
          recipient: receiver._id,
          sender: socket.user._id,
          type: "message",
          title: `New message from ${socket.user.name}`,
          body: content.length > 90 ? `${content.slice(0, 87)}...` : content,
          link: "/chat"
        });

        acknowledge({ success: true, data: message });
      } catch (error) {
        console.error("Socket message error:", error.message);
        acknowledge({ success: false, message: "Message could not be sent" });
      }
    });

    socket.on("disconnect", () => {
      // Socket.IO automatically leaves all joined rooms.
    });
  });
}

module.exports = initializeChatSocket;
