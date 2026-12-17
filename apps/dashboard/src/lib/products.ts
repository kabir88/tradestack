// Types and small helpers for the Products area (Phase 1).

export type TrackingMode = 'QUANTITY' | 'SERIALIZED';

export interface ProductSummary {
  id: string;
  name: string;
  brand: string | null;
  category: string | null;
  trackingMode: TrackingMode;
  unit: string;
  isActive: boolean;
  images: string[];
  variantCount: number;
  onHand: number;
  available: number;
  stockValue: number | string;
  minPrice: number | string | null;
  maxPrice: number | string | null;
  lowStock: boolean;
  createdAt: string;
}

export interface ProductList {
  products: ProductSummary[];
  pagination: { page: number; perPage: number; total: number; totalPages: number };
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  brand: string | null;
  trackingMode: TrackingMode;
  unit: string;
  taxRate: number | string | null;
  attributes: Record<string, unknown>;
  images: string[];
  isActive: boolean;
  createdAt: string;
}

export interface Variant {
  id: string;
  productId: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  attributes: Record<string, unknown>;
  costPrice: number | string;
  sellingPrice: number | string;
  reorderLevel: number;
  isActive: boolean;
}

export interface StockRow {
  variantId: string;
  locationId: string;
  onHand: number;
  available: number;
}

export interface Unit {
  id: string;
  internalRef: string;
  status: 'AVAILABLE' | 'RESERVED' | 'CONSIGNED' | 'SOLD' | 'RETURNED';
  conditionGrade: string;
  costPrice: number | string;
  askingPrice: number | string;
  acquiredAt: string;
  variantId: string;
  locationId: string | null;
}

export interface ProductDetail {
  product: Product;
  summary: { onHand: number; available: number; stockValue: number | string; minPrice: number | string | null; maxPrice: number | string | null; lowStock: boolean } | null;
  variants: Variant[];
  stock: StockRow[];
  units: Unit[];
}

export interface Location {
  id: string;
  name: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface Movement {
  id: string;
  variantId: string;
  locationId: string;
  quantity: number;
  type: string;
  unitCost: number | string | null;
  note: string | null;
  createdAt: string;
  user: { name: string } | null;
}

export const MOVEMENT_LABELS: Record<string, string> = {
  OPENING: 'Opening stock',
  PURCHASE: 'Received',
  SALE: 'Sold',
  RETURN: 'Returned',
  ADJUSTMENT: 'Adjustment',
  DAMAGE: 'Damaged / lost',
  TRANSFER_IN: 'Transfer in',
  TRANSFER_OUT: 'Transfer out',
};

export const UNITS = ['piece', 'pair', 'box', 'pack', 'carton', 'dozen', 'kg', 'g', 'litre', 'ml', 'metre'];

/** Total stock of one variant across locations. */
export function variantStock(stock: StockRow[], variantId: string): { onHand: number; available: number } {
  return stock
    .filter((s) => s.variantId === variantId)
    .reduce((acc, s) => ({ onHand: acc.onHand + s.onHand, available: acc.available + s.available }), { onHand: 0, available: 0 });
}

export function num(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Every combination of option values, e.g. Size [S, M] × Colour [Black, White] →
 * "S / Black", "S / White", "M / Black", "M / White".
 */
export function combineOptions(options: Array<{ name: string; values: string[] }>): Array<{ name: string; attributes: Record<string, string> }> {
  const used = options
    .map((o) => ({ name: o.name.trim(), values: Array.from(new Set(o.values.map((v) => v.trim()).filter(Boolean))) }))
    .filter((o) => o.name && o.values.length);
  if (!used.length) return [];
  let combos: Array<Record<string, string>> = [{}];
  for (const o of used) {
    combos = combos.flatMap((c) => o.values.map((v) => ({ ...c, [o.name]: v })));
  }
  return combos.map((attributes) => ({ name: Object.values(attributes).join(' / '), attributes }));
}
