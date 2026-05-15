'use client';

import { useState } from 'react';
import { useSources } from '@/hooks/useSources';

const GRADES = [
  { value: 'DS',   label: 'DS',   desc: 'Deadstock — unworn, original box' },
  { value: 'VNDS', label: 'VNDS', desc: 'Near deadstock — tried on only' },
  { value: '9/10', label: '9/10', desc: 'Excellent — minimal wear' },
  { value: '8/10', label: '8/10', desc: 'Very good — light creasing' },
  { value: '7/10', label: '7/10', desc: 'Good — visible wear, no damage' },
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

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:ring-offset-1 ${
          checked ? 'bg-[#D97706]' : 'bg-gray-200'
        }`}
      >
        <span
          className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  );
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

  const fieldCls =
    'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]';

  return (
    <div className="space-y-5">
      {/* Grade picker */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Condition grade</label>
        <div className="space-y-2">
          {GRADES.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => selectGrade(g.value)}
              className={`w-full border-2 rounded-xl px-4 py-3 text-left transition-all flex items-center justify-between ${
                data.conditionGrade === g.value
                  ? 'border-[#D97706] bg-amber-50'
                  : 'border-gray-200 hover:border-gray-300 bg-white'
              }`}
            >
              <div>
                <p className={`text-sm font-semibold ${data.conditionGrade === g.value ? 'text-[#92400E]' : 'text-gray-800'}`}>
                  {g.label}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">{g.desc}</p>
              </div>
              {data.conditionGrade === g.value && (
                <div className="w-5 h-5 rounded-full bg-[#D97706] flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              )}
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

      {/* Toggle switches */}
      <div className="flex gap-8">
        <Toggle
          checked={data.boxIncluded}
          onChange={(v) => set('boxIncluded', v)}
          label="Box included"
        />
        <Toggle
          checked={data.extraLaces}
          onChange={(v) => set('extraLaces', v)}
          label="Extra laces"
        />
      </div>

      {/* Source */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-sm font-medium text-gray-700">Source / Supplier</label>
          {!showNewSource && (
            <button type="button" onClick={() => setShowNewSource(true)} className="text-xs text-[#D97706] hover:underline">
              + New source
            </button>
          )}
        </div>
        {showNewSource ? (
          <div className="space-y-2 bg-amber-50 border border-amber-200 rounded-lg p-3">
            <input className={fieldCls} placeholder="Source name" value={newSourceName} onChange={(e) => setNewSourceName(e.target.value)} />
            <select className={fieldCls} value={newSourceType} onChange={(e) => setNewSourceType(e.target.value)}>
              {SOURCE_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
            </select>
            <div className="flex gap-2">
              <button type="button" disabled={creating} onClick={() => { void handleCreateSource(); }} className="flex-1 bg-[#D97706] text-white text-sm rounded-lg py-2 disabled:opacity-50 hover:bg-[#B45309]">
                {creating ? 'Saving…' : 'Save'}
              </button>
              <button type="button" onClick={() => setShowNewSource(false)} className="px-4 text-sm text-gray-600 border border-gray-200 rounded-lg py-2 hover:bg-gray-50">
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
            <label className="block text-xs text-gray-500 mb-1">Cost price</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">₦</span>
              <input type="number" min="0" step="500" value={data.costPrice} onChange={(e) => set('costPrice', e.target.value)} className={`${fieldCls} pl-7`} placeholder="0" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Asking price <span className="text-gray-300">(suggested)</span></label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">₦</span>
              <input type="number" min="0" step="500" value={data.askingPrice} onChange={(e) => set('askingPrice', e.target.value)} className={`${fieldCls} pl-7`} placeholder="0" />
            </div>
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
