// Prices, dates and phone numbers in the store's own currency and country.
import {
  formatMoney,
  formatPhone,
  getCountry,
  normalisePhone,
  resolveSettings,
  type BusinessSettings,
} from '@tradestack/types';

export type StoreSettings = Pick<BusinessSettings, 'country' | 'currency' | 'locale' | 'timezone'>;

/** Format a price in the store's currency. Falls back to the platform default for older API responses. */
export function formatPrice(amount: number | string | null | undefined, settings?: Partial<StoreSettings> | null): string {
  return formatMoney(amount, resolveSettings(settings));
}

/** The store's dialling code, e.g. "234". */
export function storeCallingCode(settings?: Partial<StoreSettings> | null): string {
  return getCountry(resolveSettings(settings).country)?.callingCode ?? '';
}

/** How a number the shopper typed will be read, e.g. "+234 8012345678". */
export function previewPhone(raw: string, settings?: Partial<StoreSettings> | null): string {
  const country = resolveSettings(settings).country;
  return formatPhone(normalisePhone(raw, country), country);
}
