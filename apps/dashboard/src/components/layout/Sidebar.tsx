'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  IconBox,
  IconPackages,
  IconReceipt,
  IconUsers,
  IconChartBar,
  IconSettings,
  IconSparkles,
  IconCashRegister,
} from '@tabler/icons-react';
import { getUser } from '@/lib/auth';
import { PERM, hasPermission } from '@tradestack/types';
import type { Permission } from '@tradestack/types';

const NAV: Array<{ href: string; label: string; icon: React.ElementType; perm: Permission | null; mobile?: false }> = [
  { href: '/sell',      label: 'Sell',      icon: IconCashRegister, perm: PERM.ORDERS_CONFIRM },
  { href: '/products',  label: 'Products',  icon: IconPackages, perm: PERM.INVENTORY_READ },
  { href: '/inventory', label: 'Inventory', icon: IconBox,      perm: PERM.INVENTORY_READ },
  { href: '/assistant', label: 'Assistant', icon: IconSparkles, perm: PERM.INVENTORY_READ, mobile: false },
  { href: '/orders',    label: 'Orders',    icon: IconReceipt,  perm: PERM.ORDERS_READ },
  { href: '/buyers',    label: 'Customers', icon: IconUsers,    perm: PERM.BUYERS_READ },
  { href: '/analytics', label: 'Analytics', icon: IconChartBar, perm: PERM.ANALYTICS_READ },
  { href: '/settings',  label: 'Settings',  icon: IconSettings, perm: PERM.SETTINGS_READ },
];

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();
}

export function Sidebar() {
  const pathname = usePathname();
  const user = getUser();

  const visibleNav = NAV.filter(({ perm }) => {
    if (!perm) return true;
    if (!user) return false;
    if (user.role === 'WHOLESALER') return true;
    return hasPermission(user.permissions, perm);
  });

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-[220px] shrink-0 bg-[#1A1A1A] flex-col min-h-screen">
        {/* Logo */}
        <div className="flex items-center px-5 h-14 border-b border-white/10">
          <img src="/logo-icon-dark.svg" alt="TradeStack" style={{ height: 28, width: 'auto' }} />
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {visibleNav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#D97706] text-white'
                    : 'text-white/50 hover:text-white/85 hover:bg-white/5'
                }`}
              >
                <Icon size={18} className="shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        {user && (
          <div className="px-3 py-4 border-t border-white/10">
            <div className="flex items-center gap-3 px-2">
              <div className="w-8 h-8 rounded-full bg-[#D97706] flex items-center justify-center shrink-0">
                <span className="text-white text-xs font-bold">{getInitials(user.name)}</span>
              </div>
              <div className="min-w-0">
                <p className="text-white text-sm font-medium truncate leading-tight">{user.name}</p>
                <p className="text-white/40 text-xs truncate leading-tight">{user.tenantName}</p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 flex items-center justify-around h-16">
        {visibleNav.filter((n) => n.mobile !== false).map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] px-2 py-2 text-[10px] font-medium transition-colors ${
                active ? 'text-[#D97706]' : 'text-gray-400'
              }`}
            >
              <Icon size={22} className="shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
