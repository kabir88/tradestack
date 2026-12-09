'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { api, ApiError } from '@/lib/api';
import { setToken, setUser, type StoredUser } from '@/lib/auth';
import BeamsBackground from '@/components/ui/beams-background';

interface LoginResponse {
  token: string;
  user: StoredUser;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.post<LoginResponse>('/auth/login', { email, password });
      setToken(data.token);
      setUser(data.user);
      router.push('/inventory');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <BeamsBackground>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-[360px]"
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
          <img src="/logo-icon-dark.svg" alt="TradeStack" style={{ height: 36, width: 'auto' }} />
        </div>

        <h2 className="text-xl font-semibold text-white mb-1 text-center">Welcome back</h2>
        <p className="text-sm text-white/40 mb-7 text-center">Sign in to your account</p>

        {error && (
          <div className="rounded-lg px-4 py-3 mb-5 text-sm text-red-300" style={{ background: 'rgba(239,68,68,0.12)', border: '0.5px solid rgba(239,68,68,0.3)' }}>
            {error}
          </div>
        )}

        <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-white/60 mb-1.5">Email</label>
            <input
              id="login-email"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-[10px] px-3.5 py-3 text-sm text-white outline-none transition-all bg-white/[0.06] border border-white/[0.12] placeholder:text-white/30 focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-xs font-medium text-white/60">Password</label>
              <Link href="/forgot-password" className="text-xs text-[#D97706] hover:text-[#F59E0B] transition-colors">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              autoComplete="current-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-[10px] px-3.5 py-3 text-sm text-white outline-none transition-all bg-white/[0.06] border border-white/[0.12] placeholder:text-white/30 focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-medium rounded-[10px] py-3 text-sm transition-colors mt-1"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 pt-5" style={{ borderTop: '0.5px solid rgba(255,255,255,0.08)' }}>
          <p className="text-sm text-center text-white/40">
            New to TradeStack?{' '}
            <Link href="/register" className="text-[#D97706] font-medium hover:text-[#F59E0B] transition-colors">
              Create an account →
            </Link>
          </p>
        </div>
      </motion.div>
    </BeamsBackground>
  );
}
