import Stripe from "stripe";
import { AppError } from "../../common/app-error.js";
import { requiredEnv } from "../../config/env.js";
import type { OrderItem } from "./order.types.js";

function cents(price: OrderItem["price"]) {
  // Shift the decimal exponent before conversion so e.g. 0.29 becomes exactly 29.
  const [amount, exponent = "0"] = Number(price).toString().split("e");
  const value = Number(`${amount}e${Number(exponent) + 2}`);
  if (!Number.isSafeInteger(value) || value < 0) throw new AppError(400, "Invalid order price");
  return value;
}

export async function checkoutUrl(items: OrderItem[], orderId: string) {
  const stripe = new Stripe(requiredEnv("STRIPE_SECRET_KEY"));
  const lineItems = items.map(({ name, price, quantity }) => ({
    price_data: { currency: "usd", product_data: { name }, unit_amount: cents(price) },
    quantity: Number(quantity),
  }));
  lineItems.push({
    price_data: { currency: "usd", product_data: { name: "Delivery Charges" }, unit_amount: 200 },
    quantity: 1,
  });

  const verify = `${process.env.FRONTEND_URL}/verify`;
  const session = await stripe.checkout.sessions.create({
    line_items: lineItems,
    mode: "payment",
    success_url: `${verify}?success=true&orderId=${orderId}`,
    cancel_url: `${verify}?success=false&orderId=${orderId}`,
  });
  return session.url;
}
