'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { api, ApiError } from '@/lib/api';
import { setToken, setUser, type StoredUser } from '@/lib/auth';
import AuthShell from '@/components/ui/auth-shell';

interface ExchangeResult {
  accessToken: string;
  refreshToken: string;
}

interface SetPasswordResult {
  token: string;
  user: StoredUser;
}

function ConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [stage, setStage] = useState<'loading' | 'set-password' | 'error'>('loading');
  const [accessToken, setAccessToken] = useState('');
  const [refreshToken, setRefreshToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function extractTokens() {
      const hash = window.location.hash.slice(1);
      if (hash) {
        const params = new URLSearchParams(hash);
        const at = params.get('access_token');
        const rt = params.get('refresh_token');
        if (at && rt) {
          setAccessToken(at);
          setRefreshToken(rt);
          setStage('set-password');
          return;
        }
      }

      const tokenHash = searchParams.get('token_hash');
      if (tokenHash) {
        try {
          const result = await api.post<ExchangeResult>('/auth/exchange-invite', { tokenHash });
          setAccessToken(result.accessToken);
          setRefreshToken(result.refreshToken);
          setStage('set-password');
        } catch {
          setError('This invite link is invalid or has expired. Ask your admin to send a new one.');
          setStage('error');
        }
        return;
      }

      setError('No invite token found. Make sure you clicked the link from your invitation email.');
      setStage('error');
    }

    void extractTokens();
  }, [searchParams]);

  async function handleSetPassword(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError('Passwords do not match'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    setError('');
    setSubmitting(true);
    try {
      const result = await api.post<SetPasswordResult>('/auth/set-password', {
        accessToken,
        refreshToken,
        password,
      });
      setToken(result.token);
      setUser(result.user);
      router.push('/inventory');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (stage === 'loading') {
    return (
      <div className="text-center py-4">
        <div className="w-8 h-8 border-2 border-[#D97706] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-white/50">Verifying your invite…</p>
      </div>
    );
  }

  if (stage === 'error') {
    return (
      <div className="text-center space-y-4">
        <div className="w-12 h-12 bg-red-500/15 rounded-full flex items-center justify-center mx-auto">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-red-500">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-white">Invite link problem</h2>
        <p className="text-sm text-white/50">{error}</p>
        <a href="/login" className="inline-block text-sm text-[#D97706] font-medium hover:underline">
          Go to login
        </a>
      </div>
    );
  }

  return (
    <>
      <h2 className="text-xl font-semibold text-white mb-1">Set your password</h2>
      <p className="text-sm text-white/50 mb-6">
        You&apos;ve been invited to TradeStack. Create a password to activate your account.
      </p>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg px-4 py-3 mb-4">
          {error}
        </div>
      )}

      <form onSubmit={(e) => { void handleSetPassword(e); }} className="space-y-4">
        <div>
          <label htmlFor="cf-1" className="block text-xs font-medium text-white/60 mb-1.5">New password</label>
          <input
            id="cf-1"
type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-[10px] px-3.5 py-3 text-sm text-white outline-none transition-all bg-white/[0.06] border border-white/[0.12] placeholder:text-white/30 focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20"
            placeholder="At least 8 characters"
            autoFocus
          />
        </div>
        <div>
          <label htmlFor="cf-2" className="block text-xs font-medium text-white/60 mb-1.5">Confirm password</label>
          <input
            id="cf-2"
type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full rounded-[10px] px-3.5 py-3 text-sm text-white outline-none transition-all bg-white/[0.06] border border-white/[0.12] placeholder:text-white/30 focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20"
            placeholder="Repeat your password"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-medium rounded-[10px] py-3 text-sm transition-colors"
        >
          {submitting ? 'Activating account…' : 'Activate account'}
        </button>
      </form>
    </>
  );
}

export default function ConfirmPage() {
  return (
    <AuthShell>
      <Suspense fallback={
        <div className="text-center py-4">
          <div className="w-8 h-8 border-2 border-[#D97706] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-white/50">Loading…</p>
        </div>
      }>
        <ConfirmContent />
      </Suspense>
    </AuthShell>
  );
}
