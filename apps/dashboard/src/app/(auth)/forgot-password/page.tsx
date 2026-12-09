'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import AuthShell from '@/components/ui/auth-shell';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthShell>
        <div className="text-center space-y-4">
          <div className="w-12 h-12 bg-[#D97706]/15 rounded-full flex items-center justify-center mx-auto">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-[#D97706]">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-white">Check your email</h2>
          <p className="text-sm text-white/50 leading-relaxed">
            If <strong className="text-white/80">{email}</strong> is registered, a reset link is on its way.
            Check your inbox — it expires in 1 hour.
          </p>
          <Link href="/login" className="inline-block text-sm text-[#D97706] font-medium hover:underline mt-2">
            Back to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h2 className="text-xl font-semibold text-white mb-1">Forgot your password?</h2>
      <p className="text-sm text-white/50 mb-6">
        Enter your email and we&apos;ll send a reset link.
      </p>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg px-4 py-3 mb-4">
          {error}
        </div>
      )}

      <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-4">
        <div>
          <label htmlFor="fp-1" className="block text-xs font-medium text-white/60 mb-1.5">Email</label>
          <input
            id="fp-1"
type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-[10px] px-3.5 py-3 text-sm text-white outline-none transition-all bg-white/[0.06] border border-white/[0.12] placeholder:text-white/30 focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20"
            placeholder="you@example.com"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-medium rounded-[10px] py-3 text-sm transition-colors"
        >
          {loading ? 'Sending…' : 'Send reset link'}
        </button>
      </form>

      <p className="text-sm text-center text-white/50 mt-6">
        <Link href="/login" className="text-[#D97706] font-medium hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
