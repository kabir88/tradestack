// Shared types and labels for selling (Phase 2a).

import type { PaymentStatus } from './types';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'MOBILE_MONEY' | 'PAYSTACK' | 'STRIPE' | 'FLUTTERWAVE' | 'OTHER';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  CARD: 'Card',
  MOBILE_MONEY: 'Mobile money',
  PAYSTACK: 'Paystack',
  STRIPE: 'Stripe',
  FLUTTERWAVE: 'Flutterwave',
  OTHER: 'Other',
};

/** Methods a person records by hand. Online providers are recorded automatically. */
export const MANUAL_PAYMENT_METHODS: PaymentMethod[] = ['CASH', 'BANK_TRANSFER', 'CARD', 'MOBILE_MONEY', 'OTHER'];

export const PAYMENT_STATUS_STYLE: Record<PaymentStatus, { label: string; className: string }> = {
  UNPAID: { label: 'Unpaid', className: 'bg-red-50 text-red-700' },
  PARTIAL: { label: 'Part paid', className: 'bg-amber-50 text-amber-700' },
  PAID: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700' },
  REFUNDED: { label: 'Refunded', className: 'bg-gray-100 text-gray-600' },
};

export const CHANNEL_LABELS: Record<string, string> = {
  PHYSICAL: 'In store',
  PORTAL: 'Online store',
  WHATSAPP: 'WhatsApp',
  INSTAGRAM: 'Instagram',
};

export function orderLabel(order: { orderNumber?: number | null; id: string }): string {
  return order.orderNumber ? `#${order.orderNumber}` : order.id.slice(0, 8).toUpperCase();
}

export function customerLabel(order: { buyer?: { name: string } | null; customerName?: string | null }): string {
  return order.buyer?.name ?? order.customerName ?? 'Walk-in customer';
}

export interface SellableItem {
  kind: 'VARIANT' | 'UNIT';
  variantId: string | null;
  pairId: string | null;
  productId: string | null;
  productName: string;
  variantName: string;
  sku: string | null;
  unitRef: string | null;
  unitPrice: number | string;
  available: number;
  unit: string;
  taxRate: number | string | null;
}

export function itemTitle(item: Pick<SellableItem, 'productName' | 'variantName'>): string {
  return item.variantName && item.variantName !== 'Standard' ? `${item.productName} — ${item.variantName}` : item.productName;
}

export interface SalePayment {
  id: string;
  amount: number | string;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
  paidAt: string;
}

export interface SaleLine {
  id: string;
  pairId: string | null;
  variantId: string | null;
  quantity: number;
  unitPrice: number | string | null;
  price: number | string;
  discount: number | string;
  taxAmount: number | string;
  lineTotal: number | string | null;
  description: string | null;
  pair: { internalRef: string } | null;
}

export interface SaleDetail {
  id: string;
  orderNumber: number | null;
  status: string;
  channel: string;
  paymentStatus: PaymentStatus;
  currency: string | null;
  subtotal: number | string | null;
  discountTotal: number | string;
  taxTotal: number | string;
  totalAmount: number | string;
  amountPaid: number | string;
  balanceDue: number;
  notes: string | null;
  customerName: string | null;
  placedAt: string;
  paidAt: string | null;
  buyer: { id: string; name: string; whatsappNumber: string; email: string | null } | null;
  location: { id: string; name: string } | null;
  soldBy: { id: string; name: string } | null;
  order_item: SaleLine[];
  payment: SalePayment[];
}
