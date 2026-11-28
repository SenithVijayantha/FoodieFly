import mongoose from "mongoose";

import { requiredEnv } from "./env.js";

export const connectDB = async () => {
  try {
    mongoose.connection.on("connected", () =>
      console.log("Database connected")
    );
    await mongoose.connect(requiredEnv("MONGO_URI"));
  } catch (error) {
    console.error(error);
  }
};
