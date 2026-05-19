import { supabase } from './supabase';

function variantPrefix(variantName: string): string {
  const clean = variantName.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.slice(0, 3).padEnd(3, 'X');
}

function sizeCode(sizeUs: number): string {
  return String(Math.round(sizeUs * 10));
}

export async function generateInternalRef(tenantId: string, colorwayId: string, sizeUs: number): Promise<string> {
  const { data: colorway, error } = await supabase
    .from('colorway')
    .select('name')
    .eq('id', colorwayId)
    .single();

  if (error || !colorway) throw new Error('Colorway not found');

  const cw = colorway as { name: string };
  const prefix = `${variantPrefix(cw.name)}-${sizeCode(sizeUs)}`;

  const { count } = await supabase
    .from('pair')
    .select('id', { count: 'exact', head: true })
    .eq('tenantId', tenantId)
    .eq('colorwayId', colorwayId)
    .eq('sizeUs', sizeUs);

  const seq = String((count ?? 0) + 1).padStart(3, '0');
  return `${prefix}-${seq}`;
}
