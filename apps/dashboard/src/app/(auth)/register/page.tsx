'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { api, ApiError } from '@/lib/api';
import { setToken, setUser, type StoredUser } from '@/lib/auth';
import BeamsBackground from '@/components/ui/beams-background';

interface RegisterResponse {
  token: string;
  user: StoredUser;
}

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    tenantName: '',
    tenantSlug: '',
  });

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  function slugify(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const name = e.target.value;
    setForm((prev) => ({
      ...prev,
      tenantName: name,
      tenantSlug: prev.tenantSlug === slugify(prev.tenantName) ? slugify(name) : prev.tenantSlug,
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.post<RegisterResponse>('/auth/register-tenant', {
        businessName: form.tenantName,
        slug: form.tenantSlug,
        ownerName: `${form.firstName} ${form.lastName}`.trim(),
        email: form.email,
        password: form.password,
      });
      setToken(data.token);
      setUser(data.user);
      router.push('/inventory');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed');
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
        className="w-full max-w-[400px]"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '0.5px solid rgba(217,119,6,0.3)',
          backdropFilter: 'blur(24px)',
          borderRadius: '16px',
          padding: '40px 36px',
        }}
      >
        {/* Logo */}
        <div className="flex justify-center mb-7">
          <div className="w-10 h-10 bg-[#D97706] rounded-xl flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
              <path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/>
              <path d="M8 9V7a3 3 0 0 1 6 0v2"/>
            </svg>
          </div>
        </div>

        <h2 className="text-xl font-semibold text-white mb-1 text-center">Create your vault</h2>
        <p className="text-sm text-white/40 mb-7 text-center">Set up your wholesale business</p>

        {error && (
          <div className="rounded-lg px-4 py-3 mb-5 text-sm text-red-300" style={{ background: 'rgba(239,68,68,0.12)', border: '0.5px solid rgba(239,68,68,0.3)' }}>
            {error}
          </div>
        )}

        <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>First name</label>
              <input type="text" required value={form.firstName} onChange={set('firstName')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Last name</label>
              <input type="text" required value={form.lastName} onChange={set('lastName')} className={inputClass} />
            </div>
          </div>

          <div>
            <label className={labelClass}>Business name</label>
            <input
              type="text"
              required
              value={form.tenantName}
              onChange={handleNameChange}
              placeholder="Lagos Kicks Co."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Vault URL slug</label>
            <div
              className="flex items-center rounded-[10px] overflow-hidden transition-all border border-white/[0.12] focus-within:border-[#D97706] focus-within:ring-2 focus-within:ring-[#D97706]/20"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            >
              <span className="px-3 py-3 text-white/30 text-sm border-r border-white/[0.12] select-none whitespace-nowrap">
                kicksvault.co/
              </span>
              <input
                type="text"
                required
                pattern="[a-z0-9\-]+"
                value={form.tenantSlug}
                onChange={set('tenantSlug')}
                placeholder="lagos-kicks"
                className="flex-1 px-3 py-3 text-sm text-white bg-transparent outline-none placeholder:text-white/30"
              />
            </div>
            <p className="text-xs text-white/30 mt-1.5">Lowercase letters, numbers and hyphens only</p>
          </div>

          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={set('email')}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={set('password')}
              placeholder="Min 8 characters"
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-medium rounded-[10px] py-3 text-sm transition-colors mt-1"
          >
            {loading ? 'Creating vault…' : 'Create vault'}
          </button>
        </form>

        <div className="mt-6 pt-5" style={{ borderTop: '0.5px solid rgba(255,255,255,0.08)' }}>
          <p className="text-sm text-center text-white/40">
            Already have a vault?{' '}
            <Link href="/login" className="text-[#D97706] font-medium hover:text-[#F59E0B] transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </motion.div>
    </BeamsBackground>
  );
}
