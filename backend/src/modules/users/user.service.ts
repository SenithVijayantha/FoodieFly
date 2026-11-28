import bcrypt from "bcrypt";
import validator from "validator";
import { AppError } from "../../common/app-error.js";
import UserModel, { type User } from "./user.model.js";

type Credentials = Pick<User, "email" | "password">;

export async function signIn({ email, password }: Credentials) {
  const user = await UserModel.findOne({ email });
  if (!user) throw new AppError(400, "User does not exists");
  if (!await bcrypt.compare(password, user.password)) throw new AppError(400, "Incorrect password");
  return user._id.toString();
}

export async function signUp({ name, email, password }: Credentials & { name: string }) {
  if (await UserModel.exists({ email })) throw new AppError(409, "User already exists");
  // Check in the original order so existing accounts still receive the conflict response.
  if (!validator.isEmail(email)) throw new AppError(400, "Email is not valid");
  if (password.length < 8) throw new AppError(400, "Password should be equal or longer than 8 characters");

  const hashedPassword = await bcrypt.hash(password, 10);
  try {
    const saved = await UserModel.create({ name, email, password: hashedPassword });
    const { password: _hash, ...user } = saved.toObject({ minimize: false });
    return user;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) {
      throw new AppError(409, "User already exists");
    }
    throw error;
  }
}
