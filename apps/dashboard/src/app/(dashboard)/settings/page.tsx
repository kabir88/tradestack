'use client';

import { useState } from 'react';
import { Topbar } from '@/components/layout/Topbar';
import { getUser } from '@/lib/auth';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/Toast';
import { IconLock, IconPlus, IconTrash, IconX } from '@tabler/icons-react';

interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
}

const ALL_PERMISSIONS = [
  { key: 'inventory:write', label: 'Manage inventory' },
  { key: 'orders:write', label: 'Manage orders' },
  { key: 'buyers:write', label: 'Manage buyers' },
  { key: 'analytics:read', label: 'View analytics' },
];

function InviteModal({ onClose, onInvited }: { onClose: () => void; onInvited: () => void }) {
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState({ email: '', name: '' });
  const [permissions, setPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!form.email.trim()) e['email'] = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e['email'] = 'Enter a valid email';
    if (!form.name.trim()) e['name'] = 'Name is required';
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);
    setErrors({});
    try {
      await api.post('/auth/invite-staff', { ...form, permissions });
      success('Invitation sent');
      onInvited();
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to send invitation');
    } finally {
      setSaving(false);
    }
  }

  function togglePermission(key: string) {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  }

  const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]';

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-[#111827]">Invite staff member</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <IconX size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className={inputCls}
              placeholder="staff@example.com"
            />
            {errors['email'] && <p className="text-red-600 text-xs mt-1">{errors['email']}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputCls}
              placeholder="John Doe"
            />
            {errors['name'] && <p className="text-red-600 text-xs mt-1">{errors['name']}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Permissions</label>
            <div className="space-y-2">
              {ALL_PERMISSIONS.map((p) => (
                <label key={p.key} className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permissions.includes(p.key)}
                    onChange={() => togglePermission(p.key)}
                    className="w-4 h-4 accent-[#D97706]"
                  />
                  <span className="text-sm text-gray-700">{p.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 border border-gray-200 text-gray-600 text-sm font-medium py-2.5 rounded-md hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => { void handleSubmit(); }}
            disabled={saving}
            className="flex-1 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium py-2.5 rounded-md transition-colors disabled:opacity-50"
          >
            {saving ? 'Sending…' : 'Send invite'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const user = getUser();
  const { success, error: toastError } = useToast();

  const [profile, setProfile] = useState({
    businessName: user?.tenantName ?? '',
    ownerName: user?.name ?? '',
    email: user?.email ?? '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const [twilioNumber, setTwilioNumber] = useState('');
  const [savingWhatsApp, setSavingWhatsApp] = useState(false);

  async function loadStaff() {
    setLoadingStaff(true);
    try {
      const result = await api.get<StaffUser[]>('/auth/staff');
      setStaff(result);
    } catch {
      // silent — user may not have WHOLESALER role
    } finally {
      setLoadingStaff(false);
    }
  }

  // Load staff on mount
  useState(() => { void loadStaff(); });

  async function removeStaff(id: string) {
    setRemovingId(id);
    try {
      await api.delete(`/auth/staff/${id}`);
      setStaff((prev) => prev.filter((s) => s.id !== id));
      setConfirmRemoveId(null);
      success('Staff member removed');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to remove staff member');
    } finally {
      setRemovingId(null);
    }
  }

  async function saveProfile() {
    setSavingProfile(true);
    try {
      await api.patch('/auth/me', {
        businessName: profile.businessName,
        ownerName: profile.ownerName,
      });
      success('Profile saved');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  }

  async function sendTestWhatsApp() {
    setSavingWhatsApp(true);
    try {
      await api.post('/settings/test-whatsapp', { twilioNumber });
      success('Test message sent');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to send test');
    } finally {
      setSavingWhatsApp(false);
    }
  }

  async function saveWhatsApp() {
    setSavingWhatsApp(true);
    try {
      await api.patch('/settings/whatsapp', { twilioNumber });
      success('WhatsApp settings saved');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to save');
    } finally {
      setSavingWhatsApp(false);
    }
  }

  const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]';
  const readonlyCls = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 text-gray-500 cursor-not-allowed';

  return (
    <>
      <Topbar title="Settings" />
      <main className="flex-1 p-6 max-w-2xl space-y-6">

        {/* Business profile */}
        <section className="bg-white rounded-xl border border-gray-200 p-5" style={{ borderRadius: '12px' }}>
          <h2 className="text-sm font-semibold text-[#111827] mb-4">Business profile</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Business name</label>
              <input
                type="text"
                value={profile.businessName}
                onChange={(e) => setProfile((p) => ({ ...p, businessName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Business URL slug
                <span className="ml-1 text-gray-400">(read-only)</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={user?.tenantSlug ?? ''}
                  readOnly
                  className={readonlyCls}
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                  <IconLock size={14} />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Owner name</label>
              <input
                type="text"
                value={profile.ownerName}
                onChange={(e) => setProfile((p) => ({ ...p, ownerName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <input
                type="email"
                value={profile.email}
                readOnly
                className={readonlyCls}
              />
            </div>
          </div>
          <div className="mt-5">
            <button
              onClick={() => { void saveProfile(); }}
              disabled={savingProfile}
              className="bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors disabled:opacity-50"
            >
              {savingProfile ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </section>

        {/* Staff */}
        <section className="bg-white rounded-xl border border-gray-200 p-5" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#111827]">Staff</h2>
            <button
              onClick={() => { void loadStaff(); setShowInvite(true); }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D97706] border border-[#FCD34D] px-3 py-1.5 rounded-md hover:bg-amber-50 transition-colors"
            >
              <IconPlus size={14} />
              Invite staff
            </button>
          </div>

          {loadingStaff ? (
            <div className="space-y-2">
              {[1,2].map((i) => <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />)}
            </div>
          ) : staff.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">No staff members yet</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {staff.map((s) => (
                <div key={s.id} className="py-2.5">
                  {confirmRemoveId === s.id ? (
                    <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
                      <p className="text-sm text-red-700">Remove <strong>{s.name}</strong>?</p>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setConfirmRemoveId(null)}
                          className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => { void removeStaff(s.id); }}
                          disabled={removingId === s.id}
                          className="text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 px-3 py-1 rounded-md transition-colors"
                        >
                          {removingId === s.id ? 'Removing…' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{s.name}</p>
                        <p className="text-xs text-gray-400">{s.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-600">
                          {s.role}
                        </span>
                        {user?.role === 'WHOLESALER' && (
                          <button
                            onClick={() => setConfirmRemoveId(s.id)}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                            title="Remove staff member"
                          >
                            <IconTrash size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Subscription */}
        <section className="bg-white rounded-xl border border-gray-200 p-5" style={{ borderRadius: '12px' }}>
          <h2 className="text-sm font-semibold text-[#111827] mb-4">Subscription</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Current plan</span>
              <span className="inline-flex items-center rounded px-2.5 py-1 text-xs font-semibold bg-[#FEF3C7] text-[#92400E]">
                Starter
              </span>
            </div>
            <div>
              <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                <span>Pairs used</span>
                <span>— / 100</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#D97706] rounded-full" style={{ width: '0%' }} />
              </div>
            </div>
          </div>
          <div className="mt-4">
            <button className="border border-[#D97706] text-[#D97706] text-sm font-medium px-5 py-2 rounded-md hover:bg-amber-50 transition-colors">
              Upgrade plan
            </button>
          </div>
        </section>

        {/* WhatsApp */}
        <section className="bg-white rounded-xl border border-gray-200 p-5" style={{ borderRadius: '12px' }}>
          <h2 className="text-sm font-semibold text-[#111827] mb-4">WhatsApp (Twilio)</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Twilio number</label>
              <input
                type="text"
                value={twilioNumber}
                onChange={(e) => setTwilioNumber(e.target.value)}
                className={inputCls}
                placeholder="+1 415 555 0000"
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-gray-300" />
              <span className="text-sm text-gray-500">Not connected</span>
            </div>
          </div>
          <div className="flex gap-3 mt-5">
            <button
              onClick={() => { void saveWhatsApp(); }}
              disabled={savingWhatsApp}
              className="bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors disabled:opacity-50"
            >
              {savingWhatsApp ? 'Saving…' : 'Save'}
            </button>
            <button
              onClick={() => { void sendTestWhatsApp(); }}
              disabled={savingWhatsApp || !twilioNumber}
              className="border border-gray-200 text-gray-600 text-sm font-medium px-5 py-2.5 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Send test message
            </button>
          </div>
        </section>
      </main>

      {showInvite && (
        <InviteModal
          onClose={() => setShowInvite(false)}
          onInvited={() => { setShowInvite(false); void loadStaff(); }}
        />
      )}
    </>
  );
}
