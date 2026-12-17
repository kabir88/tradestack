import type { PairStatus, PhotoAngle, SourceType, OrderStatus } from '@tradestack/types';

export type { OrderStatus };

export type { PairStatus, PhotoAngle, SourceType };

export interface PairPhoto {
  id: string;
  url: string;
  angle: PhotoAngle;
  isAuthPhoto: boolean;
  sortOrder: number;
}

export interface PairColorway {
  id: string;
  name: string;
  officialSku: string;
  model: { name: string; brand: { name: string; slug: string } };
}

export interface PairRow {
  id: string;
  internalRef: string;
  sizeUs: number;
  sizeUk: number | null;
  sizeEu: number | null;
  conditionGrade: string;
  conditionScore: number;
  conditionNotes: string | null;
  boxIncluded: boolean;
  extraLaces: boolean;
  costPrice: number;
  askingPrice: number;
  status: PairStatus;
  isAuthenticated: boolean;
  daysHeld: number;
  acquiredAt: string;
  createdAt: string;
  updatedAt: string;
  colorway: PairColorway;
  source: { id: string; name: string } | null;
  photos: PairPhoto[];
  _computed: { latestMarketPrice: number | null; unrealisedProfit: number | null; marginPercent: number | null };
}

export interface Pagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
}

export interface Model {
  id: string;
  name: string;
  brandId: string;
}

export interface Colorway {
  id: string;
  name: string;
  officialSku: string;
  releaseYear: string;
  category: string;
}

export interface Source {
  id: string;
  name: string;
  type: SourceType;
  contactInfo: string | null;
}

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'REFUNDED';

export interface OrderRow {
  id: string;
  orderNumber: number | null;
  status: OrderStatus;
  channel: 'WHATSAPP' | 'PORTAL' | 'INSTAGRAM' | 'PHYSICAL';
  paymentStatus: PaymentStatus;
  customerName: string | null;
  totalAmount: number;
  amountPaid: number;
  paymentUrl: string | null;
  notes: string | null;
  deliveryAddress: string | null;
  placedAt: string;
  confirmedAt: string | null;
  paidAt: string | null;
  updatedAt: string;
  /** Empty for a walk-in sale. */
  buyer: { id: string; name: string; whatsappNumber: string } | null;
  itemCount: number;
}

export interface BuyerRow {
  id: string;
  name: string;
  whatsappNumber: string;
  email: string | null;
  instagramHandle: string | null;
  businessName: string | null;
  city: string | null;
  tier: string;
  creditLimit: number;
  currentBalance: number;
  totalPurchases: number;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
}
