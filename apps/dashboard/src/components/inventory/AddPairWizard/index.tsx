'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { PhotoUploader } from '@/components/inventory/PhotoUploader';
import { Step1Sneaker, type Step1Data } from './Step1Sneaker';
import { Step2Condition, type Step2Data } from './Step2Condition';
import type { PairPhoto } from '@/lib/types';

const STEPS = ['Sneaker', 'Condition', 'Photos'];

function today() {
  return new Date().toISOString().split('T')[0]!;
}

export function AddPairWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdPairId, setCreatedPairId] = useState<string | null>(null);
  const [createdRef, setCreatedRef] = useState('');

  const [step1, setStep1] = useState<Step1Data>({ brandId: '', modelId: '', colorwayId: '', sizeUs: '' });
  const [step2, setStep2] = useState<Step2Data>({
    conditionGrade: '', conditionScore: 0, conditionNotes: '',
    boxIncluded: true, extraLaces: true, sourceId: '',
    acquiredAt: today(), costPrice: '', askingPrice: '',
  });

  function canAdvance() {
    if (step === 0) return Boolean(step1.colorwayId && step1.sizeUs);
    if (step === 1) return Boolean(step2.conditionGrade && step2.sourceId && step2.costPrice && step2.askingPrice);
    return true;
  }

  async function createPair() {
    setError('');
    setSubmitting(true);
    try {
      const pair = await api.post<{ id: string; internalRef: string }>('/inventory/pairs', {
        colorwayId: step1.colorwayId,
        sourceId: step2.sourceId,
        sizeUs: parseFloat(step1.sizeUs),
        conditionGrade: step2.conditionGrade,
        conditionScore: step2.conditionScore,
        conditionNotes: step2.conditionNotes || undefined,
        boxIncluded: step2.boxIncluded,
        extraLaces: step2.extraLaces,
        acquiredAt: step2.acquiredAt || undefined,
        costPrice: parseFloat(step2.costPrice),
        askingPrice: parseFloat(step2.askingPrice),
      });
      setCreatedPairId(pair.id);
      setCreatedRef(pair.internalRef);
      setStep(2);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create pair');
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

  return (
    <div className="max-w-lg mx-auto">
      {/* Step indicator */}
      <div className="flex items-center gap-0 mb-8">
        {STEPS.map((label, i) => (
          <div key={label} className="flex items-center flex-1">
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
                i < step ? 'bg-brand-600 text-white'
                : i === step ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                : 'bg-gray-200 text-gray-500'
              }`}>
                {i < step ? '✓' : i + 1}
              </div>
              <span className={`text-xs mt-1 font-medium ${i === step ? 'text-brand-600' : 'text-gray-400'}`}>{label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 mb-4 transition-colors ${i < step ? 'bg-brand-600' : 'bg-gray-200'}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step content */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-5">
        {step === 0 && <Step1Sneaker data={step1} onChange={setStep1} />}
        {step === 1 && <Step2Condition data={step2} onChange={setStep2} />}
        {step === 2 && createdPairId && (
          <div className="space-y-5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
              <p className="text-xs text-emerald-600 font-medium mb-1">Pair added to vault</p>
              <p className="text-2xl font-bold font-mono text-emerald-700 tracking-wide">{createdRef}</p>
              <p className="text-xs text-emerald-600 mt-1">Print this ref and attach to the box</p>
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
              onClick={() => (step === 0 ? router.push('/inventory') : setStep((s) => s - 1))}
              className="px-4 py-2.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              {step === 0 ? 'Cancel' : 'Back'}
            </button>
            <button
              type="button"
              disabled={!canAdvance() || submitting}
              onClick={handleNext}
              className="px-5 py-2.5 text-sm font-medium bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              {submitting ? 'Saving…' : step === 1 ? 'Add to vault' : `Next: ${STEPS[step + 1]}`}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => router.push(`/inventory/${createdPairId ?? ''}`)}
            className="ml-auto px-5 py-2.5 text-sm font-medium bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition-colors"
          >
            View pair →
          </button>
        )}
      </div>
    </div>
  );
}
