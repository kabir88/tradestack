'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  MdInventory,
  MdPeople,
  MdReceipt,
  MdBarChart,
  MdSettings,
} from 'react-icons/md';

const NAV = [
  { href: '/inventory', label: 'Inventory', icon: MdInventory },
  { href: '/orders', label: 'Orders', icon: MdReceipt },
  { href: '/buyers', label: 'Buyers', icon: MdPeople },
  { href: '/analytics', label: 'Analytics', icon: MdBarChart },
  { href: '/settings', label: 'Settings', icon: MdSettings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-60 shrink-0 bg-brand-950 flex flex-col min-h-screen">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-white/10">
        <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center">
          <span className="text-white text-xs font-bold">KV</span>
        </div>
        <span className="text-white font-semibold text-sm tracking-wide">KicksVault</span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-brand-700 text-white'
                  : 'text-brand-200 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="text-lg shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-white/10">
        <p className="text-brand-400 text-xs px-3">v0.1.0</p>
      </div>
    </aside>
  );
}
