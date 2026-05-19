'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { motion } from 'motion/react';
import { api, ApiError } from '@/lib/api';
import { setToken, setUser, type StoredUser } from '@/lib/auth';
import BeamsBackground from '@/components/ui/beams-background';

interface InviteInfo {
  email: string;
  businessName: string;
}

interface ExchangeResult {
  accessToken: string;
  refreshToken: string;
}

interface SetPasswordResult {
  token: string;
  user: StoredUser;
}

export default function InvitePage() {
  const router = useRouter();
  const params = useParams();
  const inviteToken = typeof params.token === 'string' ? params.token : '';

  const [stage, setStage] = useState<'loading' | 'set-password' | 'error'>('loading');
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadInvite() {
      if (!inviteToken) {
        setError('Invalid invite link.');
        setStage('error');
        return;
      }
      try {
        const info = await api.get<InviteInfo>(`/auth/invite-info?token=${encodeURIComponent(inviteToken)}`);
        setInviteInfo(info);
        setStage('set-password');
      } catch {
        setError('This invitation has expired or is invalid. Ask your admin to send a new one.');
        setStage('error');
      }
    }
    void loadInvite();
  }, [inviteToken]);

  async function handleAccept(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError('Passwords do not match'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    setError('');
    setSubmitting(true);
    try {
      const exchanged = await api.post<ExchangeResult>('/auth/exchange-invite', { tokenHash: inviteToken });
      const result = await api.post<SetPasswordResult>('/auth/set-password', {
        accessToken: exchanged.accessToken,
        refreshToken: exchanged.refreshToken,
        password,
      });
      setToken(result.token);
      setUser(result.user);
      router.push('/inventory');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
      setSubmitting(false);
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
          <div className="w-10 h-10 bg-[#D97706] rounded-xl flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
              <path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/>
              <path d="M8 9V7a3 3 0 0 1 6 0v2"/>
            </svg>
          </div>
        </div>

        {stage === 'loading' && (
          <div className="text-center py-4">
            <div className="w-8 h-8 border-2 border-[#D97706] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-white/40">Verifying invitation…</p>
          </div>
        )}

        {stage === 'error' && (
          <div className="text-center space-y-4">
            <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto" style={{ background: 'rgba(217,119,6,0.12)' }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-white">Invitation expired</h2>
            <p className="text-sm text-white/40 leading-relaxed">{error}</p>
            <a href="/login" className="inline-block text-sm text-[#D97706] font-medium hover:text-[#F59E0B] transition-colors">
              Back to sign in
            </a>
          </div>
        )}

        {stage === 'set-password' && (
          <>
            <h2 className="text-xl font-semibold text-white mb-1 text-center">Accept invitation</h2>
            {inviteInfo && (
              <p className="text-sm text-white/40 mb-4 text-center">
                Joining <span className="text-white/70 font-medium">{inviteInfo.businessName}</span>
              </p>
            )}
            {inviteInfo && (
              <div
                className="flex items-center justify-center gap-2 rounded-full px-4 py-2 mb-6 mx-auto w-fit"
                style={{ background: 'rgba(217,119,6,0.1)', border: '0.5px solid rgba(217,119,6,0.25)' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 shrink-0">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
                <span className="text-xs text-[#D97706] font-medium">{inviteInfo.email}</span>
              </div>
            )}

            {error && (
              <div className="rounded-lg px-4 py-3 mb-5 text-sm text-red-300" style={{ background: 'rgba(239,68,68,0.12)', border: '0.5px solid rgba(239,68,68,0.3)' }}>
                {error}
              </div>
            )}

            <form onSubmit={(e) => { void handleAccept(e); }} className="space-y-4">
              <div>
                <label className={labelClass}>New password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoFocus
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Confirm password</label>
                <input
                  type="password"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat your password"
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-medium rounded-[10px] py-3 text-sm transition-colors mt-1"
              >
                {submitting ? 'Accepting…' : 'Accept invitation'}
              </button>
            </form>

            <div className="mt-6 pt-5" style={{ borderTop: '0.5px solid rgba(255,255,255,0.08)' }}>
              <p className="text-sm text-center text-white/40">
                Already have an account?{' '}
                <a href="/login" className="text-[#D97706] font-medium hover:text-[#F59E0B] transition-colors">
                  Sign in
                </a>
              </p>
            </div>
          </>
        )}
      </motion.div>
    </BeamsBackground>
  );
}
