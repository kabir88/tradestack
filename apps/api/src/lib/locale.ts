// Business locale helpers: money, dates and phone numbers formatted with each
// business's own country, currency, locale and timezone.
//
// Copy of packages/types/src/locale.ts. The API is compiled on its own and cannot
// import that TypeScript package at runtime, so the helpers live here as well.
// Keep the two in sync.

export type TaxMode = 'EXCLUSIVE' | 'INCLUSIVE';

export interface BusinessSettings {
  country: string;   // ISO 3166-1 alpha-2, e.g. "NG"
  currency: string;  // ISO 4217, e.g. "NGN"
  timezone: string;  // IANA, e.g. "Africa/Lagos"
  locale: string;    // BCP 47, e.g. "en-NG"
  taxMode: TaxMode;
  defaultTaxRate: number; // percent, 0–100
}

export interface CountryInfo {
  code: string;
  name: string;
  callingCode: string;     // digits only, no "+"
  currency: string;
  locale: string;
  timezone: string;
  /** Countries where the leading 0 is part of the national number (e.g. Italian landlines). */
  keepTrunkZero?: boolean;
}

export const COUNTRIES: CountryInfo[] = [
  // Africa
  { code: 'NG', name: 'Nigeria',        callingCode: '234', currency: 'NGN', locale: 'en-NG', timezone: 'Africa/Lagos' },
  { code: 'GH', name: 'Ghana',          callingCode: '233', currency: 'GHS', locale: 'en-GH', timezone: 'Africa/Accra' },
  { code: 'KE', name: 'Kenya',          callingCode: '254', currency: 'KES', locale: 'en-KE', timezone: 'Africa/Nairobi' },
  { code: 'ZA', name: 'South Africa',   callingCode: '27',  currency: 'ZAR', locale: 'en-ZA', timezone: 'Africa/Johannesburg' },
  { code: 'MU', name: 'Mauritius',      callingCode: '230', currency: 'MUR', locale: 'en-MU', timezone: 'Indian/Mauritius' },
  { code: 'EG', name: 'Egypt',          callingCode: '20',  currency: 'EGP', locale: 'en-EG', timezone: 'Africa/Cairo' },
  { code: 'MA', name: 'Morocco',        callingCode: '212', currency: 'MAD', locale: 'fr-MA', timezone: 'Africa/Casablanca' },
  { code: 'TZ', name: 'Tanzania',       callingCode: '255', currency: 'TZS', locale: 'en-TZ', timezone: 'Africa/Dar_es_Salaam' },
  { code: 'UG', name: 'Uganda',         callingCode: '256', currency: 'UGX', locale: 'en-UG', timezone: 'Africa/Kampala' },
  { code: 'RW', name: 'Rwanda',         callingCode: '250', currency: 'RWF', locale: 'en-RW', timezone: 'Africa/Kigali' },
  { code: 'ET', name: 'Ethiopia',       callingCode: '251', currency: 'ETB', locale: 'en-ET', timezone: 'Africa/Addis_Ababa' },
  { code: 'SN', name: 'Senegal',        callingCode: '221', currency: 'XOF', locale: 'fr-SN', timezone: 'Africa/Dakar' },
  { code: 'CI', name: "Côte d'Ivoire",  callingCode: '225', currency: 'XOF', locale: 'fr-CI', timezone: 'Africa/Abidjan', keepTrunkZero: true },
  { code: 'CM', name: 'Cameroon',       callingCode: '237', currency: 'XAF', locale: 'fr-CM', timezone: 'Africa/Douala' },
  { code: 'ZM', name: 'Zambia',         callingCode: '260', currency: 'ZMW', locale: 'en-ZM', timezone: 'Africa/Lusaka' },
  { code: 'BW', name: 'Botswana',       callingCode: '267', currency: 'BWP', locale: 'en-BW', timezone: 'Africa/Gaborone' },
  { code: 'NA', name: 'Namibia',        callingCode: '264', currency: 'NAD', locale: 'en-NA', timezone: 'Africa/Windhoek' },
  // Americas
  { code: 'US', name: 'United States',  callingCode: '1',   currency: 'USD', locale: 'en-US', timezone: 'America/New_York' },
  { code: 'CA', name: 'Canada',         callingCode: '1',   currency: 'CAD', locale: 'en-CA', timezone: 'America/Toronto' },
  { code: 'MX', name: 'Mexico',         callingCode: '52',  currency: 'MXN', locale: 'es-MX', timezone: 'America/Mexico_City' },
  { code: 'BR', name: 'Brazil',         callingCode: '55',  currency: 'BRL', locale: 'pt-BR', timezone: 'America/Sao_Paulo' },
  { code: 'AR', name: 'Argentina',      callingCode: '54',  currency: 'ARS', locale: 'es-AR', timezone: 'America/Argentina/Buenos_Aires' },
  { code: 'CL', name: 'Chile',          callingCode: '56',  currency: 'CLP', locale: 'es-CL', timezone: 'America/Santiago' },
  { code: 'CO', name: 'Colombia',       callingCode: '57',  currency: 'COP', locale: 'es-CO', timezone: 'America/Bogota' },
  { code: 'PE', name: 'Peru',           callingCode: '51',  currency: 'PEN', locale: 'es-PE', timezone: 'America/Lima' },
  // Europe
  { code: 'GB', name: 'United Kingdom', callingCode: '44',  currency: 'GBP', locale: 'en-GB', timezone: 'Europe/London' },
  { code: 'IE', name: 'Ireland',        callingCode: '353', currency: 'EUR', locale: 'en-IE', timezone: 'Europe/Dublin' },
  { code: 'FR', name: 'France',         callingCode: '33',  currency: 'EUR', locale: 'fr-FR', timezone: 'Europe/Paris' },
  { code: 'DE', name: 'Germany',        callingCode: '49',  currency: 'EUR', locale: 'de-DE', timezone: 'Europe/Berlin' },
  { code: 'ES', name: 'Spain',          callingCode: '34',  currency: 'EUR', locale: 'es-ES', timezone: 'Europe/Madrid' },
  { code: 'IT', name: 'Italy',          callingCode: '39',  currency: 'EUR', locale: 'it-IT', timezone: 'Europe/Rome', keepTrunkZero: true },
  { code: 'PT', name: 'Portugal',       callingCode: '351', currency: 'EUR', locale: 'pt-PT', timezone: 'Europe/Lisbon' },
  { code: 'NL', name: 'Netherlands',    callingCode: '31',  currency: 'EUR', locale: 'nl-NL', timezone: 'Europe/Amsterdam' },
  { code: 'BE', name: 'Belgium',        callingCode: '32',  currency: 'EUR', locale: 'nl-BE', timezone: 'Europe/Brussels' },
  { code: 'CH', name: 'Switzerland',    callingCode: '41',  currency: 'CHF', locale: 'de-CH', timezone: 'Europe/Zurich' },
  { code: 'AT', name: 'Austria',        callingCode: '43',  currency: 'EUR', locale: 'de-AT', timezone: 'Europe/Vienna' },
  { code: 'SE', name: 'Sweden',         callingCode: '46',  currency: 'SEK', locale: 'sv-SE', timezone: 'Europe/Stockholm' },
  { code: 'NO', name: 'Norway',         callingCode: '47',  currency: 'NOK', locale: 'nb-NO', timezone: 'Europe/Oslo' },
  { code: 'DK', name: 'Denmark',        callingCode: '45',  currency: 'DKK', locale: 'da-DK', timezone: 'Europe/Copenhagen' },
  { code: 'FI', name: 'Finland',        callingCode: '358', currency: 'EUR', locale: 'fi-FI', timezone: 'Europe/Helsinki' },
  { code: 'PL', name: 'Poland',         callingCode: '48',  currency: 'PLN', locale: 'pl-PL', timezone: 'Europe/Warsaw' },
  { code: 'TR', name: 'Türkiye',        callingCode: '90',  currency: 'TRY', locale: 'tr-TR', timezone: 'Europe/Istanbul' },
  // Middle East and Asia
  { code: 'AE', name: 'United Arab Emirates', callingCode: '971', currency: 'AED', locale: 'en-AE', timezone: 'Asia/Dubai' },
  { code: 'SA', name: 'Saudi Arabia',   callingCode: '966', currency: 'SAR', locale: 'en-SA', timezone: 'Asia/Riyadh' },
  { code: 'QA', name: 'Qatar',          callingCode: '974', currency: 'QAR', locale: 'en-QA', timezone: 'Asia/Qatar' },
  { code: 'IN', name: 'India',          callingCode: '91',  currency: 'INR', locale: 'en-IN', timezone: 'Asia/Kolkata' },
  { code: 'PK', name: 'Pakistan',       callingCode: '92',  currency: 'PKR', locale: 'en-PK', timezone: 'Asia/Karachi' },
  { code: 'BD', name: 'Bangladesh',     callingCode: '880', currency: 'BDT', locale: 'en-BD', timezone: 'Asia/Dhaka' },
  { code: 'LK', name: 'Sri Lanka',      callingCode: '94',  currency: 'LKR', locale: 'en-LK', timezone: 'Asia/Colombo' },
  { code: 'CN', name: 'China',          callingCode: '86',  currency: 'CNY', locale: 'zh-CN', timezone: 'Asia/Shanghai' },
  { code: 'HK', name: 'Hong Kong',      callingCode: '852', currency: 'HKD', locale: 'en-HK', timezone: 'Asia/Hong_Kong' },
  { code: 'JP', name: 'Japan',          callingCode: '81',  currency: 'JPY', locale: 'ja-JP', timezone: 'Asia/Tokyo' },
  { code: 'KR', name: 'South Korea',    callingCode: '82',  currency: 'KRW', locale: 'ko-KR', timezone: 'Asia/Seoul' },
  { code: 'SG', name: 'Singapore',      callingCode: '65',  currency: 'SGD', locale: 'en-SG', timezone: 'Asia/Singapore' },
  { code: 'MY', name: 'Malaysia',       callingCode: '60',  currency: 'MYR', locale: 'en-MY', timezone: 'Asia/Kuala_Lumpur' },
  { code: 'ID', name: 'Indonesia',      callingCode: '62',  currency: 'IDR', locale: 'id-ID', timezone: 'Asia/Jakarta' },
  { code: 'PH', name: 'Philippines',    callingCode: '63',  currency: 'PHP', locale: 'en-PH', timezone: 'Asia/Manila' },
  { code: 'TH', name: 'Thailand',       callingCode: '66',  currency: 'THB', locale: 'th-TH', timezone: 'Asia/Bangkok' },
  { code: 'VN', name: 'Vietnam',        callingCode: '84',  currency: 'VND', locale: 'vi-VN', timezone: 'Asia/Ho_Chi_Minh' },
  // Oceania
  { code: 'AU', name: 'Australia',      callingCode: '61',  currency: 'AUD', locale: 'en-AU', timezone: 'Australia/Sydney' },
  { code: 'NZ', name: 'New Zealand',    callingCode: '64',  currency: 'NZD', locale: 'en-NZ', timezone: 'Pacific/Auckland' },
];

