import { supabase } from '../lib/supabase';
import type { PairStatus } from '../types/tradestack.types';
import { generateInternalRef } from '../lib/internal-ref';
import type { AppError } from '../middleware/error';
import { mapDbError } from './product.service';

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
  colorway: { id: string; name: string; officialSku: string; model: { id: string; name: string; brand: { id: string; name: string; slug: string } } };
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
        id: pair.colorway.model.id,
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
  search?: string;
  status?: string;
  statuses?: string[];
  brandId?: string;
  modelId?: string;
  colorwayId?: string;
  conditionGrade?: string;
  conditionGrades?: string[];
  sizeUs?: number;
  sizeUsMin?: number;
  sizeUsMax?: number;
  askingPriceMin?: number;
  askingPriceMax?: number;
  daysHeldMin?: number;
  daysHeldMax?: number;
  sourceId?: string;
  sourceIds?: string[];
  photosNeeded?: boolean;
  sort?: string;
  page?: number;
  per_page?: number;
}

const SORT_MAP: Record<string, { column: string; ascending: boolean }> = {
  acquiredAt_desc:    { column: 'acquiredAt',  ascending: false },
  acquiredAt_asc:     { column: 'acquiredAt',  ascending: true  },
  days_held_desc:     { column: 'daysHeld',    ascending: false },
  days_held_asc:      { column: 'daysHeld',    ascending: true  },
  asking_price_desc:  { column: 'askingPrice', ascending: false },
  asking_price_asc:   { column: 'askingPrice', ascending: true  },
  cost_price_desc:    { column: 'costPrice',   ascending: false },
  cost_price_asc:     { column: 'costPrice',   ascending: true  },
  // legacy aliases
  days_held_desc_legacy: { column: 'daysHeld',    ascending: false },
};

