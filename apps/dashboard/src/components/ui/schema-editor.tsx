'use client';

import { useId, useState } from 'react';
import type { ProductSchema, SchemaConditionGrade, SchemaAttribute, SchemaPhotoAngle } from '@kicksvault/types';
import { Plus, Trash2, GripVertical } from 'lucide-react';

interface Props {
  schema: ProductSchema;
  onChange: (schema: ProductSchema) => void;
  compact?: boolean;
}

export default function SchemaEditor({ schema, onChange, compact = false }: Props) {
  const idBase = useId();
  const [activeSection, setActiveSection] = useState<'basics' | 'grades' | 'attributes' | 'photos'>('basics');

  const sections = [
    { key: 'basics' as const,     label: 'Names' },
    { key: 'grades' as const,     label: 'Condition grades' },
    { key: 'attributes' as const, label: 'Attributes' },
    { key: 'photos' as const,     label: 'Photo angles' },
  ];

  const inputClass = compact
    ? 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500'
    : 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500';

  // ── Basics ────────────────────────────────────────────────
  const basicsSection = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor={`${idBase}-item_name`}>Item name (singular)</label>
          <input
            id={`${idBase}-item_name`}
            type="text"
            value={schema.item_name}
            onChange={e => onChange({ ...schema, item_name: e.target.value })}
            className={inputClass}
            placeholder="e.g. Pair, Bag, Watch"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor={`${idBase}-item_name_plural`}>Item name (plural)</label>
          <input
            id={`${idBase}-item_name_plural`}
            type="text"
            value={schema.item_name_plural}
            onChange={e => onChange({ ...schema, item_name_plural: e.target.value })}
            className={inputClass}
            placeholder="e.g. Pairs, Bags, Watches"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor={`${idBase}-variant_name`}>Variant name (singular)</label>
          <input
            id={`${idBase}-variant_name`}
            type="text"
            value={schema.variant_name}
            onChange={e => onChange({ ...schema, variant_name: e.target.value })}
            className={inputClass}
            placeholder="e.g. Colorway, Style, Reference"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor={`${idBase}-variant_name_plural`}>Variant name (plural)</label>
          <input
            id={`${idBase}-variant_name_plural`}
            type="text"
            value={schema.variant_name_plural}
            onChange={e => onChange({ ...schema, variant_name_plural: e.target.value })}
            className={inputClass}
            placeholder="e.g. Colorways, Styles, References"
          />
        </div>
      </div>
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => onChange({ ...schema, has_authentication: !schema.has_authentication })}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
            schema.has_authentication ? 'bg-amber-500' : 'bg-gray-200'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              schema.has_authentication ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </button>
        <span className="text-sm text-gray-700">Enable authentication certificate</span>
      </div>
    </div>
  );

  // ── Grades ────────────────────────────────────────────────
  const gradesSection = () => {
    function addGrade() {
      const g: SchemaConditionGrade = { value: '', label: '', desc: '', score: 80 };
      onChange({ ...schema, condition_grades: [...schema.condition_grades, g] });
    }
    function updateGrade(i: number, patch: Partial<SchemaConditionGrade>) {
      const grades = schema.condition_grades.map((g, idx) => idx === i ? { ...g, ...patch } : g);
      onChange({ ...schema, condition_grades: grades });
    }
    function removeGrade(i: number) {
      onChange({ ...schema, condition_grades: schema.condition_grades.filter((_, idx) => idx !== i) });
    }

    return (
      <div className="space-y-2">
        {schema.condition_grades.map((g, i) => (
          <div key={i} className="flex items-start gap-2 bg-gray-50 rounded-lg p-3">
            <GripVertical size={14} className="text-gray-300 mt-2.5 shrink-0" />
            <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
              <input
                type="text"
                value={g.value}
                onChange={e => updateGrade(i, { value: e.target.value, label: e.target.value })}
                placeholder="Value (e.g. DS)"
                className={inputClass}
              />
              <input
                type="number"
                value={g.score}
                onChange={e => updateGrade(i, { score: Number(e.target.value) })}
                placeholder="Score 0–100"
                min={0}
                max={100}
                className={inputClass}
              />
              <input
                type="text"
                value={g.desc}
                onChange={e => updateGrade(i, { desc: e.target.value })}
                placeholder="Description"
                className={`${inputClass} col-span-2`}
              />
            </div>
            <button
              type="button"
              onClick={() => removeGrade(i)}
              className="text-gray-300 hover:text-red-400 mt-2 shrink-0"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addGrade}
          className="flex items-center gap-1.5 text-sm text-amber-600 hover:text-amber-700 font-medium py-1"
        >
          <Plus size={14} /> Add grade
        </button>
      </div>
    );
  };

  // ── Attributes ────────────────────────────────────────────
  const attributesSection = () => {
    function addAttr() {
      const a: SchemaAttribute = { key: '', label: '', type: 'text', required: false };
      onChange({ ...schema, attributes: [...schema.attributes, a] });
    }
    function updateAttr(i: number, patch: Partial<SchemaAttribute>) {
      const attrs = schema.attributes.map((a, idx) => idx === i ? { ...a, ...patch } : a);
      onChange({ ...schema, attributes: attrs });
    }
    function removeAttr(i: number) {
      onChange({ ...schema, attributes: schema.attributes.filter((_, idx) => idx !== i) });
    }

    return (
      <div className="space-y-2">
        {schema.attributes.map((a, i) => (
          <div key={i} className="flex items-start gap-2 bg-gray-50 rounded-lg p-3">
            <GripVertical size={14} className="text-gray-300 mt-2.5 shrink-0" />
            <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
              <input
                type="text"
                value={a.label}
                onChange={e => updateAttr(i, { label: e.target.value, key: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                placeholder="Field label"
                className={inputClass}
              />
              <select
                value={a.type}
                onChange={e => updateAttr(i, { type: e.target.value as SchemaAttribute['type'] })}
                className={inputClass}
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="select">Dropdown</option>
              </select>
              {a.type === 'select' && (
                <input
                  type="text"
                  value={a.options?.join(', ') ?? ''}
                  onChange={e => updateAttr(i, { options: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                  placeholder="Options (comma-separated)"
                  className={`${inputClass} col-span-2`}
                />
              )}
              <label className="flex items-center gap-2 text-xs text-gray-600 col-span-2">
                <input
                  type="checkbox"
                  checked={a.required}
                  onChange={e => updateAttr(i, { required: e.target.checked })}
                  className="accent-amber-500"
                />
                Required field
              </label>
            </div>
            <button
              type="button"
              onClick={() => removeAttr(i)}
              className="text-gray-300 hover:text-red-400 mt-2 shrink-0"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addAttr}
          className="flex items-center gap-1.5 text-sm text-amber-600 hover:text-amber-700 font-medium py-1"
        >
          <Plus size={14} /> Add attribute
        </button>
      </div>
    );
  };

  // ── Photos ────────────────────────────────────────────────
  const photosSection = () => {
    function addAngle() {
      const p: SchemaPhotoAngle = { key: '', label: '', required: false };
      onChange({ ...schema, photo_angles: [...schema.photo_angles, p] });
    }
    function updateAngle(i: number, patch: Partial<SchemaPhotoAngle>) {
      const angles = schema.photo_angles.map((p, idx) => idx === i ? { ...p, ...patch } : p);
      onChange({ ...schema, photo_angles: angles });
    }
    function removeAngle(i: number) {
      onChange({ ...schema, photo_angles: schema.photo_angles.filter((_, idx) => idx !== i) });
    }

    return (
      <div className="space-y-2">
        {schema.photo_angles.map((p, i) => (
          <div key={i} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2.5">
            <GripVertical size={14} className="text-gray-300 shrink-0" />
            <input
              type="text"
              value={p.label}
              onChange={e => updateAngle(i, { label: e.target.value, key: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
              placeholder="Angle label"
              className={`${inputClass} flex-1`}
            />
            <label className="flex items-center gap-1.5 text-xs text-gray-600 shrink-0">
              <input
                type="checkbox"
                checked={p.required}
                onChange={e => updateAngle(i, { required: e.target.checked })}
                className="accent-amber-500"
              />
              Required
            </label>
            <button
              type="button"
              onClick={() => removeAngle(i)}
              className="text-gray-300 hover:text-red-400 shrink-0"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addAngle}
          className="flex items-center gap-1.5 text-sm text-amber-600 hover:text-amber-700 font-medium py-1"
        >
          <Plus size={14} /> Add angle
        </button>
      </div>
    );
  };

  return (
    <div>
      <div className="flex gap-1 mb-4 border-b border-gray-100">
        {sections.map(s => (
          <button
            key={s.key}
            type="button"
            onClick={() => setActiveSection(s.key)}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeSection === s.key
                ? 'border-amber-500 text-amber-700'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {activeSection === 'basics'     && basicsSection()}
      {activeSection === 'grades'     && gradesSection()}
      {activeSection === 'attributes' && attributesSection()}
      {activeSection === 'photos'     && photosSection()}
    </div>
  );
}
