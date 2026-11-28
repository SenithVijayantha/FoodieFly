import mongoose from "mongoose";

export interface OrderItem {
  name: string;
  price: number | string;
  quantity: number | string;
}

export interface Order {
  userId: string;
  items: OrderItem[];
  amount: number;
  address: Record<string, string>;
  status: string;
  date: Date;
  payment: boolean;
}

export type CheckoutInput = Pick<Order, "items" | "amount" | "address">;

const orderSchema = new mongoose.Schema<Order>({
  userId: { type: String, required: true },
  // Keep the existing array of Mixed so saved items retain all product fields.
  items: { type: [], required: true },
  amount: { type: Number, required: true },
  address: { type: Object, required: true },
  status: { type: String, default: "processing" },
  date: { type: Date, default: Date.now() },
  payment: { type: Boolean, default: false },
});

const orderModel =
  mongoose.models.order
    ? mongoose.model<Order>("order")
    : mongoose.model("order", orderSchema);

export default orderModel;
