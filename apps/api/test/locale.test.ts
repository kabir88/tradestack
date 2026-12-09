import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_BUSINESS_SETTINGS,
  formatMoney,
  formatMoneyCompact,
  normalisePhone,
  resolveSettings,
  settingsForCountry,
} from '../src/lib/locale';

describe('locale helpers', () => {
  it('keeps the API copy in sync with packages/types', () => {
    const body = (path: string) => readFileSync(path, 'utf8').split('\n').slice(6).join('\n');
    const shared = body(join(__dirname, '../../../packages/types/src/locale.ts'));
    const api = body(join(__dirname, '../src/lib/locale.ts'));
    expect(api).toBe(shared);
  });

  it('formats money in the business currency', () => {
    expect(formatMoney(55000, DEFAULT_BUSINESS_SETTINGS)).toBe('₦55,000');
    expect(formatMoney(1234.5, settingsForCountry('US'))).toBe('$1,234.50');
    expect(formatMoneyCompact(45000, settingsForCountry('US'))).toBe('$45K');
  });

  it('normalises local and international phone numbers', () => {
    expect(normalisePhone('08012345678', 'NG')).toBe('2348012345678');
    expect(normalisePhone('2348012345678', 'NG')).toBe('2348012345678');
    expect(normalisePhone('5 515 1185', 'MU')).toBe('23055151185');
    expect(normalisePhone('+44 7700 900123', 'NG')).toBe('447700900123');
    expect(normalisePhone('(415) 555-0100', 'US')).toBe('14155550100');
    expect(normalisePhone('', 'NG')).toBe('');
  });

  it('fills missing settings from the defaults', () => {
    expect(resolveSettings({ country: undefined, currency: 'usd' })).toEqual({
      ...DEFAULT_BUSINESS_SETTINGS,
      currency: 'USD',
    });
    expect(resolveSettings({ defaultTaxRate: 150 }).defaultTaxRate).toBe(0);
  });
});
