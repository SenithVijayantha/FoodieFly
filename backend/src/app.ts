import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import cart from "./modules/cart/cart.routes.js";
import food from "./modules/food/food.routes.js";
import orders from "./modules/orders/order.routes.js";
import users from "./modules/users/user.routes.js";
import { handleErrors } from "./middleware/error.middleware.js";

export const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
  origin: [process.env.FRONTEND_URL, process.env.ADMIN_URL].filter(url => url !== undefined),
  credentials: true,
}));
app.use(cookieParser());

app.get("/api/status", (_req, res) => res.send("Server is listening"));
app.use("/api/food", food);
app.use("/api/user", users);
app.use("/api/cart", cart);
app.use("/api/order", orders);
app.use("/images", express.static("uploads"));
app.use((_req, res) => res.status(404).json({ success: false, message: "Not found" }));
app.use(handleErrors());
