'use client';

import { useBrands, useModels, useColorways } from '@/hooks/useCatalog';
import { useSchema } from '@/lib/schema';
import type { SchemaAttribute } from '@tradestack/types';

export interface Step1Data {
  // Sneaker / catalog mode
  brandId: string;
  modelId: string;
  colorwayId: string;
  // Generic mode
  variantName: string;
  attributes: Record<string, string>;
  // Common
  sizeUs: string;
}

interface Props {
  data: Step1Data;
  onChange: (d: Step1Data) => void;
}

const KNOWN_BRANDS = ['Nike', 'Jordan Brand', 'Adidas'];

const fieldCls =
  'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706] disabled:bg-gray-50 disabled:text-gray-400';

// ── Sneaker mode: existing brand → model → colorway cascade ──────────────────

function SneakerFields({ data, onChange }: Props) {
  const { brands, loading: brandsLoading } = useBrands();
  const { models, loading: modelsLoading } = useModels(data.brandId);
  const { colorways, loading: colorwaysLoading } = useColorways(data.modelId);
  const schema = useSchema();

  function set(field: 'brandId' | 'modelId' | 'colorwayId' | 'sizeUs', value: string) {
    const next: Step1Data = { ...data, [field]: value };
    if (field === 'brandId') { next.modelId = ''; next.colorwayId = ''; }
    if (field === 'modelId') { next.colorwayId = ''; }
    onChange(next);
  }

  const knownBrands = brands.filter((b) => KNOWN_BRANDS.includes(b.name));
  const otherBrands = brands.filter((b) => !KNOWN_BRANDS.includes(b.name));
  const selectedBrand = brands.find((b) => b.id === data.brandId);

  const sizeUs = parseFloat(data.sizeUs);
  const sizeUk = !isNaN(sizeUs) ? sizeUs - 0.5 : null;
  const sizeEu = !isNaN(sizeUs) ? sizeUs + 33 : null;

  return (
    <div className="space-y-6">
      {/* Brand */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Brand</label>
        {brandsLoading ? (
          <div className="grid grid-cols-3 gap-3">
            {[1,2,3].map((i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              {knownBrands.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => set('brandId', b.id)}
                  className={`border-2 rounded-xl px-3 py-4 text-center transition-all ${
                    data.brandId === b.id
                      ? 'border-[#D97706] bg-amber-50 text-[#92400E]'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                  }`}
                >
                  <p className="text-sm font-semibold leading-tight">{b.name}</p>
                </button>
              ))}
            </div>
            {otherBrands.length > 0 && (
              <div className="mt-3">
                <select
                  className={fieldCls}
                  value={KNOWN_BRANDS.includes(selectedBrand?.name ?? '') ? '' : data.brandId}
                  onChange={(e) => set('brandId', e.target.value)}
                >
                  <option value="">Other brand…</option>
                  {otherBrands.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}
      </div>

      {/* Model */}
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

      {/* Colorway */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">{schema.variant_name}</label>
        <select
          className={fieldCls}
          value={data.colorwayId}
          onChange={(e) => set('colorwayId', e.target.value)}
          disabled={!data.modelId || colorwaysLoading}
        >
          <option value="">Select {schema.variant_name.toLowerCase()}…</option>
          {colorways.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}{c.officialSku ? ` — ${c.officialSku}` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Size */}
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
        {sizeUk !== null && (
          <p className="mt-1.5 text-xs text-gray-400">
            UK {sizeUk} · EU {sizeEu}
          </p>
        )}
      </div>
    </div>
  );
}

// ── Generic mode: schema-driven attribute fields ──────────────────────────────

function DynamicField({
  attr, value, onChange,
}: {
  attr: SchemaAttribute;
  value: string;
  onChange: (v: string) => void;
}) {
  if (attr.type === 'select' && attr.options?.length) {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={fieldCls} required={attr.required}>
        <option value="">Select {attr.label.toLowerCase()}…</option>
        {attr.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  return (
    <input
      type={attr.type === 'number' ? 'number' : 'text'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={fieldCls}
      placeholder={attr.label}
      required={attr.required}
    />
  );
}

function GenericFields({ data, onChange }: Props) {
  const schema = useSchema();

  function setAttr(key: string, value: string) {
    const attrs = { ...data.attributes, [key]: value };
    // auto-compose variantName from required+filled attributes
    const parts = schema.attributes
      .map((a) => attrs[a.key] ?? '')
      .filter(Boolean);
    onChange({ ...data, attributes: attrs, variantName: parts.join(' ') });
  }

  function setVariant(v: string) {
    onChange({ ...data, variantName: v });
  }

  return (
    <div className="space-y-5">
      {/* Dynamic attribute fields */}
      {schema.attributes.map((attr) => (
        <div key={attr.key}>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            {attr.label}
            {!attr.required && <span className="text-gray-400 font-normal ml-1">(optional)</span>}
          </label>
          <DynamicField
            attr={attr}
            value={data.attributes[attr.key] ?? ''}
            onChange={(v) => setAttr(attr.key, v)}
          />
        </div>
      ))}

      {/* Variant name — auto-composed but editable */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          {schema.variant_name}
          <span className="text-xs text-gray-400 font-normal ml-2">Auto-composed from fields above</span>
        </label>
        <input
          type="text"
          value={data.variantName}
          onChange={(e) => setVariant(e.target.value)}
          className={fieldCls}
          placeholder={`e.g. ${schema.item_name} ${schema.variant_name}`}
          required
        />
      </div>
    </div>
  );
}

// ── Public component ─────────────────────────────────────────────────────────

export function Step1Item({ data, onChange }: Props) {
  const schema = useSchema();
  const isSneakerMode = schema.variant_name === 'Colorway';

  if (isSneakerMode) {
    return <SneakerFields data={data} onChange={onChange} />;
  }
  return <GenericFields data={data} onChange={onChange} />;
}