async function upsertCustomEntry(tenantId: string, variantName: string): Promise<string> {
  const brandSlug = `custom-${tenantId.slice(0, 8)}`;

  let { data: brand } = await supabase.from('brand').select('id').eq('slug', brandSlug).maybeSingle();
  if (!brand) {
    const { data: t } = await supabase.from('tenant').select('name').eq('id', tenantId).single();
    const { data: created } = await supabase.from('brand')
      .insert({ name: `Custom (${(t as { name: string } | null)?.name ?? 'Tenant'})`, slug: brandSlug })
      .select('id').single();
    brand = created as { id: string };
  }
  if (!brand) throw new Error('Failed to create brand');

  let { data: model } = await supabase.from('model').select('id').eq('brandId', (brand as { id: string }).id).eq('name', 'Default').maybeSingle();
  if (!model) {
    const { data: created } = await supabase.from('model')
      .insert({ brandId: (brand as { id: string }).id, name: 'Default', silhouette: 'Custom', skuBase: 'CUSTOM' })
      .select('id').single();
    model = created as { id: string };
  }
  if (!model) throw new Error('Failed to create model');

  let { data: colorway } = await supabase.from('colorway').select('id').eq('modelId', (model as { id: string }).id).eq('name', variantName).maybeSingle();
  if (!colorway) {
    const officialSku = `${brandSlug}-${variantName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
    const { data: created } = await supabase.from('colorway')
      .insert({ modelId: (model as { id: string }).id, name: variantName, officialSku, releaseYear: String(new Date().getFullYear()) })
      .select('id').single();
    colorway = created as { id: string };
  }
  if (!colorway) throw new Error('Failed to create colorway');

  return (colorway as { id: string }).id;
}

export const pairService = {
  async list(tenantId: string, filters: ListPairsFilters) {
    const page = Math.max(1, filters.page ?? 1);
    const perPage = Math.min(250, Math.max(1, filters.per_page ?? 50));
    const skip = (page - 1) * perPage;

    // ── Search: resolve colorway IDs matching search term ────────────────────
    let searchColorwayIds: string[] | null = null;
    if (filters.search) {
      const term = `%${filters.search}%`;
      const [cwRes, modelRes, brandRes] = await Promise.all([
        supabase.from('colorway').select('id').ilike('name', term),
        supabase.from('model').select('id').ilike('name', term),
        supabase.from('brand').select('id').ilike('name', term),
      ]);

      const cwIds = new Set<string>((cwRes.data ?? []).map((c: { id: string }) => c.id));

      const matchedModelIds: string[] = (modelRes.data ?? []).map((m: { id: string }) => m.id);

      // Get models for matched brands
      const brandIds = (brandRes.data ?? []).map((b: { id: string }) => b.id);
      if (brandIds.length > 0) {
        const { data: modelsForBrands } = await supabase
          .from('model').select('id').in('brandId', brandIds);
        (modelsForBrands ?? []).forEach((m: { id: string }) => matchedModelIds.push(m.id));
      }

      // Get colorways for all matched models
      if (matchedModelIds.length > 0) {
        const { data: cwForModels } = await supabase
          .from('colorway').select('id').in('modelId', matchedModelIds);
        (cwForModels ?? []).forEach((c: { id: string }) => cwIds.add(c.id));
      }

      searchColorwayIds = [...cwIds];
      // If nothing matched at all, return empty (unless internalRef might match — handled below)
    }

    // ── Pre-resolve colorway IDs from brand/model filters ────────────────────
    let catalogColorwayIds: string[] | null = null;
    if (filters.brandId || filters.modelId) {
      let modelIds: string[] = [];
      if (filters.modelId) {
        modelIds = [filters.modelId];
      } else if (filters.brandId) {
        const { data: models } = await supabase
          .from('model').select('id').eq('brandId', filters.brandId);
        modelIds = (models ?? []).map((m: { id: string }) => m.id);
      }
      if (modelIds.length === 0) {
        return { data: [], pagination: { page, per_page: perPage, total: 0, total_pages: 0 } };
      }
      const { data: colorways } = await supabase
        .from('colorway').select('id').in('modelId', modelIds);
      catalogColorwayIds = (colorways ?? []).map((c: { id: string }) => c.id);
      if (catalogColorwayIds.length === 0) {
        return { data: [], pagination: { page, per_page: perPage, total: 0, total_pages: 0 } };
      }
    }

    // ── Build base query ─────────────────────────────────────────────────────
    let query = supabase
      .from('pair')
      .select(PAIR_SELECT, { count: 'exact' })
      .eq('tenantId', tenantId);

    // Status filter (single or multi)
    const statuses = filters.statuses?.length
      ? filters.statuses
      : filters.status
        ? [filters.status]
        : null;
    if (statuses) query = query.in('status', statuses);

    // Colorway filter (search takes priority over catalog filter)
    if (filters.colorwayId) {
      query = query.eq('colorwayId', filters.colorwayId);
    } else if (searchColorwayIds !== null) {
      if (searchColorwayIds.length > 0) {
        const term = `%${filters.search ?? ''}%`;
        // Match by colorwayId OR internalRef
        query = query.or(
          `colorwayId.in.(${searchColorwayIds.join(',')}),internalRef.ilike.${term}`
        );
      } else if (filters.search) {
        // No colorway match — try internalRef only
        query = query.ilike('internalRef', `%${filters.search}%`);
      }
    } else if (catalogColorwayIds) {
      query = query.in('colorwayId', catalogColorwayIds);
    }

    // Condition grade filter (single or multi)
    const grades = filters.conditionGrades?.length
      ? filters.conditionGrades
      : filters.conditionGrade
        ? [filters.conditionGrade]
        : null;
    if (grades) query = query.in('conditionGrade', grades);

    // Size filter
    if (filters.sizeUs) query = query.eq('sizeUs', filters.sizeUs);
    if (filters.sizeUsMin != null) query = query.gte('sizeUs', filters.sizeUsMin);
    if (filters.sizeUsMax != null) query = query.lte('sizeUs', filters.sizeUsMax);

    // Price filter
    if (filters.askingPriceMin != null) query = query.gte('askingPrice', filters.askingPriceMin);
    if (filters.askingPriceMax != null) query = query.lte('askingPrice', filters.askingPriceMax);

    // Days held filter
    if (filters.daysHeldMin != null) query = query.gte('daysHeld', filters.daysHeldMin);
    if (filters.daysHeldMax != null) query = query.lte('daysHeld', filters.daysHeldMax);

    // Source filter (single or multi)
    const sourceIds = filters.sourceIds?.length
      ? filters.sourceIds
      : filters.sourceId
        ? [filters.sourceId]
        : null;
    if (sourceIds) query = query.in('sourceId', sourceIds);

    // Sort
    const sort = SORT_MAP[filters.sort ?? ''] ?? { column: 'createdAt', ascending: false };
    query = query.order(sort.column, { ascending: sort.ascending }).range(skip, skip + perPage - 1);

    const { data, error, count } = await query;
    if (error) throw appError(error.message, 500, 'DB_ERROR');

    let rows = (data as SupabasePairRow[]).map(formatPair);

    // Photos needed: post-filter (photos data is already in response)
    if (filters.photosNeeded) {
      rows = rows.filter((p) => p.photos.length < 3);
    }

    const total = filters.photosNeeded ? rows.length : (count ?? 0);
    return {
      data: rows,
      pagination: { page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) },
    };
  },

  async bulkUpdate(tenantId: string, _userId: string, pairIds: string[], patch: {
    askingPrice?: number;
    status?: string;
    sourceId?: string;
  }) {
    if (!pairIds.length) return { updated: 0 };

    const allowed: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (patch.askingPrice !== undefined) allowed['askingPrice'] = patch.askingPrice;
    if (patch.status !== undefined) allowed['status'] = patch.status;
    if (patch.sourceId !== undefined) allowed['sourceId'] = patch.sourceId;

    const { error, count } = await supabase
      .from('pair')
      .update(allowed)
      .eq('tenantId', tenantId)
      .in('id', pairIds);

    if (error) throw appError(error.message, 500, 'DB_ERROR');
    return { updated: count ?? pairIds.length };
  },

  async create(tenantId: string, userId: string, data: {
    colorwayId?: string; variantName?: string; variantId?: string;
    sourceId: string; sizeUs: number; sizeUk?: number; sizeEu?: number;
    conditionGrade: string; conditionScore: number; boxIncluded?: boolean; extraLaces?: boolean;
    conditionNotes?: string; costPrice: number; askingPrice: number; acquiredAt?: string;
  }) {
    const { data: source } = await supabase.from('source').select('id').eq('id', data.sourceId).eq('tenantId', tenantId).maybeSingle();
    if (!source) throw appError('Source not found', 404, 'NOT_FOUND');

    let resolvedColorwayId: string;
    let variantId: string | null = null;
    if (data.variantId) {
      // A unit of a one-off product made on the Products page.
      const { data: colorwayId, error: cwErr } = await supabase.rpc('variant_legacy_colorway', {
        p_tenant_id: tenantId,
        p_variant_id: data.variantId,
      });
      if (cwErr || !colorwayId) throw mapDbError(cwErr ?? {}, 'Failed to add unit');
      resolvedColorwayId = colorwayId as string;
      variantId = data.variantId;
    } else if (data.colorwayId) {
      const { data: colorway } = await supabase.from('colorway').select('id').eq('id', data.colorwayId).maybeSingle();
      if (!colorway) throw appError('Colorway not found', 404, 'NOT_FOUND');
      resolvedColorwayId = data.colorwayId;
    } else if (data.variantName) {
      resolvedColorwayId = await upsertCustomEntry(tenantId, data.variantName);
    } else {
      throw appError('Either colorwayId or variantName is required', 422, 'VALIDATION_ERROR');
    }

    const internalRef = await generateInternalRef(tenantId, resolvedColorwayId, data.sizeUs);

    const { data: created, error } = await supabase
      .from('pair')
      .insert({
        tenantId, colorwayId: resolvedColorwayId, variantId, sourceId: data.sourceId, internalRef,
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

  async updateCondition(tenantId: string, pairId: string, userId: string, data: {
    conditionGrade: string; conditionScore: number; conditionNotes?: string;
  }) {
    const { data: existing, error: fetchError } = await supabase
      .from('pair')
      .select('id, conditionGrade, conditionScore')
      .eq('id', pairId)
      .eq('tenantId', tenantId)
      .single();

    if (fetchError || !existing) throw appError('Pair not found', 404, 'NOT_FOUND');

    const now = new Date().toISOString();
    const patch: Record<string, unknown> = {
      conditionGrade: data.conditionGrade,
      conditionScore: data.conditionScore,
      conditionNotes: data.conditionNotes ?? null,
      updatedAt: now,
    };

    const { data: updated, error } = await supabase
      .from('pair')
      .update(patch)
      .eq('id', pairId)
      .select(PAIR_SELECT)
      .single();

    if (error || !updated) throw appError('Failed to update condition', 500, 'DB_ERROR');

    await supabase.from('condition_log').insert({
      pairId,
      gradedById: userId,
      grade: data.conditionGrade,
      score: data.conditionScore,
      notes: data.conditionNotes ?? null,
    });

    return formatPair(updated as SupabasePairRow);
  },

  async deletePair(tenantId: string, pairId: string) {
    const { count } = await supabase
      .from('order_item')
      .select('id', { count: 'exact', head: true })
      .eq('pairId', pairId);

    if ((count ?? 0) > 0) {
      throw appError('Pair has order history and cannot be deleted', 409, 'HAS_ORDERS');
    }

    const { error } = await supabase
      .from('pair')
      .delete()
      .eq('id', pairId)
      .eq('tenantId', tenantId);

    if (error) throw appError(error.message, 500, 'DB_ERROR');
  },
};
