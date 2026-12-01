import mongoose from "mongoose";
import { env } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { createApp } from "./app.js";
import "./models/User.js";
import "./models/Task.js";

async function main() {
  await connectDB();
  // Make sure unique indexes (e.g. User.email) exist before accepting traffic.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));

  const server = createApp().listen(env.port, () =>
    console.log(`PulseWorks API listening on :${env.port} (${env.nodeEnv}) - CORS: ${env.corsOrigins.join(", ")}`)
  );

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref(); // force-exit if connections hang
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
  process.exit(1);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  process.exit(1);
});

main().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
