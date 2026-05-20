import Link from 'next/link';
import Image from 'next/image';
import { MdVerified } from 'react-icons/md';
import { ConditionBadge } from './ConditionBadge';
import type { CataloguePair } from '@/lib/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

interface Props {
  pair: CataloguePair;
  tenantSlug: string;
  isSneakerMode?: boolean;
}

export function PairCard({ pair, tenantSlug, isSneakerMode = true }: Props) {
  const cover = pair.photos.find((p) => p.isAuthPhoto) ?? pair.photos[0];
  const brand = pair.colorway.model.brand.name;
  const model = pair.colorway.model.name;

  return (
    <Link
      href={`/pair/${pair.id}?tenant=${tenantSlug}`}
      className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm active:scale-[0.98] transition-transform"
    >
      {/* Photo */}
      <div className="relative aspect-square bg-gray-50">
        {cover ? (
          <Image
            src={cover.url}
            alt={pair.colorway.name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width: 640px) 50vw, 33vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-10 h-10 text-gray-300"><path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/><path d="M8 9V7a3 3 0 0 1 6 0v2"/></svg>
          </div>
        )}
        {pair.isAuthenticated && (
          <div className="absolute top-2 left-2 bg-emerald-500 text-white rounded-full p-1">
            <MdVerified className="text-sm" />
          </div>
        )}
        <div className="absolute top-2 right-2">
          <ConditionBadge grade={pair.conditionGrade} score={pair.conditionScore} />
        </div>
      </div>

      {/* Info */}
      <div className="p-3 flex flex-col gap-1">
        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">{brand}</p>
        <p className="text-sm font-bold text-gray-900 leading-tight line-clamp-1">{model}</p>
        <p className="text-xs text-gray-500 line-clamp-1">{pair.colorway.name}</p>
        <div className="flex items-center justify-between mt-1">
          {isSneakerMode && <span className="text-xs text-gray-500">US {pair.sizeUs}</span>}
          <span className="text-sm font-bold text-gray-900">{formatNGN(pair.askingPrice)}</span>
        </div>
      </div>
    </Link>
  );
}
