// Sale totals: line and order discounts, and tax added to or included in prices.
//
// The dashboard uses this to preview a sale and the API uses the same rules to save it,
// so what the cashier sees is what gets recorded. apps/api/src/lib/pricing.ts carries a
// copy (the API can't import this package at runtime); a test keeps them identical.

export type PricingTaxMode = 'EXCLUSIVE' | 'INCLUSIVE';

export interface PricingLineInput {
  unitPrice: number;
  quantity: number;
  /** Discount on this line, as an amount (not a percentage). */
  discount?: number;
  /** Percent, 0–100. */
  taxRate: number;
}

export interface PricingLine {
  /** unitPrice × quantity */
  gross: number;
  /** Line discount plus this line's share of the order discount. */
  discount: number;
  tax: number;
  /** What the customer pays for this line. */
  total: number;
}

export interface PricingResult {
  lines: PricingLine[];
  /** Sum of gross. */
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
}

/** Round to cents, avoiding binary floating-point surprises like 1.005 → 1.00. */
export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Work out a sale's totals.
 *
 * - Line discounts come off their own line; an order discount is shared across lines in
 *   proportion to what is left of each, with any rounding remainder on the last line.
 * - EXCLUSIVE: tax is added on top of the discounted price.
 * - INCLUSIVE: prices already contain tax; the tax part is shown, the total doesn't change.
 *
 * Throws on negative or fractional quantities, negative prices, or discounts bigger than
 * what they apply to.
 */
export function computeSale(input: {
  lines: PricingLineInput[];
  orderDiscount?: number;
  taxMode: PricingTaxMode;
}): PricingResult {
  const orderDiscount = roundMoney(input.orderDiscount ?? 0);
  if (orderDiscount < 0) throw new Error('Discount cannot be negative');

  const base = input.lines.map((l, i) => {
    if (!Number.isInteger(l.quantity) || l.quantity <= 0) throw new Error(`Line ${i + 1}: quantity must be a whole number above zero`);
    if (!(l.unitPrice >= 0)) throw new Error(`Line ${i + 1}: price cannot be negative`);
    if (!(l.taxRate >= 0 && l.taxRate <= 100)) throw new Error(`Line ${i + 1}: tax rate must be between 0 and 100`);
    const gross = roundMoney(l.unitPrice * l.quantity);
    const lineDiscount = roundMoney(l.discount ?? 0);
    if (lineDiscount < 0) throw new Error(`Line ${i + 1}: discount cannot be negative`);
    if (lineDiscount > gross) throw new Error(`Line ${i + 1}: discount is more than the line`);
    return { gross, lineDiscount, afterLine: roundMoney(gross - lineDiscount), taxRate: l.taxRate };
  });

  const pool = roundMoney(base.reduce((s, b) => s + b.afterLine, 0));
  if (orderDiscount > pool) throw new Error('Discount is more than the sale');

  // Share the order discount in proportion to each line, remainder on the last line that can take it.
  const shares = base.map((b) => (pool > 0 ? roundMoney((orderDiscount * b.afterLine) / pool) : 0));
  let remainder = roundMoney(orderDiscount - shares.reduce((s, x) => s + x, 0));
  for (let i = shares.length - 1; i >= 0 && remainder !== 0; i--) {
    const room = roundMoney(base[i]!.afterLine - shares[i]!);
    const take = remainder > 0 ? Math.min(remainder, room) : Math.max(remainder, -shares[i]!);
    shares[i] = roundMoney(shares[i]! + take);
    remainder = roundMoney(remainder - take);
  }

  const lines: PricingLine[] = base.map((b, i) => {
    const net = roundMoney(b.afterLine - shares[i]!);
    const rate = b.taxRate / 100;
    const tax = input.taxMode === 'EXCLUSIVE' ? roundMoney(net * rate) : roundMoney(net - net / (1 + rate));
    const total = input.taxMode === 'EXCLUSIVE' ? roundMoney(net + tax) : net;
    return { gross: b.gross, discount: roundMoney(b.lineDiscount + shares[i]!), tax, total };
  });

  return {
    lines,
    subtotal: roundMoney(lines.reduce((s, l) => s + l.gross, 0)),
    discountTotal: roundMoney(lines.reduce((s, l) => s + l.discount, 0)),
    taxTotal: roundMoney(lines.reduce((s, l) => s + l.tax, 0)),
    total: roundMoney(lines.reduce((s, l) => s + l.total, 0)),
  };
}
