// Single place that reads and validates environment variables. Fails fast on bad config.
import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z
    .string({ required_error: "MONGODB_URI is required" })
    .regex(/^mongodb(\+srv)?:\/\//, "MONGODB_URI must start with mongodb:// or mongodb+srv://"),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  JSON_BODY_LIMIT: z.string().regex(/^\d+(b|kb|mb)$/i).default("10kb"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
});

/** Turns "http://a.com, https://b.com/" into ["http://a.com", "https://b.com"]; rejects "*". */
export function parseOrigins(list) {
  return list
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((o) => {
      if (o === "*") throw new Error('CORS_ORIGINS must list explicit origins, "*" is not allowed');
      let u;
      try {
        u = new URL(o);
      } catch {
        throw new Error(`CORS_ORIGINS contains an invalid origin: "${o}"`);
      }
      if (!["http:", "https:"].includes(u.protocol)) throw new Error(`Invalid CORS origin: "${o}"`);
      return u.origin; // normalises case, drops trailing slash / path
    });
}

const result = schema.safeParse(process.env);
if (!result.success) {
  console.error("Invalid environment configuration:", result.error.flatten().fieldErrors);
  process.exit(1);
}
const e = result.data;

let corsOrigins;
try {
  corsOrigins = parseOrigins(e.CORS_ORIGINS);
  if (corsOrigins.length === 0) throw new Error("CORS_ORIGINS must contain at least one origin");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

export const env = {
  nodeEnv: e.NODE_ENV,
  isProd: e.NODE_ENV === "production",
  isTest: e.NODE_ENV === "test",
  port: e.PORT,
  mongoUri: e.MONGODB_URI,
  corsOrigins,
  jsonBodyLimit: e.JSON_BODY_LIMIT,
  rateLimit: { windowMs: e.RATE_LIMIT_WINDOW_MS, max: e.RATE_LIMIT_MAX },
  trustProxy: e.TRUST_PROXY,
};
