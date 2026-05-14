import { supabase } from './supabase';

const BRAND_CODES: Record<string, string> = {
  nike: 'NK', jordan: 'JD', adidas: 'AD',
  'new-balance': 'NB', asics: 'AS', puma: 'PM',
};

function brandCode(slug: string): string {
  return BRAND_CODES[slug] ?? slug.slice(0, 2).toUpperCase();
}
function modelCode(name: string): string {
  const digits = name.match(/\d+/g);
  if (digits) return digits[0]!;
  return name.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
}
function colorwayCode(name: string): string {
  return name.split(/[\s/]/)[0]!.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8);
}
function sizeCode(sizeUs: number): string {
  return String(Math.round(sizeUs * 10));
}

export async function generateInternalRef(tenantId: string, colorwayId: string, sizeUs: number): Promise<string> {
  const { data: colorway, error } = await supabase
    .from('colorway')
    .select('name, model(name, brand(slug))')
    .eq('id', colorwayId)
    .single();

  if (error || !colorway) throw new Error('Colorway not found');

  const cw = colorway as unknown as { name: string; model: { name: string; brand: { slug: string } } };
  const prefix = [
    `${brandCode(cw.model.brand.slug)}${modelCode(cw.model.name)}`,
    colorwayCode(cw.name),
    sizeCode(sizeUs),
  ].join('-');

  const { count } = await supabase
    .from('pair')
    .select('id', { count: 'exact', head: true })
    .eq('tenantId', tenantId)
    .eq('colorwayId', colorwayId)
    .eq('sizeUs', sizeUs);

  const seq = String((count ?? 0) + 1).padStart(3, '0');
  return `${prefix}-${seq}`;
}