/** Every currency a country above uses, plus a few common trading currencies. */
export const CURRENCIES: string[] = Array.from(
  new Set([...COUNTRIES.map((c) => c.currency), 'USD', 'EUR', 'GBP', 'CNY', 'AED']),
).sort();

/** What the app assumed before per-business settings existed. Used as the fallback. */
export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  country: 'NG',
  currency: 'NGN',
  timezone: 'Africa/Lagos',
  locale: 'en-NG',
  taxMode: 'EXCLUSIVE',
  defaultTaxRate: 0,
};

export function getCountry(code: string | null | undefined): CountryInfo | undefined {
  if (!code) return undefined;
  const upper = code.toUpperCase();
  return COUNTRIES.find((c) => c.code === upper);
}

/** Starting settings for a new business in the given country. */
export function settingsForCountry(code: string): BusinessSettings {
  const c = getCountry(code);
  if (!c) return { ...DEFAULT_BUSINESS_SETTINGS };
  return { country: c.code, currency: c.currency, timezone: c.timezone, locale: c.locale, taxMode: 'EXCLUSIVE', defaultTaxRate: 0 };
}

/** Fill any missing fields from the defaults (older sessions and API responses may lack some). */
export function resolveSettings(partial?: Partial<BusinessSettings> | null): BusinessSettings {
  const d = DEFAULT_BUSINESS_SETTINGS;
  const p = partial ?? {};
  const pick = (v: string | undefined | null, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
  const rate = Number(p.defaultTaxRate);
  return {
    country: pick(p.country, d.country).toUpperCase(),
    currency: pick(p.currency, d.currency).toUpperCase(),
    timezone: pick(p.timezone, d.timezone),
    locale: pick(p.locale, d.locale),
    taxMode: p.taxMode === 'INCLUSIVE' ? 'INCLUSIVE' : 'EXCLUSIVE',
    defaultTaxRate: Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : d.defaultTaxRate,
  };
}

type MoneySettings = Pick<BusinessSettings, 'currency' | 'locale'>;

function safeLocale(locale: string): string {
  try {
    return Intl.NumberFormat.supportedLocalesOf([locale]).length ? locale : 'en';
  } catch {
    return 'en';
  }
}

/**
 * Format an amount in the business's currency. Whole amounts show no decimals;
 * other amounts use the currency's usual number of decimals.
 */
export function formatMoney(amount: number | string | null | undefined, settings: MoneySettings): string {
  const n = Number(amount ?? 0);
  const value = Number.isFinite(n) ? n : 0;
  const locale = safeLocale(settings.locale);
  try {
    const whole = Number.isInteger(value);
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: settings.currency,
      ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
    }).format(value);
  } catch {
    return `${settings.currency} ${value.toLocaleString(locale)}`;
  }
}

