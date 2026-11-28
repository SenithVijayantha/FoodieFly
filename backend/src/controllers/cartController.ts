import type { Handler } from "../types/http.js";
import userModel, { type User } from "../models/userModel.js";

type CartItemBody = { itemId?: string };

// add items to user cart
export const addToCart: Handler<CartItemBody> = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { itemId } = req.body;

    // console.log(itemId);

    if (!userId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing userId" });
    } else if (!itemId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing itemId" });
    }

    const userData = await userModel.findById(userId);
    if (!userData) throw new Error("User not found");
    const cartData = userData.cartData || {};

    // console.log("Adding item:", itemId);

    if (!cartData[itemId]) {
      cartData[itemId] = 1;
    } else {
      cartData[itemId] += 1;
    }

    await userModel.findByIdAndUpdate(userId, { cartData });

    res.status(201).json({ success: true, message: "Added to cart" });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "An error occurred while trying to add to the cart",
    });
  }
};

// remove items from user cart
export const removeFromCart: Handler<CartItemBody> = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { itemId } = req.body;

    if (!userId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing userId" });
    } else if (!itemId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing itemId" });
    }

    const userData = await userModel.findById(userId);
    if (!userData) throw new Error("User not found");
    const cartData = userData.cartData || {};

    if (cartData[itemId] === undefined) {
      return res
        .status(400)
        .json({ success: false, message: "Item not in cart" });
    }

    if (cartData[itemId] > 1) {
      cartData[itemId] -= 1;
    } else {
      delete cartData[itemId];
    }

    await userModel.findByIdAndUpdate(userId, { cartData });

    res.status(200).json({ success: true, message: "Removed from cart" });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "An error occurred while trying to remove form the cart",
    });
  }
};

// fetch user cart data
export const getAllCartItems: Handler<unknown, { success: true; data: User["cartData"] }> = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing userId" });
    }

    const userData = await userModel.findById(userId);
    if (!userData) throw new Error("User not found");
    const cartData = userData.cartData || {};

    return res.status(200).json({ success: true, data: cartData });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "An error occurred while trying to remove form the cart",
    });
  }
};
