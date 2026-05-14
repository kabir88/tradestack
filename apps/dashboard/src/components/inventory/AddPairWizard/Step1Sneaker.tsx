'use client';

import { useBrands, useModels, useColorways } from '@/hooks/useCatalog';

export interface Step1Data {
  brandId: string;
  modelId: string;
  colorwayId: string;
  sizeUs: string;
}

interface Props {
  data: Step1Data;
  onChange: (d: Step1Data) => void;
}

export function Step1Sneaker({ data, onChange }: Props) {
  const { brands, loading: brandsLoading } = useBrands();
  const { models, loading: modelsLoading } = useModels(data.brandId);
  const { colorways, loading: colorwaysLoading } = useColorways(data.modelId);

  function set(field: keyof Step1Data, value: string) {
    const next: Step1Data = { ...data, [field]: value };
    if (field === 'brandId') { next.modelId = ''; next.colorwayId = ''; }
    if (field === 'modelId') { next.colorwayId = ''; }
    onChange(next);
  }

  const fieldCls = 'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent disabled:bg-gray-50 disabled:text-gray-400';

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Brand</label>
        <select
          className={fieldCls}
          value={data.brandId}
          onChange={(e) => set('brandId', e.target.value)}
          disabled={brandsLoading}
        >
          <option value="">Select brand…</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Model</label>
        <select
          className={fieldCls}
          value={data.modelId}
          onChange={(e) => set('modelId', e.target.value)}
          disabled={!data.brandId || modelsLoading}
        >
          <option value="">Select model…</option>
          {models.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Colorway</label>
        <select
          className={fieldCls}
          value={data.colorwayId}
          onChange={(e) => set('colorwayId', e.target.value)}
          disabled={!data.modelId || colorwaysLoading}
        >
          <option value="">Select colorway…</option>
          {colorways.map((c) => (
            <option key={c.id} value={c.id}>{c.name} {c.officialSku ? `— ${c.officialSku}` : ''}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Size (US)</label>
        <input
          type="number"
          step="0.5"
          min="4"
          max="20"
          value={data.sizeUs}
          onChange={(e) => set('sizeUs', e.target.value)}
          className={fieldCls}
          placeholder="e.g. 10.5"
        />
      </div>
    </div>
  );
}
