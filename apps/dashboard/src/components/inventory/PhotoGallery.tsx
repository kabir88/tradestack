'use client';

import { useState } from 'react';
import Image from 'next/image';
import { MdShield, MdChevronLeft, MdChevronRight } from 'react-icons/md';
import type { PairPhoto } from '@/lib/types';

export function PhotoGallery({ photos }: { photos: PairPhoto[] }) {
  const [active, setActive] = useState(0);

  if (!photos.length) {
    return (
      <div className="aspect-square bg-gray-100 rounded-xl flex flex-col items-center justify-center text-gray-400">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-10 h-10 mb-2 text-gray-300"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
        <p className="text-sm">No photos yet</p>
      </div>
    );
  }

  const current = photos[active]!;

  return (
    <div>
      {/* Main image */}
      <div className="relative aspect-square bg-gray-100 rounded-xl overflow-hidden mb-3">
        <Image
          src={current.url}
          alt={current.angle}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 100vw, 480px"
          priority={active === 0}
        />

        {current.isAuthPhoto && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-emerald-600 text-white text-xs font-medium px-2.5 py-1 rounded-full">
            <MdShield className="text-sm" />
            Auth photo
          </div>
        )}

        <div className="absolute top-3 right-3 bg-black/50 text-white text-xs px-2 py-1 rounded-full">
          {current.angle.replace('_', ' ')}
        </div>

        {photos.length > 1 && (
          <>
            <button
              onClick={() => setActive((a) => (a - 1 + photos.length) % photos.length)}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/80 hover:bg-white rounded-full flex items-center justify-center shadow transition-colors"
            >
              <MdChevronLeft className="text-gray-700 text-lg" />
            </button>
            <button
              onClick={() => setActive((a) => (a + 1) % photos.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/80 hover:bg-white rounded-full flex items-center justify-center shadow transition-colors"
            >
              <MdChevronRight className="text-gray-700 text-lg" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {photos.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {photos.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setActive(i)}
              className={`relative w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors ${
                i === active ? 'border-brand-500' : 'border-transparent hover:border-gray-300'
              }`}
            >
              <Image src={p.url} alt={p.angle} fill className="object-cover" sizes="56px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
