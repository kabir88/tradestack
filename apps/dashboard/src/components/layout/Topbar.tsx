'use client';

import { useRouter } from 'next/navigation';
import { clearAuth, getUser } from '@/lib/auth';

interface TopbarProps {
  title: string;
}

export function Topbar({ title }: TopbarProps) {
  const router = useRouter();
  const user = getUser();

  function handleLogout() {
    clearAuth();
    router.push('/login');
  }

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0">
      <h1 className="text-base font-medium text-[#111827]">{title}</h1>
      <div className="flex items-center gap-4">
        {user && (
          <span className="hidden sm:block text-sm text-gray-500">
            {user.name} · {user.tenantName}
          </span>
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
