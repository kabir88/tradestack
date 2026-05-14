import { Topbar } from '@/components/layout/Topbar';

export default function SettingsPage() {
  return (
    <>
      <Topbar title="Settings" />
      <main className="flex-1 p-6">
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-500 text-sm">Settings — coming soon</p>
        </div>
      </main>
    </>
  );
}
