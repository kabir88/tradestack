import { Topbar } from '@/components/layout/Topbar';
import { AddPairWizard } from '@/components/inventory/AddPairWizard';

export default function AddPairPage() {
  return (
    <>
      <Topbar title="Add pair" />
      <main className="flex-1 p-4 md:p-6">
        <AddPairWizard />
      </main>
    </>
  );
}
