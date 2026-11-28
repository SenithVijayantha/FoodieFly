import mongoose from "mongoose";

export interface User {
  name: string;
  email: string;
  password: string;
  cartData: Record<string, number>;
}

const userSchema = new mongoose.Schema<User>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    cartData: { type: Object, default: {} },
  },
  { minimize: false }
);

const userModel = mongoose.models.user
  ? mongoose.model<User>("user")
  : mongoose.model("user", userSchema);
export default userModel;
