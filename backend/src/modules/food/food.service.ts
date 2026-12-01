import { unlink } from "node:fs/promises";
import { eq, getTableColumns } from "drizzle-orm";
import { AppError } from "../../common/app-error.js";
import { db } from "../../config/database.js";
import { foods } from "../../db/schema.js";

export async function add(input: typeof foods.$inferInsert) {
  await db.insert(foods).values(input);
}

export function list() {
  const { createdAt, ...fields } = getTableColumns(foods);
  return db.select(fields).from(foods).orderBy(createdAt, foods._id);
}

export async function remove(id: string) {
  const [food] = await db.delete(foods).where(eq(foods._id, id)).returning({ image: foods.image });
  if (!food) throw new AppError(404, "Food item not found");
  await unlink(`./uploads/${food.image}`).catch(error => console.error(error));
}
