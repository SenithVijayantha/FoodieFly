import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { requiredEnv } from "./src/config/env";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: requiredEnv("DATABASE_URL") },
});
