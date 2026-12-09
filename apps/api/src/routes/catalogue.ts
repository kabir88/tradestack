import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import { resolveSettings } from '../lib/locale';

/** The locale fields a shopper's browser needs to show prices and dates. */
function publicSettings(t: { country?: string; currency?: string; locale?: string; timezone?: string }) {
  const s = resolveSettings(t);
  return { country: s.country, currency: s.currency, locale: s.locale, timezone: s.timezone };
}

const router: IRouter = Router();

const PAIR_PUBLIC_SELECT = `
  id, internalRef, sizeUs, conditionGrade, conditionScore, askingPrice, isAuthenticated,
  colorway(id, name, officialSku, model(name, brand(name))),
  photo(id, url, angle, isAuthPhoto, sortOrder)
`;

router.get('/:tenantSlug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tenantSlug } = req.params;

    const { data: tenant } = await supabase
      .from('tenant')
      .select('id, name, slug, productSchema, country, currency, locale, timezone')
      .eq('slug', tenantSlug)
      .maybeSingle();

    if (!tenant) {
      res.status(404).json({ success: false, error: 'Store not found', code: 'NOT_FOUND' });
      return;
    }

    const t = tenant as { id: string; name: string; slug: string; productSchema: unknown; country?: string; currency?: string; locale?: string; timezone?: string };

    const { data: pairs, error } = await supabase
      .from('pair')
      .select(PAIR_PUBLIC_SELECT)
      .eq('tenantId', t.id)
      .eq('status', 'AVAILABLE')
      .order('createdAt', { ascending: false });

    if (error) throw error;

    const data = (pairs ?? []).map((pair) => {
      const p = pair as unknown as Record<string, unknown> & {
        photo: Array<{ id: string; url: string; angle: string; isAuthPhoto: boolean; sortOrder: number }>;
        colorway: { id: string; name: string; officialSku: string; model: { name: string; brand: { name: string } } };
      };
      return {
        id: p['id'], internalRef: p['internalRef'], sizeUs: parseFloat(String(p['sizeUs'])),
        conditionGrade: p['conditionGrade'], conditionScore: p['conditionScore'],
        askingPrice: parseFloat(String(p['askingPrice'])), isAuthenticated: p['isAuthenticated'],
        colorway: p.colorway,
        photos: [...p.photo].sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 5),
      };
    });

    res.json({ success: true, data: { tenant: { id: t.id, name: t.name, slug: t.slug, productSchema: t.productSchema ?? null, settings: publicSettings(t) }, pairs: data } });
  } catch (err) { next(err); }
});

router.get('/:tenantSlug/pairs/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tenantSlug, id } = req.params;

    const { data: tenant } = await supabase.from('tenant').select('id, name, slug, productSchema, country, currency, locale, timezone').eq('slug', tenantSlug).maybeSingle();
    if (!tenant) {
      res.status(404).json({ success: false, error: 'Store not found', code: 'NOT_FOUND' });
      return;
    }

    const t = tenant as { id: string; name: string; slug: string; productSchema: unknown; country?: string; currency?: string; locale?: string; timezone?: string };

    const { data: pair, error } = await supabase
      .from('pair')
      .select(`
        id, internalRef, sizeUs, sizeUk, sizeEu, conditionGrade, conditionScore,
        conditionNotes, boxIncluded, extraLaces, askingPrice, status, isAuthenticated,
        colorway(id, name, officialSku, model(name, brand(name))),
        photo(id, url, angle, isAuthPhoto, sortOrder)
      `)
      .eq('id', id)
      .eq('tenantId', t.id)
      .single();

    if (error || !pair) {
      res.status(404).json({ success: false, error: 'Pair not found', code: 'NOT_FOUND' });
      return;
    }

    const p = pair as unknown as Record<string, unknown> & {
      photo: Array<{ id: string; url: string; angle: string; isAuthPhoto: boolean; sortOrder: number }>;
      colorway: { id: string; name: string; officialSku: string; model: { name: string; brand: { name: string } } };
    };

    res.json({
      success: true,
      data: {
        tenant: { id: t.id, name: t.name, slug: t.slug, productSchema: t.productSchema ?? null, settings: publicSettings(t) },
        id: p['id'], internalRef: p['internalRef'],
        sizeUs: parseFloat(String(p['sizeUs'])),
        sizeUk: p['sizeUk'] != null ? parseFloat(String(p['sizeUk'])) : null,
        sizeEu: p['sizeEu'] != null ? parseFloat(String(p['sizeEu'])) : null,
        conditionGrade: p['conditionGrade'], conditionScore: p['conditionScore'],
        conditionNotes: p['conditionNotes'] ?? null,
        boxIncluded: p['boxIncluded'], extraLaces: p['extraLaces'],
        askingPrice: parseFloat(String(p['askingPrice'])),
        status: p['status'], isAuthenticated: p['isAuthenticated'],
        colorway: p.colorway,
        photos: [...p.photo].sort((a, b) => a.sortOrder - b.sortOrder),
      },
    });
  } catch (err) { next(err); }
});

export default router;
