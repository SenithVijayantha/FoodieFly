import bcrypt from "bcrypt";
import validator from "validator";
import { eq } from "drizzle-orm";
import { AppError } from "../../common/app-error.js";
import { db } from "../../config/database.js";
import { users } from "../../db/schema.js";

type Credentials = Pick<typeof users.$inferSelect, "email" | "password">;

export async function signIn({ email, password }: Credentials) {
  const [user] = await db.select({ id: users._id, password: users.password }).from(users).where(eq(users.email, email));
  if (!user) throw new AppError(400, "User does not exists");
  if (!await bcrypt.compare(password, user.password)) throw new AppError(400, "Incorrect password");
  return user.id;
}

export async function signUp({ name, email, password }: Credentials & { name: string }) {
  const [existing] = await db.select({ id: users._id }).from(users).where(eq(users.email, email));
  if (existing) throw new AppError(409, "User already exists");
  if (!validator.isEmail(email)) throw new AppError(400, "Email is not valid");
  if (password.length < 8) throw new AppError(400, "Password should be equal or longer than 8 characters");

  const hash = await bcrypt.hash(password, 10);
  const [saved] = await db.insert(users).values({ name, email, password: hash }).onConflictDoNothing({ target: users.email })
    .returning({ _id: users._id, name: users.name, email: users.email, __v: users.__v });
  if (!saved) throw new AppError(409, "User already exists");
  return { ...saved, cartData: {} };
}
