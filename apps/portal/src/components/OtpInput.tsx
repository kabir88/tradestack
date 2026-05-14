'use client';

import { useRef, type KeyboardEvent, type ClipboardEvent, type ChangeEvent } from 'react';

interface Props {
  length?: number;
  value: string;
  onChange: (val: string) => void;
}

export function OtpInput({ length = 6, value, onChange }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.split('').concat(Array(length).fill('')).slice(0, length);

  function update(idx: number, char: string) {
    const next = [...digits];
    next[idx] = char.slice(-1);
    onChange(next.join(''));
    if (char && idx < length - 1) refs.current[idx + 1]?.focus();
  }

  function handleKey(idx: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    onChange(pasted.padEnd(length, '').slice(0, length));
    refs.current[Math.min(pasted.length, length - 1)]?.focus();
  }

  return (
    <div className="flex gap-3 justify-center">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d}
          onChange={(e: ChangeEvent<HTMLInputElement>) => update(i, e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => handleKey(i, e)}
          onPaste={handlePaste}
          className="w-12 h-14 text-center text-xl font-bold border-2 border-gray-200 rounded-xl focus:border-gray-900 focus:outline-none transition-colors bg-gray-50"
        />
      ))}
    </div>
  );
}
