import type { Handler } from "../types/http.js";
import { requiredEnv } from "../config/env.js";
import orderModel, { type Order } from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import Stripe from "stripe";

const stripe = new Stripe(requiredEnv("STRIPE_SECRET_KEY"));

// place an order
export const placeOrder: Handler<
  Pick<Order, "items" | "amount" | "address">,
  { success: true; session_url: string | null }
> = async (req, res) => {
  const frontend_url = process.env.FRONTEND_URL;

  try {
    const newOrder = new orderModel({
      userId: req.user?.userId,
      items: req.body.items,
      amount: req.body.amount,
      address: req.body.address,
    });

    await newOrder.save();
    await userModel.findByIdAndUpdate(req.user?.userId, { cartData: {} });

    const line_items = req.body.items.map<Stripe.Checkout.SessionCreateParams.LineItem>(
      (item) => ({
        price_data: {
          currency: "usd",
          product_data: {
            name: item.name,
          },
          unit_amount: item.price * 100,
        },
        quantity: item.quantity,
      }),
    );

    line_items.push({
      price_data: {
        currency: "usd",
        product_data: {
          name: "Delivery Charges",
        },
        unit_amount: 2 * 100,
      },
      quantity: 1,
    });

    const session = await stripe.checkout.sessions.create({
      line_items,
      mode: "payment",
      success_url: `${frontend_url}/verify?success=true&orderId=${newOrder._id}`,
      cancel_url: `${frontend_url}/verify?success=false&orderId=${newOrder._id}`,
    });

    return res.status(200).json({ success: true, session_url: session.url });
  } catch (error) {
    console.error("Error placing order:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to place order" });
  }
};

// verify success of order
export const verifyOrder: Handler<{ orderId: string; success: string }> = async (req, res) => {
  const { orderId, success } = req.body;
  try {
    if (success == "true") {
      await orderModel.findByIdAndUpdate(orderId, { payment: true });
      res.json({ success: true, message: "Paid" });
    } else {
      await orderModel.findByIdAndDelete(orderId);
      res.json({ success: false, message: "Not paid" });
    }
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: "Error in verifyOrder controller" });
  }
};

// display orders on user's frontend
type OrderListHandler = Handler<unknown, { success: true; data: Order[] }>;

export const userOrders: OrderListHandler = async (req, res) => {
  try {
    const orders = await orderModel.find({ userId: req.user?.userId });
    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "An error occurred while trying to display orders",
    });
  }
};

// List all orders for admin panel
export const listAllOrders: OrderListHandler = async (req, res) => {
  try {
    const orders = await orderModel.find({});
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: "Error while fetching order list" });
  }
};

// Update order status
export const updateOrderStatus: Handler<{ orderId: string; status: string }> = async (req, res) => {
  try {
    await orderModel.findByIdAndUpdate(req.body.orderId, {
      status: req.body.status,
    });
    return res.status(200).json({ success: true, message: "Status updated" });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ success: false, message: "Error in updating order status" });
  }
};
