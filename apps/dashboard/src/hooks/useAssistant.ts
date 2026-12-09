'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type {
  AddDocumentResult,
  AssistantChatTurn,
  AssistantReply,
  CatalogueDocument,
} from '@tradestack/types';

export interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  reply?: AssistantReply;
  failed?: boolean;
}

const MAX_HISTORY = 19; // the API accepts 20 turns including the new question

export function useAssistantChat() {
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const ask = useCallback(
    async (question: string) => {
      const text = question.trim();
      if (!text || sending) return;

      const history: AssistantChatTurn[] = entries
        .filter((e) => !e.failed)
        .slice(-MAX_HISTORY)
        .map((e) => ({ role: e.role, content: e.content }));

      const userEntry: ChatEntry = { id: crypto.randomUUID(), role: 'user', content: text };
      setEntries((prev) => [...prev, userEntry]);
      setSending(true);
      setError('');

      try {
        const reply = await api.post<AssistantReply>('/assistant/chat', {
          messages: [...history, { role: 'user', content: text }],
        });
        setEntries((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: 'assistant', content: reply.answer, reply },
        ]);
      } catch (err) {
        setEntries((prev) => prev.map((e) => (e.id === userEntry.id ? { ...e, failed: true } : e)));
        setError(err instanceof ApiError ? err.message : 'The assistant could not answer. Try again.');
      } finally {
        setSending(false);
      }
    },
    [entries, sending],
  );

  const reset = useCallback(() => {
    setEntries([]);
    setError('');
  }, []);

  return { entries, sending, error, ask, reset };
}

export function useCatalogueDocuments() {
  const [documents, setDocuments] = useState<CatalogueDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const docs = await api.get<CatalogueDocument[]>('/assistant/documents');
      setDocuments(docs);
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load documents');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Poll while anything is still being ingested.
  const pending = documents.some((d) => d.status === 'QUEUED' || d.status === 'PROCESSING');
  useEffect(() => {
    if (!pending) return;
    timer.current = setTimeout(() => { void load(true); }, 3000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [pending, documents, load]);

  const run = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | null> => {
      setBusy(true);
      setError('');
      try {
        const result = await action();
        await load(true);
        return result;
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Something went wrong');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const uploadFile = useCallback(
    (file: File) =>
      run(() => {
        const form = new FormData();
        form.append('file', file);
        return api.uploadFiles<AddDocumentResult>('/assistant/documents/upload', form);
      }),
    [run],
  );

  const addText = useCallback(
    (title: string, content: string) => run(() => api.post<AddDocumentResult>('/assistant/documents', { title, content })),
    [run],
  );

  const syncCatalogue = useCallback(() => run(() => api.post<CatalogueDocument>('/assistant/sync', {})), [run]);

  const reindex = useCallback(
    (id: string) => run(() => api.post<{ id: string }>(`/assistant/documents/${id}/reindex`, {})),
    [run],
  );

  const remove = useCallback(
    (id: string) => run(() => api.delete<{ id: string }>(`/assistant/documents/${id}`)),
    [run],
  );

  return { documents, loading, error, busy, uploadFile, addText, syncCatalogue, reindex, remove, refetch: load };
}
