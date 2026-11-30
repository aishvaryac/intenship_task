// Helmet headers, CORS allowlist, rate limiting and a few small hardening middlewares.
import crypto from "node:crypto";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

// ---------------------------------------------------------------- Helmet
// This is a JSON API: it never serves HTML, so the CSP forbids loading or framing anything.
export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  referrerPolicy: { policy: "no-referrer" },
  // HSTS only matters over HTTPS; enable it in production (browsers ignore it on http).
  strictTransportSecurity: env.isProd ? { maxAge: 31_536_000, includeSubDomains: true } : false,
  // Defaults kept on: X-Content-Type-Options, X-Frame-Options, COOP, CORP (same-origin),
  // X-DNS-Prefetch-Control, X-Download-Options, X-Permitted-Cross-Domain-Policies,
  // Origin-Agent-Cluster, and X-Powered-By removal.
});

// ---------------------------------------------------------------- CORS
// Only origins listed in CORS_ORIGINS may call the API from a browser.
// Requests with no Origin header (curl, server-to-server, health checks) are not browser
// cross-origin requests, so CORS does not apply to them - they still pass through the same
// validation, rate limiting and (later) authentication as everything else.
export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
    callback(new ApiError(403, "Origin not allowed", { code: "cors_forbidden" }));
  },
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Accept"], // add "Authorization" when JWT auth lands
  credentials: false, // flip to true only together with cookie auth + a strict origin list
  maxAge: 600,
  optionsSuccessStatus: 204,
});

// ---------------------------------------------------------------- Rate limiting
const limitHandler = (_req, _res, next) =>
  next(new ApiError(429, "Too many requests, please try again later", { code: "rate_limited" }));

const limiterBase = { windowMs: env.rateLimit.windowMs, standardHeaders: "draft-7", legacyHeaders: false, handler: limitHandler };

export const globalLimiter = rateLimit({ ...limiterBase, limit: env.rateLimit.max });
// Writes are cheaper to abuse (spam, bcrypt CPU), so they get a tighter budget.
export const writeLimiter = rateLimit({
  ...limiterBase,
  limit: Math.max(10, Math.floor(env.rateLimit.max / 5)),
});

/** Applies the write limiter to everything except safe methods. */
export const limitWrites = (req, res, next) =>
  ["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : writeLimiter(req, res, next);

// ---------------------------------------------------------------- Small hardening bits
export function requestId(req, res, next) {
  req.id = crypto.randomUUID();
  res.setHeader("X-Request-Id", req.id);
  next();
}

/** API responses can contain user data: never let browsers or proxies cache them. */
export function noStore(_req, res, next) {
  res.setHeader("Cache-Control", "no-store");
  next();
}

/** Mutating requests must be JSON. Blocks form-encoded / text/plain "simple request" tricks. */
export function requireJson(req, _res, next) {
  if (["POST", "PUT", "PATCH"].includes(req.method) && !req.is("application/json")) {
    return next(new ApiError(415, "Content-Type must be application/json", { code: "unsupported_media_type" }));
  }
  next();
}
