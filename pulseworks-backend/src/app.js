import express from "express";
import { env } from "./config/env.js";
import {
  helmetMiddleware,
  corsMiddleware,
  globalLimiter,
  requestId,
  noStore,
  requireJson,
} from "./middleware/security.js";
import { sanitizeRequest } from "./middleware/sanitize.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import routes from "./routes/index.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  if (env.trustProxy) app.set("trust proxy", env.trustProxy);

  // Order matters: headers + CORS + rate limit first, so rejected requests are cheap.
  app.use(requestId);
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(noStore);
  app.use(globalLimiter);

  app.use(requireJson);
  app.use(express.json({ limit: env.jsonBodyLimit, strict: true })); // objects/arrays only
  app.use(sanitizeRequest); // strips $operators, dotted and __proto__ keys

  app.use("/api", routes);

  app.use(notFound);
  app.use(errorHandler); // must be last

  return app;
}
