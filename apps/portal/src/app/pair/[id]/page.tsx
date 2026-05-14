'use client';

import { Suspense, use, useState, useEffect } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { MdVerified, MdShield, MdChevronLeft, MdChevronRight } from 'react-icons/md';
import Link from 'next/link';
import { apiFetch, ApiError } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { ConditionBadge } from '@/components/ConditionBadge';
import { StorefrontHeader } from '@/components/StorefrontHeader';
import type { CataloguePairDetail, TenantPublic } from '@/lib/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

interface PageProps {
  params: Promise<{ id: string }>;
}

function PairDetailContent({ params }: PageProps) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const tenantSlug = searchParams.get('tenant') ?? '';

  const [pair, setPair] = useState<CataloguePairDetail | null>(null);
  const [tenant, setTenant] = useState<TenantPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activePhoto, setActivePhoto] = useState(0);
  const [added, setAdded] = useState(false);

  const { add, contains } = useCart();

  useEffect(() => {
    if (!tenantSlug) { setLoading(false); setError('Store not found'); return; }

    apiFetch<{ tenant: TenantPublic; } & CataloguePairDetail>(`/catalogue/${tenantSlug}/pairs/${id}`)
      .then((data) => {
        const { tenant: t, ...p } = data;
        setTenant(t);
        setPair(p as CataloguePairDetail);
        setAdded(contains(id));
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load pair');
      })
      .finally(() => setLoading(false));
  }, [id, tenantSlug, contains]);

  function handleAddToCart() {
    if (!pair || !tenant) return;
    const cover = pair.photos.find((p) => p.isAuthPhoto) ?? pair.photos[0];
    add({
      pairId: pair.id,
      internalRef: pair.internalRef,
      name: `${pair.colorway.model.brand.name} ${pair.colorway.model.name} — ${pair.colorway.name}`,
      sizeUs: pair.sizeUs,
      askingPrice: pair.askingPrice,
      photoUrl: cover?.url ?? null,
    });
    setAdded(true);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-2xl mx-auto px-4 py-6 animate-pulse space-y-4">
          <div className="aspect-square bg-gray-100 rounded-2xl" />
          <div className="h-6 bg-gray-100 rounded w-3/4" />
          <div className="h-4 bg-gray-100 rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (error || !pair || !tenant) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 text-center">
        <div>
          <p className="text-4xl mb-3">😕</p>
          <p className="text-gray-600">{error || 'Pair not found'}</p>
          <Link href={`/?tenant=${tenantSlug}`} className="mt-4 inline-block text-sm text-gray-900 underline">Back to catalogue</Link>
        </div>
      </div>
    );
  }

  const photos = pair.photos;

  return (
    <div className="min-h-screen bg-white">
      <StorefrontHeader tenantName={tenant.name} tenantSlug={tenant.slug} />

      <main className="max-w-2xl mx-auto">
        {/* Photo gallery */}
        <div className="relative aspect-square bg-gray-50">
          {photos.length ? (
            <>
              <Image
                src={photos[activePhoto]!.url}
                alt={pair.colorway.name}
                fill
                className="object-cover"
                sizes="(max-width: 672px) 100vw, 672px"
                priority
              />
              {photos[activePhoto]?.isAuthPhoto && (
                <div className="absolute top-4 left-4 flex items-center gap-1.5 bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full">
                  <MdShield className="text-sm" /> Auth photo
                </div>
              )}
              {photos.length > 1 && (
                <>
                  <button
                    onClick={() => setActivePhoto((a) => (a - 1 + photos.length) % photos.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/80 rounded-full flex items-center justify-center shadow"
                  >
                    <MdChevronLeft className="text-gray-700 text-xl" />
                  </button>
                  <button
                    onClick={() => setActivePhoto((a) => (a + 1) % photos.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/80 rounded-full flex items-center justify-center shadow"
                  >
                    <MdChevronRight className="text-gray-700 text-xl" />
                  </button>
                  {/* Dots */}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {photos.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setActivePhoto(i)}
                        className={`w-1.5 h-1.5 rounded-full transition-colors ${i === activePhoto ? 'bg-white' : 'bg-white/50'}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-7xl">👟</div>
          )}
        </div>

        {/* Thumbnail strip */}
        {photos.length > 1 && (
          <div className="flex gap-2 px-4 py-3 overflow-x-auto">
            {photos.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setActivePhoto(i)}
                className={`relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-colors ${i === activePhoto ? 'border-gray-900' : 'border-transparent'}`}
              >
                <Image src={p.url} alt="" fill className="object-cover" sizes="56px" />
              </button>
            ))}
          </div>
        )}

        {/* Details */}
        <div className="px-4 pb-32">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">
                {pair.colorway.model.brand.name}
              </p>
              <h1 className="text-xl font-bold text-gray-900 leading-tight">
                {pair.colorway.model.name}
              </h1>
              <p className="text-sm text-gray-500 mt-0.5">{pair.colorway.name}</p>
            </div>
            <ConditionBadge grade={pair.conditionGrade} />
          </div>

          {pair.isAuthenticated && (
            <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full mb-4">
              <MdVerified className="text-sm" />
              Authenticated pair
            </div>
          )}

          {/* Price */}
          <div className="bg-gray-50 rounded-2xl p-4 mb-4">
            <p className="text-3xl font-bold text-gray-900">{formatNGN(pair.askingPrice)}</p>
            <p className="text-xs text-gray-400 mt-1">US {pair.sizeUs} · {pair.conditionScore}/100 condition score</p>
          </div>

          {/* Specs */}
          <div className="space-y-0 divide-y divide-gray-100 mb-6">
            {[
              ['SKU', pair.colorway.officialSku],
              ['Size (US)', `US ${pair.sizeUs}`],
              pair.sizeUk ? ['Size (UK)', `UK ${pair.sizeUk}`] : null,
              pair.sizeEu ? ['Size (EU)', `EU ${pair.sizeEu}`] : null,
              ['Box', pair.boxIncluded ? '✓ Included' : 'No box'],
              ['Extra laces', pair.extraLaces ? '✓ Yes' : 'No'],
              pair.conditionNotes ? ['Condition notes', pair.conditionNotes] : null,
            ]
              .filter((row): row is [string, string] => row !== null)
              .map(([label, val]) => (
                <div key={label} className="flex justify-between py-3">
                  <span className="text-sm text-gray-500">{label}</span>
                  <span className="text-sm font-medium text-gray-900 text-right max-w-[60%]">{val}</span>
                </div>
              ))}
          </div>
        </div>
      </main>

      {/* Sticky CTA */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-4 py-3 max-w-2xl mx-auto">
        <button
          onClick={handleAddToCart}
          disabled={added || pair.status !== 'AVAILABLE'}
          className={`w-full py-4 rounded-2xl text-base font-bold transition-colors ${
            added
              ? 'bg-emerald-500 text-white'
              : pair.status !== 'AVAILABLE'
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-gray-900 hover:bg-gray-800 text-white active:scale-[0.98]'
          }`}
        >
          {added ? '✓ Added to cart' : pair.status !== 'AVAILABLE' ? 'Not available' : 'Add to cart'}
        </button>
      </div>
    </div>
  );
}

export default function PairDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <PairDetailContent params={params} />
    </Suspense>
  );
}
