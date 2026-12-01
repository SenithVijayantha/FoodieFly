export interface OrderItem extends Record<string, unknown> {
  name: string;
  price: number | string;
  quantity: number | string;
}

export interface CheckoutInput {
  items: OrderItem[];
  amount: number;
  address: Record<string, string>;
}
