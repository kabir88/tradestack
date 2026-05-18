'use client';

import { useRouter } from 'next/navigation';
import { clearAuth, getUser } from '@/lib/auth';
import { getPresetLabel } from '@/lib/permissions';

interface TopbarProps {
  title: string;
}

export function Topbar({ title }: TopbarProps) {
  const router = useRouter();
  const user = getUser();
  const isStaff = user?.role === 'STAFF';
  const presetLabel = isStaff ? getPresetLabel(user?.permissions ?? []) : null;

  function handleLogout() {
    clearAuth();
    router.push('/login');
  }

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0">
      <h1 className="text-base font-medium text-[#111827]">{title}</h1>
      <div className="flex items-center gap-4">
        {user && (
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-sm text-gray-500">
              {isStaff ? `${user.tenantName} — Staff` : `${user.name} · ${user.tenantName}`}
            </span>
            {isStaff && presetLabel && (
              <span className="text-xs font-medium bg-amber-100 text-amber-800 rounded-full px-2 py-0.5 capitalize">
                {presetLabel}
              </span>
            )}
          </div>
        )}
        <button
          onClick={handleLogout}
          className="text-sm font-medium text-[#D97706] border border-[#FCD34D] px-3 py-1.5 rounded-md hover:bg-amber-50 transition-colors"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
