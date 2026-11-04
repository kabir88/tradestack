'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Topbar } from '@/components/layout/Topbar';
import { AssistantChat } from '@/components/assistant/AssistantChat';
import { KnowledgePanel } from '@/components/assistant/KnowledgePanel';
import { useAssistantChat, useCatalogueDocuments } from '@/hooks/useAssistant';
import { usePermission } from '@/lib/permissions';
import { PERM } from '@kicksvault/types';

export default function AssistantPage() {
  const router = useRouter();
  const canView = usePermission(PERM.INVENTORY_READ);
  const canWrite = usePermission(PERM.INVENTORY_WRITE);

  const chat = useAssistantChat();
  const docs = useCatalogueDocuments();

  useEffect(() => {
    if (!canView) router.replace('/orders');
  }, [canView, router]);

  if (!canView) return null;

  return (
    <>
      <Topbar title="Assistant" />
      <main className="flex-1 p-4 pb-24 md:p-6 md:pb-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <AssistantChat
            entries={chat.entries}
            sending={chat.sending}
            error={chat.error}
            onAsk={(q) => void chat.ask(q)}
            onReset={chat.reset}
          />
          <KnowledgePanel
            documents={docs.documents}
            loading={docs.loading}
            busy={docs.busy}
            error={docs.error}
            canWrite={canWrite}
            onUpload={docs.uploadFile}
            onAddText={docs.addText}
            onSync={docs.syncCatalogue}
            onReindex={docs.reindex}
            onDelete={docs.remove}
          />
        </div>
      </main>
    </>
  );
}
