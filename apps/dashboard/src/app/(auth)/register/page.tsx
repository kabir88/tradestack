'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { setToken, setUser, type StoredUser } from '@/lib/auth';
import BeamsBackground from '@/components/ui/beams-background';
import SchemaEditor from '@/components/ui/schema-editor';
import type { ProductSchema } from '@tradestack/types';
import { SCHEMA_PRESETS, SCHEMA_PRESET_META, COUNTRIES, guessCountry } from '@tradestack/types';

interface RegisterResponse {
  token: string;
  user: StoredUser;
}

type PresetKey = keyof typeof SCHEMA_PRESETS;

// Step indicator
function StepDots({ step }: { step: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-7">
      {[1, 2, 3].map(n => (
        <div
          key={n}
          className={`rounded-full transition-all ${
            n === step ? 'w-6 h-1.5 bg-[#D97706]' : n < step ? 'w-1.5 h-1.5 bg-[#D97706]/60' : 'w-1.5 h-1.5 bg-white/20'
          }`}
        />
      ))}
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 1 fields
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', password: '', tenantName: '', tenantSlug: '',
  });
  const [country, setCountry] = useState(() => guessCountry());

  // Step 2 — preset selection
  const [selectedPreset, setSelectedPreset] = useState<PresetKey>('general');

  // Step 3 — schema customisation
  const [schema, setSchema] = useState<ProductSchema>(SCHEMA_PRESETS.general);

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));
  }

  function slugify(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const name = e.target.value;
    setForm(prev => ({
      ...prev,
      tenantName: name,
      tenantSlug: prev.tenantSlug === slugify(prev.tenantName) ? slugify(name) : prev.tenantSlug,
    }));
  }

  function handlePresetSelect(key: PresetKey) {
    setSelectedPreset(key);
    setSchema(SCHEMA_PRESETS[key]);
  }

  function goNext(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  }

  function goBack() {
    setError('');
    setStep(prev => prev - 1);
  }

  function schemaProblem(s: ProductSchema): string | null {
    if (!s.item_name.trim()) return 'Add an item name (singular) under Names, e.g. "Item".';
    if (!s.item_name_plural.trim()) return 'Add an item name (plural) under Names, e.g. "Items".';
    if (!s.variant_name.trim()) return 'Add a variant name (singular) under Names, e.g. "Model".';
    if (!s.variant_name_plural.trim()) return 'Add a variant name (plural) under Names, e.g. "Models".';
    if (s.condition_grades.length === 0) return 'Add at least one condition grade.';
    if (s.condition_grades.some(g => !g.label.trim())) return 'Every condition grade needs a name.';
    if (s.attributes.some(a => !a.label.trim())) return 'Every attribute needs a name.';
    if (s.photo_angles.some(p => !p.label.trim())) return 'Every photo angle needs a name.';
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const problem = schemaProblem(schema);
    if (problem) {
      setError(problem);
      return;
    }
    setLoading(true);
    try {
      const data = await api.post<RegisterResponse>('/auth/register-tenant', {
        businessName: form.tenantName,
        slug: form.tenantSlug,
        ownerName: `${form.firstName} ${form.lastName}`.trim(),
        email: form.email,
        password: form.password,
        productSchema: schema,
        country,
      });
      setToken(data.token);
      setUser({ ...data.user, productSchema: schema });
      router.push('/inventory');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const inputClass = 'w-full rounded-[10px] px-3.5 py-3 text-sm text-white outline-none transition-all bg-white/[0.06] border border-white/[0.12] placeholder:text-white/30 focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20';
  const labelClass = 'block text-xs font-medium text-white/60 mb-1.5';

  return (
    <BeamsBackground>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-[460px]"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '0.5px solid rgba(217,119,6,0.3)',
          backdropFilter: 'blur(24px)',
          borderRadius: '16px',
          padding: '40px 36px',
        }}
      >
        {/* Logo */}
        <div className="flex justify-center mb-5">
          <img src="/logo-icon-dark.svg" alt="TradeStack" style={{ height: 36, width: 'auto' }} />
        </div>

        <StepDots step={step} />

        {error && (
          <div className="rounded-lg px-4 py-3 mb-5 text-sm text-red-300" style={{ background: 'rgba(239,68,68,0.12)', border: '0.5px solid rgba(239,68,68,0.3)' }}>
            {error}
          </div>
        )}

        <AnimatePresence mode="wait">

          {/* ── Step 1: Business info ─────────────────────── */}
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
              <h2 className="text-xl font-semibold text-white mb-1 text-center">Create your account</h2>
              <p className="text-sm text-white/40 mb-7 text-center">Set up your wholesale business</p>

              <form onSubmit={goNext} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-first-name" className={labelClass}>First name</label>
                    <input id="reg-first-name" type="text" required value={form.firstName} onChange={set('firstName')} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="reg-last-name" className={labelClass}>Last name</label>
                    <input id="reg-last-name" type="text" required value={form.lastName} onChange={set('lastName')} className={inputClass} />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-business-name" className={labelClass}>Business name</label>
                  <input id="reg-business-name"
                    type="text" required value={form.tenantName}
                    onChange={handleNameChange}
                    placeholder="Acme Trading Co."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="reg-country" className={labelClass}>Country</label>
                  <select id="reg-country" value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass}>
                    {COUNTRIES.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                      <option key={c.code} value={c.code} className="text-gray-900">{c.name}</option>
                    ))}
                  </select>
                  <p className="text-xs text-white/30 mt-1.5">Sets your currency, time zone and phone format. You can change these later.</p>
                </div>

                <div>
                  <label htmlFor="reg-slug" className={labelClass}>Store URL</label>
                  <div
                    className="flex items-center rounded-[10px] overflow-hidden transition-all border border-white/[0.12] focus-within:border-[#D97706] focus-within:ring-2 focus-within:ring-[#D97706]/20"
                    style={{ background: 'rgba(255,255,255,0.06)' }}
                  >
                    <span className="px-3 py-3 text-white/30 text-sm border-r border-white/[0.12] select-none whitespace-nowrap">
                      tradestack.co/
                    </span>
                    <input id="reg-slug"
                      type="text" required pattern="[a-z0-9\-]+"
                      value={form.tenantSlug} onChange={set('tenantSlug')}
                      placeholder="acme-trading"
                      className="flex-1 px-3 py-3 text-sm text-white bg-transparent outline-none placeholder:text-white/30"
                    />
                  </div>
                  <p className="text-xs text-white/30 mt-1.5">Lowercase letters, numbers and hyphens only</p>
                </div>

                <div>
                  <label htmlFor="reg-email" className={labelClass}>Email</label>
                  <input id="reg-email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} placeholder="you@example.com" className={inputClass} />
                </div>

                <div>
                  <label htmlFor="reg-password" className={labelClass}>Password</label>
                  <input id="reg-password" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={set('password')} placeholder="Min 8 characters" className={inputClass} />
                </div>

                <button type="submit" className="w-full bg-[#D97706] hover:bg-[#B45309] text-white font-medium rounded-[10px] py-3 text-sm transition-colors flex items-center justify-center gap-2 mt-1">
                  Next <ChevronRight size={15} />
                </button>
              </form>

              <div className="mt-6 pt-5" style={{ borderTop: '0.5px solid rgba(255,255,255,0.08)' }}>
                <p className="text-sm text-center text-white/40">
                  Already have an account?{' '}
                  <Link href="/login" className="text-[#D97706] font-medium hover:text-[#F59E0B] transition-colors">Sign in</Link>
                </p>
              </div>
            </motion.div>
          )}

          {/* ── Step 2: Category preset ───────────────────── */}
          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
              <h2 className="text-xl font-semibold text-white mb-1 text-center">What do you sell?</h2>
              <p className="text-sm text-white/40 mb-6 text-center">Pick a preset — you can customise everything next.</p>

              <form onSubmit={goNext}>
                <div className="grid grid-cols-2 gap-2.5 mb-6">
                  {(Object.keys(SCHEMA_PRESETS) as PresetKey[]).map(key => {
                    const meta = SCHEMA_PRESET_META[key];
                    const selected = selectedPreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handlePresetSelect(key)}
                        className={`relative rounded-xl p-3.5 text-left transition-all ${
                          selected
                            ? 'border-[#D97706] bg-[#D97706]/10'
                            : 'border-white/[0.12] bg-white/[0.04] hover:border-white/30'
                        }`}
                        style={{ border: `0.5px solid ${selected ? '#D97706' : 'rgba(255,255,255,0.12)'}` }}
                      >
                        {selected && (
                          <span className="absolute top-2 right-2 w-4 h-4 bg-[#D97706] rounded-full flex items-center justify-center">
                            <Check size={10} className="text-white" strokeWidth={3} />
                          </span>
                        )}
                        <p className="text-sm font-medium text-white mb-0.5">{meta.label}</p>
                        <p className="text-xs text-white/40 leading-relaxed">{meta.description}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-3">
                  <button type="button" onClick={goBack} className="flex items-center gap-1.5 px-4 py-3 rounded-[10px] text-sm font-medium text-white/60 hover:text-white transition-colors" style={{ background: 'rgba(255,255,255,0.06)', border: '0.5px solid rgba(255,255,255,0.12)' }}>
                    <ChevronLeft size={15} /> Back
                  </button>
                  <button type="submit" className="flex-1 bg-[#D97706] hover:bg-[#B45309] text-white font-medium rounded-[10px] py-3 text-sm transition-colors flex items-center justify-center gap-2">
                    Customise <ChevronRight size={15} />
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ── Step 3: Schema customiser ─────────────────── */}
          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
              <h2 className="text-xl font-semibold text-white mb-1 text-center">Customise your schema</h2>
              <p className="text-sm text-white/40 mb-5 text-center">Fine-tune fields, grades, and photos. You can edit this any time in settings.</p>

              <div
                className="rounded-xl p-4 mb-5 overflow-y-auto"
                style={{ background: 'rgba(255,255,255,0.04)', border: '0.5px solid rgba(255,255,255,0.10)', maxHeight: '340px' }}
              >
                <SchemaEditor schema={schema} onChange={setSchema} compact />
              </div>

              <form onSubmit={(e) => { void handleSubmit(e); }}>
                <div className="flex gap-3">
                  <button type="button" onClick={goBack} className="flex items-center gap-1.5 px-4 py-3 rounded-[10px] text-sm font-medium text-white/60 hover:text-white transition-colors" style={{ background: 'rgba(255,255,255,0.06)', border: '0.5px solid rgba(255,255,255,0.12)' }}>
                    <ChevronLeft size={15} /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-medium rounded-[10px] py-3 text-sm transition-colors"
                  >
                    {loading ? 'Creating account…' : 'Create account'}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

        </AnimatePresence>
      </motion.div>
    </BeamsBackground>
  );
}
