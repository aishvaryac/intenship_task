import { Router } from "express";
import mongoose from "mongoose";
import { limitWrites } from "../middleware/security.js";
import taskRoutes from "./task.routes.js";
import userRoutes from "./user.routes.js";
import aiRoutes from "./ai.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "degraded" });
});

router.use(limitWrites); // tighter rate limit for POST / PATCH / DELETE
router.use("/tasks", taskRoutes);
router.use("/users", userRoutes);
router.use("/ai", aiRoutes);

export default router;
