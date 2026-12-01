// Global error handling. Every failure leaves the API in one JSON shape:
//   { "error": { "code", "message", "details"?, "requestId" } }
// Internal error messages, stack traces and DB details are never sent in production.
import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

export const notFound = (_req, _res, next) => next(ApiError.notFound("Route not found"));

function normalise(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof ZodError) {
    return new ApiError(400, "Validation failed", {
      code: "validation_failed",
      details: err.issues.map((i) => ({ field: i.path.join(".") || "(root)", message: i.message })),
    });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return new ApiError(400, "Validation failed", {
      code: "validation_failed",
      details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    });
  }
  if (err instanceof mongoose.Error.CastError) {
    return new ApiError(400, `Invalid value for "${err.path}"`, { code: "bad_request" });
  }
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return new ApiError(409, `A record with this ${fields.join(", ") || "value"} already exists`, {
      code: "duplicate",
    }); // the duplicate VALUE is deliberately not echoed back
  }
  if (err?.type === "entity.parse.failed") return new ApiError(400, "Malformed JSON body", { code: "bad_json" });
  if (err?.type === "entity.too.large") return new ApiError(413, "Request body too large", { code: "payload_too_large" });
  // Other body-parser / http-errors client errors (415 unsupported charset, 400 bad encoding...)
  if (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 && err.expose) {
    return new ApiError(err.status, err.message, { code: "bad_request" });
  }
  return new ApiError(500, "Something went wrong on our side", { code: "internal_error" });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const apiErr = normalise(err);
  if (apiErr.status >= 500) {
    console.error(`[${req.id}] ${req.method} ${req.originalUrl}`, err);
  }

  const body = {
    error: {
      code: apiErr.code,
      message: apiErr.message,
      ...(apiErr.details && { details: apiErr.details }),
      requestId: req.id,
      ...(!env.isProd && apiErr.status >= 500 && { stack: err?.stack }),
    },
  };
  res.status(apiErr.status).json(body);
}
