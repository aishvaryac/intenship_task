// Single place that reads and validates environment variables.
import { z } from "zod";

const envSchema = z.object({
  VITE_APP_NAME: z.string().default("PulseWorks AI"),
  VITE_APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  VITE_APP_VERSION: z.string().default("0.1.0"),
  VITE_BANNER_ENABLED: z.string().default("true"),
  VITE_BANNER_MESSAGE: z.string().default("Welcome to PulseWorks AI"),
  VITE_BANNER_TYPE: z.enum(["info", "success", "warning", "maintenance"]).default("info"),
  VITE_BANNER_DISMISSIBLE: z.string().default("true"),
  VITE_API_BASE_URL: z.string().default("http://localhost:4000/api"),

  // External (third-party) API consumed by the Tasks "Import" feature.
  VITE_EXTERNAL_API_URL: z.string().default("https://jsonplaceholder.typicode.com"),
  // Comma separated list of hostnames the app is allowed to call. Anything else is blocked.
  VITE_EXTERNAL_API_ALLOWED_HOSTS: z.string().default("jsonplaceholder.typicode.com"),
  VITE_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(8000),
});

const parsed = envSchema.safeParse(import.meta.env);
if (!parsed.success) {
  console.warn("Invalid environment config, using defaults:", parsed.error.flatten().fieldErrors);
}
const raw = parsed.success ? parsed.data : envSchema.parse({});

export const env = {
  appName: raw.VITE_APP_NAME,
  appEnv: raw.VITE_APP_ENV,
  appVersion: raw.VITE_APP_VERSION,
  apiBaseUrl: raw.VITE_API_BASE_URL,
  banner: {
    enabled: raw.VITE_BANNER_ENABLED === "true",
    message: raw.VITE_BANNER_MESSAGE,
    type: raw.VITE_BANNER_TYPE,
    dismissible: raw.VITE_BANNER_DISMISSIBLE === "true",
  },
  externalApi: {
    baseUrl: raw.VITE_EXTERNAL_API_URL.replace(/\/+$/, ""),
    allowedHosts: raw.VITE_EXTERNAL_API_ALLOWED_HOSTS.split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
    timeoutMs: raw.VITE_API_TIMEOUT_MS,
  },
};
