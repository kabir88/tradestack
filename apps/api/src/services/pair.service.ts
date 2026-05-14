import { supabase } from '../lib/supabase';
import type { PairStatus } from '@kicksvault/types';
import { generateInternalRef } from '../lib/internal-ref';
import type { AppError } from '../middleware/error';

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function toNum(d: unknown): number { return parseFloat(String(d)); }

const PAIR_SELECT = `
  *,
  colorway(id, name, officialSku, model(id, name, brand(id, name, slug))),
  source(id, name),
  photo(id, url, angle, isAuthPhoto, sortOrder)
`;

type SupabasePairRow = Record<string, unknown> & {
  colorway: { id: string; name: string; officialSku: string; model: { name: string; brand: { name: string; slug: string } } };
  source: { id: string; name: string };
  photo: Array<{ id: string; url: string; angle: string; isAuthPhoto: boolean; sortOrder: number }>;
};

function formatPair(pair: SupabasePairRow) {
  const photos = [...(pair.photo ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    id: pair['id'] as string,
    internalRef: pair['internalRef'] as string,
    sizeUs: toNum(pair['sizeUs']),
    sizeUk: pair['sizeUk'] != null ? toNum(pair['sizeUk']) : null,
    sizeEu: pair['sizeEu'] != null ? toNum(pair['sizeEu']) : null,
    conditionGrade: pair['conditionGrade'] as string,
    conditionScore: pair['conditionScore'] as number,
    conditionNotes: (pair['conditionNotes'] as string | null) ?? null,
    boxIncluded: pair['boxIncluded'] as boolean,
    extraLaces: pair['extraLaces'] as boolean,
    costPrice: toNum(pair['costPrice']),
    askingPrice: toNum(pair['askingPrice']),
    status: pair['status'] as PairStatus,
    isAuthenticated: pair['isAuthenticated'] as boolean,
    daysHeld: pair['daysHeld'] as number,
    acquiredAt: pair['acquiredAt'] as string,
    createdAt: pair['createdAt'] as string,
    updatedAt: pair['updatedAt'] as string,
    colorway: {
      id: pair.colorway.id,
      name: pair.colorway.name,
      officialSku: pair.colorway.officialSku,
      model: {
        name: pair.colorway.model.name,
        brand: { name: pair.colorway.model.brand.name },
      },
    },
    source: pair.source,
    photos,
    _computed: { latestMarketPrice: null, unrealisedProfit: null, marginPercent: null },
  };
}

export interface ListPairsFilters {
  status?: string;
  brandId?: string;
  modelId?: string;
  colorwayId?: string;
  conditionGrade?: string;
  sizeUs?: number;
  sort?: string;
  page?: number;
  per_page?: number;
}

export const pairService = {
  async list(tenantId: string, filters: ListPairsFilters) {
    const page = Math.max(1, filters.page ?? 1);
    const perPage = Math.min(100, Math.max(1, filters.per_page ?? 20));
    const skip = (page - 1) * perPage;

    // Pre-resolve colorway IDs if brand/model filter is active
    let colorwayIdFilter: string[] | null = null;
    if (filters.brandId || filters.modelId) {
      let modelIds: string[] = [];
      if (filters.modelId) {
        modelIds = [filters.modelId];
      } else if (filters.brandId) {
        const { data: models } = await supabase.from('model').select('id').eq('brandId', filters.brandId);
        modelIds = (models ?? []).map((m: { id: string }) => m.id);
      }
      if (modelIds.length === 0) {
        return { data: [], pagination: { page, per_page: perPage, total: 0, total_pages: 0 } };
      }
      const { data: colorways } = await supabase.from('colorway').select('id').in('modelId', modelIds);
      colorwayIdFilter = (colorways ?? []).map((c: { id: string }) => c.id);
      if (colorwayIdFilter.length === 0) {
        return { data: [], pagination: { page, per_page: perPage, total: 0, total_pages: 0 } };
      }
    }

    let query = supabase
      .from('pair')
      .select(PAIR_SELECT, { count: 'exact' })
      .eq('tenantId', tenantId);

    if (filters.status) query = query.eq('status', filters.status);
    if (filters.colorwayId) query = query.eq('colorwayId', filters.colorwayId);
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    else if (colorwayIdFilter) query = query.in('colorwayId', colorwayIdFilter!);
    if (filters.conditionGrade) query = query.eq('conditionGrade', filters.conditionGrade);
    if (filters.sizeUs) query = query.eq('sizeUs', filters.sizeUs);

    const sortMap: Record<string, { column: string; ascending: boolean }> = {
      days_held_desc:    { column: 'daysHeld',    ascending: false },
      cost_price_asc:   { column: 'costPrice',   ascending: true  },
      asking_price_desc: { column: 'askingPrice', ascending: false },
    };
    const sort = sortMap[filters.sort ?? ''] ?? { column: 'createdAt', ascending: false };
    query = query.order(sort.column, { ascending: sort.ascending }).range(skip, skip + perPage - 1);

    const { data, error, count } = await query;
    if (error) throw appError(error.message, 500, 'DB_ERROR');

    const total = count ?? 0;
    return {
      data: (data as SupabasePairRow[]).map(formatPair),
      pagination: { page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) },
    };
  },

  async create(tenantId: string, userId: string, data: {
    colorwayId: string; sourceId: string; sizeUs: number; sizeUk?: number; sizeEu?: number;
    conditionGrade: string; conditionScore: number; boxIncluded?: boolean; extraLaces?: boolean;
    conditionNotes?: string; costPrice: number; askingPrice: number; acquiredAt?: string;
  }) {
    const { data: source } = await supabase.from('source').select('id').eq('id', data.sourceId).eq('tenantId', tenantId).maybeSingle();
    if (!source) throw appError('Source not found', 404, 'NOT_FOUND');

    const { data: colorway } = await supabase.from('colorway').select('id').eq('id', data.colorwayId).maybeSingle();
    if (!colorway) throw appError('Colorway not found', 404, 'NOT_FOUND');

    const internalRef = await generateInternalRef(tenantId, data.colorwayId, data.sizeUs);

    const { data: created, error } = await supabase
      .from('pair')
      .insert({
        tenantId, colorwayId: data.colorwayId, sourceId: data.sourceId, internalRef,
        sizeUs: data.sizeUs, sizeUk: data.sizeUk ?? null, sizeEu: data.sizeEu ?? null,
        conditionGrade: data.conditionGrade, conditionScore: data.conditionScore,
        boxIncluded: data.boxIncluded ?? true, extraLaces: data.extraLaces ?? true,
        conditionNotes: data.conditionNotes ?? null, costPrice: data.costPrice,
        askingPrice: data.askingPrice,
        acquiredAt: data.acquiredAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .select(PAIR_SELECT)
      .single();

    if (error || !created) throw appError('Failed to create pair', 500, 'DB_ERROR');

    await supabase.from('condition_log').insert({
      pairId: (created as Record<string, unknown>)['id'],
      gradedById: userId,
      grade: data.conditionGrade,
      score: data.conditionScore,
      notes: data.conditionNotes ?? null,
    });

    return formatPair(created as SupabasePairRow);
  },

  async getById(tenantId: string, pairId: string) {
    const { data: pair, error } = await supabase
      .from('pair')
      .select(`${PAIR_SELECT}, condition_log(*, user!gradedById(id, name))`)
      .eq('id', pairId)
      .eq('tenantId', tenantId)
      .single();

    if (error || !pair) throw appError('Pair not found', 404, 'NOT_FOUND');
    return formatPair(pair as SupabasePairRow);
  },

  async update(tenantId: string, pairId: string, userId: string, data: {
    askingPrice?: number; status?: string; conditionGrade?: string;
    conditionScore?: number; conditionNotes?: string; boxIncluded?: boolean; extraLaces?: boolean;
  }) {
    const { data: existing, error: fetchError } = await supabase
      .from('pair')
      .select('id, conditionGrade, conditionScore')
      .eq('id', pairId)
      .eq('tenantId', tenantId)
      .single();

    if (fetchError || !existing) throw appError('Pair not found', 404, 'NOT_FOUND');

    const ex = existing as { id: string; conditionGrade: string; conditionScore: number };
    const gradeChanged =
      (data.conditionGrade !== undefined && data.conditionGrade !== ex.conditionGrade) ||
      (data.conditionScore !== undefined && data.conditionScore !== ex.conditionScore);

    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (data.askingPrice !== undefined) patch['askingPrice'] = data.askingPrice;
    if (data.status !== undefined) patch['status'] = data.status;
    if (data.conditionGrade !== undefined) patch['conditionGrade'] = data.conditionGrade;
    if (data.conditionScore !== undefined) patch['conditionScore'] = data.conditionScore;
    if (data.conditionNotes !== undefined) patch['conditionNotes'] = data.conditionNotes;
    if (data.boxIncluded !== undefined) patch['boxIncluded'] = data.boxIncluded;
    if (data.extraLaces !== undefined) patch['extraLaces'] = data.extraLaces;

    const { data: updated, error } = await supabase
      .from('pair')
      .update(patch)
      .eq('id', pairId)
      .select(PAIR_SELECT)
      .single();

    if (error || !updated) throw appError('Failed to update pair', 500, 'DB_ERROR');

    if (gradeChanged) {
      await supabase.from('condition_log').insert({
        pairId,
        gradedById: userId,
        grade: data.conditionGrade ?? ex.conditionGrade,
        score: data.conditionScore ?? ex.conditionScore,
        notes: data.conditionNotes ?? null,
      });
    }

    return formatPair(updated as SupabasePairRow);
  },
};
