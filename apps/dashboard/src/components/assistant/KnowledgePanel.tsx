'use client';

import { useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconClipboardText,
  IconDatabase,
  IconFileText,
  IconLoader2,
  IconRefresh,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import type { CatalogueDocument, CatalogueDocumentStatus } from '@kicksvault/types';

const STATUS_STYLE: Record<CatalogueDocumentStatus, string> = {
  QUEUED: 'bg-gray-100 text-gray-600',
  PROCESSING: 'bg-blue-50 text-blue-700',
  READY: 'bg-green-50 text-green-700',
  FAILED: 'bg-red-50 text-red-700',
};

const STATUS_LABEL: Record<CatalogueDocumentStatus, string> = {
  QUEUED: 'Queued',
  PROCESSING: 'Indexing',
  READY: 'Ready',
  FAILED: 'Failed',
};

function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

interface KnowledgePanelProps {
  documents: CatalogueDocument[];
  loading: boolean;
  busy: boolean;
  error: string;
  canWrite: boolean;
  onUpload: (file: File) => Promise<unknown>;
  onAddText: (title: string, content: string) => Promise<unknown>;
  onSync: () => Promise<unknown>;
  onReindex: (id: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
}

export function KnowledgePanel({
  documents, loading, busy, error, canWrite, onUpload, onAddText, onSync, onReindex, onDelete,
}: KnowledgePanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const syncDoc = documents.find((d) => d.sourceType === 'CATALOGUE_SYNC');
  const others = documents.filter((d) => d.sourceType !== 'CATALOGUE_SYNC');

  const submitPaste = async () => {
    const result = await onAddText(title, content);
    if (result) {
      setTitle('');
      setContent('');
      setPasteOpen(false);
    }
  };

  return (
    <aside className="rounded-xl border border-gray-200 bg-white lg:self-start">
      <header className="border-b border-gray-100 px-5 py-3.5">
        <h2 className="text-sm font-semibold text-[#111827]">Knowledge</h2>
        <p className="text-[11px] text-gray-400">What the assistant can search, private to your business</p>
      </header>

      <div className="space-y-4 p-5">
        {/* Catalogue snapshot */}
        <div className="rounded-lg border border-gray-100 bg-gray-50/60 p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <IconDatabase size={16} className="mt-0.5 text-gray-400" />
              <div>
                <p className="text-sm font-medium text-[#111827]">Inventory snapshot</p>
                <p className="text-[11px] text-gray-400">
                  {syncDoc
                    ? `${STATUS_LABEL[syncDoc.status]} · updated ${timeAgo(syncDoc.updatedAt)}`
                    : 'Not indexed yet'}
                </p>
              </div>
            </div>
            {canWrite && (
              <button
                onClick={() => void onSync()}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-600 hover:border-[#FCD34D] disabled:opacity-50"
              >
                <IconRefresh size={13} /> Sync
              </button>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-gray-400">
            Used for product descriptions. Stock and price questions always use live inventory.
          </p>
        </div>

        {/* Add documents */}
        {canWrite && (
          <div className="grid grid-cols-2 gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.markdown,.csv,text/plain,text/markdown,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onUpload(file);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D97706] px-3 py-2 text-xs font-medium text-white hover:bg-[#B45309] disabled:opacity-50"
            >
              <IconUpload size={14} /> Upload file
            </button>
            <button
              onClick={() => setPasteOpen((v) => !v)}
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:border-[#FCD34D] disabled:opacity-50"
            >
              <IconClipboardText size={14} /> Paste text
            </button>
          </div>
        )}
        {canWrite && <p className="-mt-2 text-[11px] text-gray-400">.txt, .md or .csv, up to 1 MB</p>}

        {pasteOpen && (
          <div className="space-y-2 rounded-lg border border-gray-200 p-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="Title, e.g. Returns policy"
              className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-sm outline-none focus:border-[#D97706]"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              placeholder="Paste product notes, policies or a supplier sheet"
              className="w-full resize-y rounded-md border border-gray-200 px-2.5 py-1.5 text-sm outline-none focus:border-[#D97706]"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setPasteOpen(false)} className="px-2 py-1 text-xs text-gray-500">
                Cancel
              </button>
              <button
                onClick={() => void submitPaste()}
                disabled={busy || !title.trim() || !content.trim()}
                className="rounded-md bg-[#1A1A1A] px-3 py-1 text-xs font-medium text-white disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">{error}</p>
        )}

        {/* Document list */}
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-gray-400">
            Documents {others.length > 0 && `(${others.length})`}
          </p>
          {loading ? (
            <div className="flex items-center gap-2 py-4 text-xs text-gray-400">
              <IconLoader2 size={14} className="animate-spin" /> Loading
            </div>
          ) : others.length === 0 ? (
            <p className="py-3 text-xs text-gray-400">
              No documents yet. Add policies, product sheets or notes so the assistant can answer from them.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {others.map((doc) => (
                <li key={doc.id} className="flex items-start gap-2 py-2.5">
                  <IconFileText size={15} className="mt-0.5 shrink-0 text-gray-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-[#111827]" title={doc.title}>{doc.title}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-1.5 py-px text-[10px] font-medium ${STATUS_STYLE[doc.status]}`}>
                        {STATUS_LABEL[doc.status]}
                      </span>
                      {doc.status === 'READY' && (
                        <span className="text-[11px] text-gray-400">{doc.chunkCount} passages</span>
                      )}
                      {doc.flaggedChunkCount > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 text-[11px] text-amber-700"
                          title="Some passages look like instructions to an AI. They are searchable but treated as data only."
                        >
                          <IconAlertTriangle size={11} /> {doc.flaggedChunkCount} flagged
                        </span>
                      )}
                    </div>
                    {doc.needsReindex && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-amber-700">
                        Search model changed, not searchable until reindexed.
                        {canWrite && (
                          <button
                            onClick={() => void onReindex(doc.id)}
                            disabled={busy}
                            className="font-medium underline underline-offset-2 disabled:opacity-50"
                          >
                            Reindex
                          </button>
                        )}
                      </p>
                    )}
                    {doc.status === 'FAILED' && doc.error && (
                      <p className="mt-0.5 text-[11px] text-red-600">{doc.error}</p>
                    )}
                  </div>
                  {canWrite && (
                    <button
                      onClick={() => { if (window.confirm(`Remove "${doc.title}" from the assistant?`)) void onDelete(doc.id); }}
                      disabled={busy}
                      className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      aria-label={`Delete ${doc.title}`}
                    >
                      <IconTrash size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
