const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const http = require("http");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const mongoSanitize = require("express-mongo-sanitize");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const taskRoutes = require("./routes/taskRoutes");
const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/authRoutes");
const aiRoutes = require("./routes/aiRoutes");
const activityRoutes = require("./routes/activityRoutes");
const messageRoutes = require("./routes/messageRoutes");
const initializeChatSocket = require("./sockets/chatSocket");
const errorMiddleware = require("./middleware/errorMiddleware");

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be set and contain at least 32 characters");
}

const isProd = process.env.NODE_ENV === "production";
const app = express();
const server = http.createServer(app);

// Normalise CLIENT_URL into an exact-match allowlist (no trailing slashes, no wildcards).
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",").map(value => value.trim().replace(/\/+$/, "")).filter(Boolean);

if (isProd) {
  const bad = allowedOrigins.filter(o => !/^https:\/\/[^*\s]+$/.test(o));
  if (!allowedOrigins.length || bad.length) {
    throw new Error(`CLIENT_URL must contain only exact https:// origins in production. Invalid: ${bad.join(", ") || "(empty)"}`);
  }
  if (!process.env.MONGO_URI || !process.env.MONGO_URI.startsWith("mongodb+srv://")) {
    console.warn("MONGO_URI is not a mongodb+srv:// (TLS) Atlas connection string.");
  }
}

// Render (and most PaaS) terminate TLS at a proxy. Trust it so req.secure, req.ip
// and rate limiting use the real client values.
app.set("trust proxy", 1);
app.disable("x-powered-by");

// Health check for Render. Registered before the HTTPS redirect so probes never get a 301.
app.get("/healthz", (req, res) => res.status(200).json({ status: "ok" }));

// Enforce HTTPS in production: redirect any plain-HTTP request to HTTPS.
if (isProd) {
  app.use((req, res, next) => {
    if (req.secure || req.headers["x-forwarded-proto"] === "https") return next();
    if (req.method === "GET" || req.method === "HEAD") {
      return res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
    }
    return res.status(426).json({ success: false, message: "HTTPS is required" });
  });
}

app.use(helmet({
  // HSTS: 1 year, include subdomains (helmet default is 180 days; set explicitly).
  strictTransportSecurity: isProd ? { maxAge: 31536000, includeSubDomains: true, preload: false } : false,
  crossOriginResourcePolicy: { policy: "same-site" }
}));

const corsOptions = {
  origin: (origin, callback) => {
    // Requests without an Origin header (curl, health checks, server-to-server) are not browser CORS requests.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error("Origin not allowed by CORS");
    error.statusCode = 403;
    callback(error);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Accept"],
  credentials: true,
  maxAge: 600
};
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(cookieParser());
app.use(mongoSanitize());

const io = new Server(server, {
  cors: { origin: allowedOrigins, methods: ["GET", "POST"], credentials: true },
  allowRequest: (req, callback) => {
    // Block plain-HTTP socket handshakes in production.
    if (isProd && req.headers["x-forwarded-proto"] && req.headers["x-forwarded-proto"] !== "https") {
      return callback("HTTPS required", false);
    }
    callback(null, true);
  }
});
app.set("io", io);
initializeChatSocket(io);

app.get("/", (req, res) => res.json({ success: true, message: "PulseWorks Backend API is running" }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/messages", messageRoutes);

app.use((req, res, next) => {
  const error = new Error("API route not found");
  error.statusCode = 404;
  next(error);
});
app.use(errorMiddleware);

const PORT = process.env.PORT || 4000;

// Graceful shutdown (Render sends SIGTERM on deploy).
process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
});
(async () => {
  try {
    await connectDB();
    server.listen(PORT, () => console.log(`PulseWorks Backend + Socket.IO running on port ${PORT}`));
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
})();
