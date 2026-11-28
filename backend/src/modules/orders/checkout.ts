import Stripe from "stripe";
import { requiredEnv } from "../../config/env.js";
import type { OrderItem } from "./order.model.js";

export async function checkoutUrl(items: OrderItem[], orderId: string) {
  const stripe = new Stripe(requiredEnv("STRIPE_SECRET_KEY"));
  const lineItems = items.map(({ name, price, quantity }) => ({
    price_data: { currency: "usd", product_data: { name }, unit_amount: Number(price) * 100 },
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
