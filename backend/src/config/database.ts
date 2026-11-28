import mongoose from "mongoose";
import { requiredEnv } from "./env.js";

export async function connectDatabase() {
  await mongoose.connect(requiredEnv("MONGO_URI"));
  console.log("Database connected");
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}
