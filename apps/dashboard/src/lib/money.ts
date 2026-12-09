// Money and date formatting in the signed-in business's own currency, locale and timezone.
// Dashboard pages render only in the browser (behind AuthGuard), so reading the stored
// session here is safe and needs no React state.

import {
  currencySymbol as symbolFor,
  formatDate as formatDateFor,
  formatMoney,
  formatMoneyCompact,
  formatPhone,
  resolveSettings,
  type BusinessSettings,
} from '@tradestack/types';
import { getUser } from './auth';

export function getBusinessSettings(): BusinessSettings {
  return resolveSettings(getUser()?.settings);
}

/** e.g. ₦55,000 / $1,234.50 / Rs 55,000 */
export function money(amount: number | string | null | undefined): string {
  return formatMoney(amount, getBusinessSettings());
}

/** e.g. ₦1.3M / $45K */
export function moneyCompact(amount: number | string | null | undefined): string {
  return formatMoneyCompact(amount, getBusinessSettings());
}

/** e.g. ₦ / $ / Rs — for input prefixes */
export function currencySymbol(): string {
  return symbolFor(getBusinessSettings());
}

/** e.g. NGN / USD / MUR */
export function currencyCode(): string {
  return getBusinessSettings().currency;
}

export function businessDate(
  value: string | number | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions,
): string {
  return formatDateFor(value, getBusinessSettings(), options);
}

/** A stored phone number shown in international form, e.g. "+234 8012345678". */
export function phone(stored: string | null | undefined): string {
  return formatPhone(stored, getBusinessSettings().country);
}
