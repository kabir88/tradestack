'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconDatabase,
  IconFileText,
  IconLoader2,
  IconSend,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import type { AssistantReply } from '@tradestack/types';
import type { ChatEntry } from '@/hooks/useAssistant';

const SUGGESTIONS = [
  'How many Jordan 4s do we have in size 10?',
  'What is our asking price range for the Dunk Low Panda?',
  'What does our returns policy say?',
  'Which sizes are available in deadstock condition?',
];

const TOOL_LABEL: Record<string, string> = {
  search_catalogue: 'Documents',
  check_stock: 'Stock',
  get_price: 'Prices',
};

function ReplyDetails({ reply }: { reply: AssistantReply }) {
  const flaggedSources = reply.sources.filter((s) => s.flagged);
  const uniqueTitles = [...new Set(reply.sources.map((s) => s.documentTitle))];

  if (!reply.toolCalls.length && !reply.sources.length) return null;

  return (
    <div className="mt-3 space-y-2">
      {reply.toolCalls.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {reply.toolCalls.map((call, i) => (
            <span
              key={i}
              title={call.summary}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                call.ok ? 'bg-gray-100 text-gray-600' : 'bg-red-50 text-red-600'
              }`}
            >
              {call.ok ? <IconCheck size={11} /> : <IconX size={11} />}
              <span className="text-gray-400">{TOOL_LABEL[call.name] ?? call.name}</span>
              <span className="max-w-[220px] truncate">{call.summary}</span>
            </span>
          ))}
        </div>
      )}
      {uniqueTitles.length > 0 && (
        <p className="flex items-start gap-1.5 text-[11px] text-gray-400">
          <IconFileText size={12} className="mt-px shrink-0" />
          <span>Sources: {uniqueTitles.join(', ')}</span>
        </p>
      )}
      {flaggedSources.length > 0 && (
        <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">
          <IconAlertTriangle size={12} className="mt-px shrink-0" />
          <span>
            A source used here contains text that looks like instructions to the assistant. It was treated as data only.
            Review {[...new Set(flaggedSources.map((s) => s.documentTitle))].join(', ')}.
          </span>
        </p>
      )}
    </div>
  );
}

interface AssistantChatProps {
  entries: ChatEntry[];
  sending: boolean;
  error: string;
  onAsk: (question: string) => void;
  onReset: () => void;
}

export function AssistantChat({ entries, sending, error, onAsk, onReset }: AssistantChatProps) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [entries.length, sending]);

  const submit = () => {
    if (!draft.trim() || sending) return;
    onAsk(draft);
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <section className="flex min-h-[560px] flex-col rounded-xl border border-gray-200 bg-white lg:h-[calc(100vh-7.5rem)]">
      <header className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-[#D97706]">
            <IconSparkles size={16} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Catalogue assistant</h2>
            <p className="text-[11px] text-gray-400">Answers from your live inventory and your documents only</p>
          </div>
        </div>
        {entries.length > 0 && (
          <button onClick={onReset} className="text-xs font-medium text-gray-400 hover:text-gray-700">
            New chat
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        {entries.length === 0 ? (
          <div className="mx-auto flex h-full max-w-md flex-col justify-center">
            <p className="mb-1 text-sm font-medium text-[#111827]">Ask about stock, prices or your documents</p>
            <p className="mb-5 text-xs text-gray-400">
              Stock and price answers are checked live against inventory. Cost prices are never visible to the assistant.
            </p>
            <div className="grid gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => onAsk(s)}
                  disabled={sending}
                  className="rounded-lg border border-gray-200 px-3.5 py-2.5 text-left text-sm text-gray-600 transition-colors hover:border-[#FCD34D] hover:bg-amber-50/50 disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {entries.map((entry) =>
              entry.role === 'user' ? (
                <div key={entry.id} className="flex justify-end">
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md px-4 py-2.5 text-sm ${
                      entry.failed ? 'bg-red-50 text-red-700' : 'bg-[#1A1A1A] text-white'
                    }`}
                  >
                    {entry.content}
                  </div>
                </div>
              ) : (
                <div key={entry.id} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-50 text-[#D97706]">
                    <IconSparkles size={13} />
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* Plain text on purpose: no markdown, links or images, so a
                        prompt-injected answer cannot exfiltrate data via URLs. */}
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#111827]">
                      {entry.content}
                    </p>
                    {entry.reply && <ReplyDetails reply={entry.reply} />}
                  </div>
                </div>
              ),
            )}
            {sending && (
              <div className="flex items-center gap-2 pl-9 text-xs text-gray-400">
                <IconLoader2 size={14} className="animate-spin" />
                Checking inventory and documents
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {error && (
        <p className="mx-5 mb-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
          {error}
        </p>
      )}

      <footer className="border-t border-gray-100 p-3">
        <div className="flex items-end gap-2 rounded-xl border border-gray-200 px-3 py-2 focus-within:border-[#D97706]">
          <IconDatabase size={16} className="mb-2 shrink-0 text-gray-300" />
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={4000}
            placeholder="Ask about a product, size, price or policy"
            className="max-h-32 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm outline-none placeholder:text-gray-400"
            aria-label="Question for the catalogue assistant"
          />
          <button
            onClick={submit}
            disabled={!draft.trim() || sending}
            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D97706] text-white transition-colors hover:bg-[#B45309] disabled:bg-gray-200 disabled:text-gray-400"
            aria-label="Send"
          >
            <IconSend size={15} />
          </button>
        </div>
      </footer>
    </section>
  );
}
