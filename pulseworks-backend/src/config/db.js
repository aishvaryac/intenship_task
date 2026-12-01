import mongoose from "mongoose";
import { env } from "./env.js";

// Defence in depth against NoSQL operator injection: any "$op" object that sneaks into a
// query filter is wrapped in $eq instead of being executed. Unknown query fields are ignored.
mongoose.set("sanitizeFilter", true);
mongoose.set("strictQuery", true);

export async function connectDB() {
  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10_000,
  });
  console.log("MongoDB connected");
}

export const disconnectDB = () => mongoose.disconnect();
