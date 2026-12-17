'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PLAN_ITEM_LIMITS, PLAN_LABELS, type Plan } from '@tradestack/types';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { PhotoUploader } from '@/components/inventory/PhotoUploader';
import { Step1Item, type Step1Data } from './Step1Item';
import { Step2Condition, type Step2Data } from './Step2Condition';
import { useSchema } from '@/lib/schema';
import type { PairPhoto } from '@/lib/types';

function today() {
  return new Date().toISOString().split('T')[0]!;
}

/** When set, the unit is added to this product variant (from the Products page) and step 1 is skipped. */
export interface WizardVariant {
  id: string;
  label: string;
  productId: string;
}

export function AddPairWizard({ variant }: { variant?: WizardVariant } = {}) {
  const router = useRouter();
  const schema = useSchema();
  const isSneakerMode = schema.variant_name === 'Colorway';

  const [step, setStep] = useState(variant ? 1 : 0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdPairId, setCreatedPairId] = useState<string | null>(null);
  const [createdRef, setCreatedRef] = useState('');
  const [limitMessage, setLimitMessage] = useState('');

  // Warn up front when the plan is already full, instead of after all three steps.
  useEffect(() => {
    api.get<{ tenant?: { plan?: Plan } | null; usage?: { itemsInStock?: number } }>('/auth/me')
      .then((me) => {
        const plan = me.tenant?.plan ?? 'FREE';
        const limit = PLAN_ITEM_LIMITS[plan];
        const used = me.usage?.itemsInStock ?? 0;
        if (limit !== null && used >= limit) {
          setLimitMessage(`Your ${PLAN_LABELS[plan]} plan holds up to ${limit} ${schema.item_name_plural.toLowerCase()} in stock and you have ${used}. Mark sold ${schema.item_name_plural.toLowerCase()} as sold or upgrade your plan to add more.`);
        }
      })
      .catch(() => {});
  }, [schema.item_name_plural]);

  const [step1, setStep1] = useState<Step1Data>({
    brandId: '', modelId: '', colorwayId: '',
    variantName: '', attributes: {},
    sizeUs: '',
  });
  const [step2, setStep2] = useState<Step2Data>({
    conditionGrade: '', conditionScore: 0, conditionNotes: '',
    boxIncluded: true, extraLaces: true, sourceId: '',
    acquiredAt: today(), costPrice: '', askingPrice: '',
  });

  const STEPS = [variant ? 'Product' : schema.item_name, 'Condition', 'Photos'];

  function canAdvance() {
    if (step === 0) {
      if (isSneakerMode) return Boolean(step1.colorwayId && step1.sizeUs);
      return Boolean(step1.variantName.trim());
    }
    if (step === 1) return Boolean(step2.conditionGrade && step2.sourceId && step2.costPrice && step2.askingPrice);
    return true;
  }

  async function createPair() {
    setError('');
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        sourceId: step2.sourceId,
        sizeUs: isSneakerMode ? parseFloat(step1.sizeUs) : 1,
        conditionGrade: step2.conditionGrade,
        conditionScore: step2.conditionScore,
        conditionNotes: step2.conditionNotes || undefined,
        boxIncluded: step2.boxIncluded,
        extraLaces: step2.extraLaces,
        acquiredAt: step2.acquiredAt || undefined,
        costPrice: parseFloat(step2.costPrice),
        askingPrice: parseFloat(step2.askingPrice),
      };

      if (variant) {
        payload.variantId = variant.id;
        payload.sizeUs = 1;
      } else if (isSneakerMode) {
        payload.colorwayId = step1.colorwayId;
      } else {
        payload.variantName = step1.variantName.trim();
      }

      const pair = await api.post<{ id: string; internalRef: string }>('/inventory/pairs', payload);
      setCreatedPairId(pair.id);
      setCreatedRef(pair.internalRef);
      setStep(2);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create item');
    } finally {
      setSubmitting(false);
    }
  }

  function handleNext() {
    if (step === 0) { setStep(1); return; }
    if (step === 1) { void createPair(); }
  }

  function handlePhotosUploaded(_photos: PairPhoto[]) {
    // Stay on step 3 — user can continue uploading or navigate away
  }

  if (limitMessage) {
    return (
      <div className="max-w-lg mx-auto">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="text-sm font-semibold text-amber-900 mb-1">Plan limit reached</h2>
          <p className="text-sm text-amber-800">{limitMessage}</p>
          <div className="mt-4 flex gap-3">
            <Link href="/settings" className="text-sm font-medium text-[#D97706] hover:underline">See your plan</Link>
            <Link href="/inventory" className="text-sm font-medium text-gray-600 hover:underline">Back to inventory</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      {/* Progress bar */}
      <div className="mb-8">
        <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#D97706] rounded-full transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <div className="flex justify-between mt-2">
          {STEPS.map((label, i) => (
            <span key={label} className={`text-xs font-medium ${i === step ? 'text-[#D97706]' : i < step ? 'text-gray-500' : 'text-gray-300'}`}>
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Step content */}
      {variant && (
        <div className="mb-4 rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 text-sm">
          <span className="text-gray-500">Adding a unit of </span>
          <span className="font-medium text-gray-900">{variant.label}</span>
        </div>
      )}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-5">
        {step === 0 && <Step1Item data={step1} onChange={setStep1} />}
        {step === 1 && <Step2Condition data={step2} onChange={setStep2} />}
        {step === 2 && createdPairId && (
          <div className="space-y-5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
              <p className="text-xs text-emerald-600 font-medium mb-1">{schema.item_name} added to inventory</p>
              <p className="text-2xl font-bold font-mono text-emerald-700 tracking-wide">{createdRef}</p>
              <p className="text-xs text-emerald-600 mt-1">Print this ref and attach to the item</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700 mb-3">Add photos (optional)</p>
              <PhotoUploader pairId={createdPairId} onUploaded={handlePhotosUploaded} />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4">{error}</div>
      )}

      <div className="flex justify-between">
        {step < 2 ? (
          <>
            <button
              type="button"
              onClick={() => {
                if (variant && step === 1) router.push(`/products/${variant.productId}`);
                else if (step === 0) router.push('/inventory');
                else setStep((s) => s - 1);
              }}
              className="px-4 py-2.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              {step === 0 || (variant && step === 1) ? 'Cancel' : 'Back'}
            </button>
            <button
              type="button"
              disabled={!canAdvance() || submitting}
              onClick={handleNext}
              className="px-5 py-2.5 text-sm font-medium bg-[#D97706] hover:bg-[#B45309] disabled:opacity-50 text-white rounded-md transition-colors"
            >
              {submitting ? 'Saving…' : step === 1 ? `Add to inventory` : `Next: ${STEPS[step + 1]}`}
            </button>
          </>
        ) : (
          <div className="ml-auto flex gap-3">
            {variant && (
              <button
                type="button"
                onClick={() => router.push(`/products/${variant.productId}`)}
                className="px-4 py-2.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Back to product
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push(`/inventory/${createdPairId ?? ''}`)}
              className="px-5 py-2.5 text-sm font-medium bg-[#D97706] hover:bg-[#B45309] text-white rounded-md transition-colors"
            >
              View {variant ? 'unit' : schema.item_name.toLowerCase()} →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
