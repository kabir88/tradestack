// Inlined from @tradestack/types — kept in sync with packages/types/src/
import type { BusinessSettings } from '../lib/locale';

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: string;
  code?: string;
}

export interface ApiPaginatedSuccess<T> {
  success: true;
  data: T[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
export type ApiPaginatedResponse<T> = ApiPaginatedSuccess<T> | ApiError;

export type PairStatus = 'AVAILABLE' | 'RESERVED' | 'CONSIGNED' | 'SOLD' | 'RETURNED';

export type PhotoAngle =
  | 'BOX_LABEL'
  | 'TONGUE_TAG'
  | 'OUTSOLE'
  | 'MIDSOLE_PROFILE'
  | 'TOE_BOX'
  | 'HEEL'
  | 'LACE_TAG'
  | 'UV_INSOLE'
  | 'OVERVIEW_LEFT'
  | 'OVERVIEW_RIGHT'
  | 'DETAIL';

export type SourceType =
  | 'IMPORTER'
  | 'OVERSEAS_CONTACT'
  | 'LOCAL_RESELLER'
  | 'AUCTION_LOT'
  | 'DIRECT_BRAND'
  | 'OTHER';

export type ColorwayCategory =
  | 'GENERAL_RELEASE'
  | 'LIMITED_RELEASE'
  | 'COLLABORATION'
  | 'RETRO';

export type Plan = 'FREE' | 'GROWTH' | 'PRO' | 'ENTERPRISE';

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  plan: Plan;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TenantContext {
  id: string;
  slug: string;
  name: string;
  plan: Plan;
  settings: BusinessSettings;
}

export type UserRole = 'PLATFORM_ADMIN' | 'WHOLESALER' | 'STAFF';

export interface User {
  id: string;
  tenantId: string;
  email: string;
  name: string;
  role: UserRole;
  permissions: string[];
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JwtClaims {
  sub: string;
  role: UserRole;
  tenant_id: string;
  tenant_slug: string;
  permissions: string[];
  exp: number;
}

export interface SchemaAttribute {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select';
  options?: string[];
  required: boolean;
}

export interface SchemaConditionGrade {
  value: string;
  label: string;
  desc: string;
  score: number;
}

export interface SchemaPhotoAngle {
  key: string;
  label: string;
  required: boolean;
}

export interface ProductSchema {
  item_name: string;
  item_name_plural: string;
  variant_name: string;
  variant_name_plural: string;
  has_authentication: boolean;
  attributes: SchemaAttribute[];
  condition_grades: SchemaConditionGrade[];
  photo_angles: SchemaPhotoAngle[];
}

export type BuyerTier = 'STANDARD' | 'VIP' | 'WHOLESALE';

export interface Buyer {
  id: string;
  tenantId: string;
  name: string;
  whatsappNumber: string;
  email: string | null;
  instagramHandle: string | null;
  businessName: string | null;
  city: string | null;
  tier: BuyerTier;
  creditLimit: number;
  currentBalance: number;
  totalPurchases: number;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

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
