export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PAID'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type OrderChannel = 'WHATSAPP' | 'PORTAL' | 'INSTAGRAM' | 'PHYSICAL';

export interface OrderItem {
  id: string;
  orderId: string;
  pairId: string;
  price: number;
}

export interface Order {
  id: string;
  tenantId: string;
  buyerId: string;
  status: OrderStatus;
  channel: OrderChannel;
  totalAmount: number;
  amountPaid: number;
  paymentRef: string | null;
  notes: string | null;
  deliveryAddress: string | null;
  placedAt: string;
  confirmedAt: string | null;
  paidAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  updatedAt: string;
  items: OrderItem[];
}
