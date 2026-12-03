import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { validate } from "../middleware/validate.js";
import { text } from "../validators/common.js";
import { PRIORITIES, STATUSES } from "../models/constants.js";
import { summarizeTasks } from "../services/aiClient.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

// The frontend keeps tasks in the browser, so it sends them here. Only these fields are accepted.
const body = z
  .object({
    today: date,
    tasks: z
      .array(
        z
          .object({
            title: text("Title", { min: 1, max: 200 }),
            description: text("Description", { max: 200, multiline: true }).default(""),
            status: z.enum(STATUSES),
            priority: z.enum(PRIORITIES),
            dueDate: date,
          })
          .strict()
      )
      .min(1)
      .max(20),
  })
  .strict();

const limiter = (options) =>
  rateLimit({
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new ApiError(429, "Summary limit reached, please try again later", { code: "rate_limited" })),
    ...options,
  });

const perIp = limiter({ windowMs: 60_000, limit: 5 });
// This API has no login yet, so also cap total AI spend across all callers.
const overall = limiter({ windowMs: 3_600_000, limit: 100, keyGenerator: () => "all" });

const router = Router();

router.post(
  "/summarize",
  perIp,
  overall,
  validate({ body }),
  asyncHandler(async (req, res) => {
    const { tasks, today } = req.valid.body;
    res.json({ data: { summary: await summarizeTasks(tasks, today) } });
  })
);

export default router;
