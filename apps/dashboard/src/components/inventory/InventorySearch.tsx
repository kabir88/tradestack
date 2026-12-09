'use client';

import { useRef, useEffect } from 'react';
import { IconSearch, IconX } from '@tabler/icons-react';
import { useSchema } from '@/lib/schema';

interface Props {
  value: string;
  onChange: (v: string) => void;
  focusSignal?: number; // increment to focus
}

export function InventorySearch({ value, onChange, focusSignal }: Props) {
  const schema = useSchema();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSignal) inputRef.current?.focus();
  }, [focusSignal]);

  return (
    <div className="relative w-full">
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400">
        <IconSearch size={16} />
      </div>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Search ${schema.item_name_plural.toLowerCase()}  /`}
        className="w-full border border-gray-200 rounded-xl pl-9 pr-9 py-2.5 text-sm bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706] transition-colors"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
          aria-label="Clear search"
        >
          <IconX size={15} />
        </button>
      )}
    </div>
  );
}