/** Short form for tight spaces, e.g. ₦1.2M, $45K. */
export function formatMoneyCompact(amount: number | string | null | undefined, settings: MoneySettings): string {
  const n = Number(amount ?? 0);
  const value = Number.isFinite(n) ? n : 0;
  const locale = safeLocale(settings.locale);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: settings.currency,
      notation: 'compact',
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return formatMoney(value, settings);
  }
}

/** The currency's symbol in the business's locale, e.g. "₦", "$", "Rs". */
export function currencySymbol(settings: MoneySettings): string {
  try {
    const parts = new Intl.NumberFormat(safeLocale(settings.locale), {
      style: 'currency',
      currency: settings.currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? settings.currency;
  } catch {
    return settings.currency;
  }
}

/** Format a date (or date-time) in the business's timezone and locale. */
export function formatDate(
  value: string | number | Date | null | undefined,
  settings: Pick<BusinessSettings, 'locale' | 'timezone'>,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  if (value === null || value === undefined || value === '') return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(safeLocale(settings.locale), { timeZone: settings.timezone, ...options }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

/**
 * Normalise a phone number to international digits without "+" (e.g. "2348012345678"),
 * the format phone numbers are stored in. Numbers written with "+" or "00" are kept
 * as written; local numbers get the business country's calling code.
 */
export function normalisePhone(raw: string | null | undefined, countryCode: string): string {
  const input = String(raw ?? '').trim();
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (input.startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);

  const country = getCountry(countryCode) ?? getCountry(DEFAULT_BUSINESS_SETTINGS.country)!;
  const cc = country.callingCode;
  if (digits.startsWith('0') && !country.keepTrunkZero) return cc + digits.slice(1);
  if (digits.startsWith(cc) && digits.length >= cc.length + 8) return digits;
  return cc + digits;
}

/** Show a stored phone number in international form, e.g. "+234 8012345678". */
export function formatPhone(stored: string | null | undefined, countryCode?: string): string {
  const digits = String(stored ?? '').replace(/\D/g, '');
  if (!digits) return '';
  const cc = getCountry(countryCode ?? '')?.callingCode;
  if (cc && digits.startsWith(cc)) return `+${cc} ${digits.slice(cc.length)}`;
  return `+${digits}`;
}

export function isValidCurrency(code: string): boolean {
  if (!/^[A-Z]{3}$/.test(code)) return false;
  try {
    new Intl.NumberFormat('en', { style: 'currency', currency: code });
    return true;
  } catch {
    return false;
  }
}

export function isValidTimeZone(tz: string): boolean {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isValidLocale(tag: string): boolean {
  if (!tag) return false;
  try {
    return Intl.getCanonicalLocales(tag).length === 1;
  } catch {
    return false;
  }
}

/**
 * Best guess at the visitor's country from their browser time zone, then language.
 * Falls back to the default country. Only meaningful in a browser.
 */
export function guessCountry(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const byZone = COUNTRIES.find((c) => c.timezone === tz);
    if (byZone) return byZone.code;
  } catch {
    // ignore
  }
  try {
    const lang = typeof navigator !== 'undefined' ? navigator.language : '';
    const region = lang.split('-')[1]?.toUpperCase();
    if (region && getCountry(region)) return region;
  } catch {
    // ignore
  }
  return DEFAULT_BUSINESS_SETTINGS.country;
}
