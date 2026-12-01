import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "../db/schema.js";
import { requiredEnv } from "./env.js";

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
pool.on("error", error => console.error("Idle database connection failed", error.message));
export const db = drizzle(pool, { schema });

export async function connectDatabase() {
  requiredEnv("DATABASE_URL");
  await pool.query("SELECT 1");
  console.log("Database connected");
}

export function disconnectDatabase() {
  return pool.end();
}
