'use client';

import { useState } from 'react';
import { useSources } from '@/hooks/useSources';

const GRADES = [
  { value: 'DS',   label: 'DS',   desc: 'Deadstock' },
  { value: 'VNDS', label: 'VNDS', desc: 'Near DS' },
  { value: '9/10', label: '9/10', desc: 'Excellent' },
  { value: '8/10', label: '8/10', desc: 'Very good' },
  { value: '7/10', label: '7/10', desc: 'Good' },
  { value: '6/10', label: '6/10', desc: 'Fair' },
  { value: '5/10', label: '5/10', desc: 'Worn' },
];

const GRADE_SCORES: Record<string, number> = {
  DS: 100, VNDS: 95, '9/10': 90, '8/10': 80, '7/10': 70, '6/10': 60, '5/10': 50,
};

const SOURCE_TYPES = ['IMPORTER', 'OVERSEAS_CONTACT', 'LOCAL_RESELLER', 'AUCTION_LOT', 'DIRECT_BRAND', 'OTHER'];

export interface Step2Data {
  conditionGrade: string;
  conditionScore: number;
  conditionNotes: string;
  boxIncluded: boolean;
  extraLaces: boolean;
  sourceId: string;
  acquiredAt: string;
  costPrice: string;
  askingPrice: string;
}

interface Props {
  data: Step2Data;
  onChange: (d: Step2Data) => void;
}

export function Step2Condition({ data, onChange }: Props) {
  const { sources, createSource } = useSources();
  const [showNewSource, setShowNewSource] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceType, setNewSourceType] = useState('IMPORTER');
  const [creating, setCreating] = useState(false);

  function set<K extends keyof Step2Data>(key: K, value: Step2Data[K]) {
    onChange({ ...data, [key]: value });
  }

  function selectGrade(grade: string) {
    onChange({ ...data, conditionGrade: grade, conditionScore: GRADE_SCORES[grade] ?? 80 });
  }

  async function handleCreateSource() {
    if (!newSourceName.trim()) return;
    setCreating(true);
    try {
      const src = await createSource(newSourceName.trim(), newSourceType);
      onChange({ ...data, sourceId: src.id });
      setNewSourceName('');
      setShowNewSource(false);
    } finally {
      setCreating(false);
    }
  }

  const cost = parseFloat(data.costPrice) || 0;
  const asking = parseFloat(data.askingPrice) || 0;
  const margin = cost > 0 ? ((asking - cost) / cost) * 100 : 0;

  const fieldCls = 'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent';

  return (
    <div className="space-y-5">
      {/* Grade picker */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Condition grade</label>
        <div className="grid grid-cols-4 gap-2">
          {GRADES.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => selectGrade(g.value)}
              className={`border rounded-lg px-2 py-2.5 text-center transition-colors ${
                data.conditionGrade === g.value
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-gray-200 hover:border-gray-300 text-gray-700'
              }`}
            >
              <p className="text-sm font-semibold">{g.label}</p>
              <p className="text-xs text-gray-400 mt-0.5 leading-tight">{g.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Condition notes (optional)</label>
        <textarea
          rows={2}
          value={data.conditionNotes}
          onChange={(e) => set('conditionNotes', e.target.value)}
          className={`${fieldCls} resize-none`}
          placeholder="Yellowed soles, box has small dent…"
        />
      </div>

      <div className="flex gap-6">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={data.boxIncluded} onChange={(e) => set('boxIncluded', e.target.checked)} className="w-4 h-4 accent-brand-600" />
          <span className="text-sm text-gray-700">Box included</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={data.extraLaces} onChange={(e) => set('extraLaces', e.target.checked)} className="w-4 h-4 accent-brand-600" />
          <span className="text-sm text-gray-700">Extra laces</span>
        </label>
      </div>

      {/* Source */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-sm font-medium text-gray-700">Source / Supplier</label>
          {!showNewSource && (
            <button type="button" onClick={() => setShowNewSource(true)} className="text-xs text-brand-600 hover:underline">
              + New source
            </button>
          )}
        </div>
        {showNewSource ? (
          <div className="space-y-2 bg-brand-50 border border-brand-200 rounded-lg p-3">
            <input className={fieldCls} placeholder="Source name" value={newSourceName} onChange={(e) => setNewSourceName(e.target.value)} />
            <select className={fieldCls} value={newSourceType} onChange={(e) => setNewSourceType(e.target.value)}>
              {SOURCE_TYPES.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
            </select>
            <div className="flex gap-2">
              <button type="button" disabled={creating} onClick={() => { void handleCreateSource(); }} className="flex-1 bg-brand-600 text-white text-sm rounded-lg py-2 disabled:opacity-50">
                {creating ? 'Saving…' : 'Save'}
              </button>
              <button type="button" onClick={() => setShowNewSource(false)} className="px-4 text-sm text-gray-600 border border-gray-300 rounded-lg py-2 hover:bg-gray-50">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <select className={fieldCls} value={data.sourceId} onChange={(e) => set('sourceId', e.target.value)}>
            <option value="">Select source…</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Date acquired</label>
        <input type="date" value={data.acquiredAt} onChange={(e) => set('acquiredAt', e.target.value)} className={fieldCls} />
      </div>

      {/* Pricing */}
      <div className="border-t border-gray-100 pt-4">
        <p className="text-sm font-medium text-gray-700 mb-3">Pricing</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Cost price (₦)</label>
            <input type="number" min="0" step="500" value={data.costPrice} onChange={(e) => set('costPrice', e.target.value)} className={fieldCls} placeholder="0" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Asking price (₦)</label>
            <input type="number" min="0" step="500" value={data.askingPrice} onChange={(e) => set('askingPrice', e.target.value)} className={fieldCls} placeholder="0" />
          </div>
        </div>
        {cost > 0 && asking > 0 && (
          <div className={`mt-2 text-xs font-medium ${asking >= cost ? 'text-emerald-600' : 'text-red-600'}`}>
            {margin >= 0 ? '+' : ''}{margin.toFixed(1)}% margin · ₦{(asking - cost).toLocaleString()} gross profit
          </div>
        )}
      </div>
    </div>
  );
}
