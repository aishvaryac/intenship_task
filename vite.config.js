import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");

  // Enforce HTTPS in production builds: refuse to ship a bundle that talks to an insecure or missing API.
  if (mode === "production") {
    const api = env.VITE_API_BASE_URL || process.env.VITE_API_BASE_URL;
    if (!api || !/^https:\/\//i.test(api)) {
      throw new Error(
        "VITE_API_BASE_URL must be set to an https:// URL for production builds (e.g. https://pulseworks-api.onrender.com/api)."
      );
    }
  }

  return {
    plugins: [react()],
    server: { port: 5173 },
  };
});
