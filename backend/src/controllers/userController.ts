import type { Handler } from "../types/http.js";
import bcrypt from "bcrypt";
import validator from "validator";

import userModel, { type User } from "../models/userModel.js";
import { setAuthCookie } from "../utils/jwt.js";

// sing in
type Credentials = Pick<User, "email" | "password">;

export const signInUser: Handler<Credentials> = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await userModel.findOne({ email });

    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "User does not exists" });
    }

    const isMatchPassword = await bcrypt.compare(password, user.password);

    if (!isMatchPassword) {
      return res.status(400).json({
        success: false,
        message: "Incorrect password",
      });
    }

    const payload = { userId: user._id };
    setAuthCookie(res, payload);

    return res.status(200).json({
      success: true,
      message: "User signed in successfully",
    });
  } catch (error) {
    console.error("sign in error", error instanceof Error ? error.message : error);
    return res.status(500).json({
      success: false,
      message: "Internal server error. Please try again later.",
    });
  }
};

// sign up
export const signUpUser: Handler<
  Credentials & { name: string },
  { success: true; data: Omit<User, "password">; message: string }
> = async (req, res) => {
  const { name, email, password } = req.body;

  try {
    // checks if the user already exists
    const user = await userModel.findOne({ email });
    if (user) {
      return res
        .status(409)
        .json({ success: false, message: "User already exists" });
    }

    // validate email format and password strength
    if (!validator.isEmail(email)) {
      return res
        .status(400)
        .json({ success: false, message: "Email is not valid" });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password should be equal or longer than 8 characters",
      });
    }

    // encrypt password
    const hashedPassword = await bcrypt.hash(
      password,
      await bcrypt.genSalt(10)
    );

    const newUser = new userModel({ name, email, password: hashedPassword });
    const savedUser = await newUser.save({});
    const { password: _, ...userData } = savedUser.toObject({ minimize: false });

    if (savedUser) {
      const payload = { userId: savedUser._id };
      setAuthCookie(res, payload);
    }
    return res.status(201).json({
      success: true,
      data: userData,
      message: "User created successfully",
    });
  } catch (error) {
    console.error("signup error", error instanceof Error ? error.message : error);
    return res.status(500).json({
      success: false,
      message: "Internal server error. Please try again later.",
    });
  }
};

// sign out
export const signOutUser: Handler<unknown, { success: true }> = (req, res) => {
  // console.log("signOutUser function executed");
  res.cookie("token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" ? true : false,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    expires: new Date(0), // Set expiration to a past date
    path: "/",
  });
  return res.json({ success: true });
};

// authenticate user
export const authenticateUser: Handler = (req, res) => {
  if (req.user?.userId) {
    return res.json({ success: true, message: "Authorized" });
  } else {
    return res.json({ success: false, message: "Not authorized" });
  }
};
