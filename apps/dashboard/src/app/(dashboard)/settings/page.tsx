'use client';

import { useState } from 'react';
import { Topbar } from '@/components/layout/Topbar';
import { getUser, setUser } from '@/lib/auth';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/Toast';
import { IconLock, IconPlus, IconTrash, IconX, IconChevronLeft, IconPencil, IconSend } from '@tabler/icons-react';
import { AlertTriangle } from 'lucide-react';
import { PERMISSION_GROUPS, PRESETS, getPresetLabel, DEFAULT_SCHEMA, type Permission } from '@kicksvault/types';
import type { PresetKey, ProductSchema } from '@kicksvault/types';
import SchemaEditor from '@/components/ui/schema-editor';

interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
  createdAt: string;
  lastLoginAt: string | null;
}

const PRESET_META: Array<{ key: PresetKey; label: string; description: string }> = [
  { key: 'warehouse', label: 'Warehouse', description: 'Add pairs, photos, dispatch orders' },
  { key: 'senior', label: 'Senior', description: 'Full access except settings write' },
  { key: 'view-only', label: 'View only', description: 'Read inventory and orders' },
  { key: 'custom', label: 'Custom', description: 'Pick specific permissions' },
];

function PermissionPicker({
  perms,
  onChange,
}: {
  perms: string[];
  onChange: (perms: string[]) => void;
}) {
  const currentPreset = getPresetLabel(perms);

  function applyPreset(key: PresetKey) {
    if (key === 'custom') return;
    onChange([...PRESETS[key as keyof typeof PRESETS]]);
  }

  function toggle(perm: Permission) {
    onChange(
      perms.includes(perm) ? perms.filter((p) => p !== perm) : [...perms, perm],
    );
  }

  return (
    <div className="space-y-4">
      {/* Preset cards */}
      <div className="grid grid-cols-2 gap-2">
        {PRESET_META.map(({ key, label, description }) => {
          const active = currentPreset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                active
                  ? 'border-[#D97706] bg-amber-50 text-[#92400E]'
                  : 'border-gray-200 hover:border-gray-300 text-gray-600'
              }`}
            >
              <p className="font-semibold capitalize">{label}</p>
              <p className="text-gray-500 mt-0.5 leading-tight">{description}</p>
            </button>
          );
        })}
      </div>

      {/* Grouped toggles */}
      <div className="space-y-4 pt-2 border-t border-gray-100">
        {PERMISSION_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{group.label}</p>
            <div className="space-y-2">
              {group.items.map(({ perm, label }) => {
                const checked = perms.includes(perm);
                return (
                  <label key={perm} className="flex items-center justify-between gap-3 cursor-pointer group">
                    <span className="text-sm text-gray-700 group-hover:text-gray-900">{label}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      onClick={() => toggle(perm)}
                      className={`relative shrink-0 w-9 h-5 rounded-full transition-colors ${
                        checked ? 'bg-[#D97706]' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                          checked ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InviteModal({ onClose, onInvited }: { onClose: () => void; onInvited: () => void }) {
  const { success, error: toastError } = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({ email: '', name: '' });
  const [permissions, setPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validateStep1() {
    const e: Record<string, string> = {};
    if (!form.email.trim()) e['email'] = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e['email'] = 'Enter a valid email';
    if (!form.name.trim()) e['name'] = 'Name is required';
    return e;
  }

  function handleNext() {
    const e = validateStep1();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setStep(2);
  }

  async function handleSubmit() {
    setSaving(true);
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

  const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]';

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            {step === 2 && (
              <button onClick={() => setStep(1)} className="text-gray-400 hover:text-gray-600 -ml-1">
                <IconChevronLeft size={18} />
              </button>
            )}
            <h3 className="text-base font-semibold text-[#111827]">
              {step === 1 ? 'Invite staff member' : 'Set permissions'}
            </h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <IconX size={18} />
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex gap-1 px-6 pt-3 shrink-0">
          {[1, 2].map((s) => (
            <div
              key={s}
              className={`h-1 rounded-full flex-1 transition-colors ${s <= step ? 'bg-[#D97706]' : 'bg-gray-100'}`}
            />
          ))}
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-4">
          {step === 1 ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className={inputCls}
                  placeholder="John Doe"
                  autoFocus
                />
                {errors['name'] && <p className="text-red-600 text-xs mt-1">{errors['name']}</p>}
              </div>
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
            </div>
          ) : (
            <PermissionPicker perms={permissions} onChange={setPermissions} />
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 border border-gray-200 text-gray-600 text-sm font-medium py-2.5 rounded-md hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          {step === 1 ? (
            <button
              onClick={handleNext}
              className="flex-1 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium py-2.5 rounded-md transition-colors"
            >
              Next →
            </button>
          ) : (
            <button
              onClick={() => { void handleSubmit(); }}
              disabled={saving}
              className="flex-1 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium py-2.5 rounded-md transition-colors disabled:opacity-50"
            >
              {saving ? 'Sending…' : 'Send invite'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StaffEditSlideOver({
  staff,
  onClose,
  onSaved,
  onRemoved,
}: {
  staff: StaffUser;
  onClose: () => void;
  onSaved: (id: string, permissions: string[]) => void;
  onRemoved: (id: string) => void;
}) {
  const { success, error: toastError } = useToast();
  const [permissions, setPermissions] = useState<string[]>(staff.permissions);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.patch(`/auth/staff/${staff.id}`, { permissions });
      onSaved(staff.id, permissions);
      success('Permissions updated');
      onClose();
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to update permissions');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    setRemoving(true);
    try {
      await api.delete(`/auth/staff/${staff.id}`);
      onRemoved(staff.id);
      success('Staff member removed');
      onClose();
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to remove staff member');
      setRemoving(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-full max-w-sm bg-white shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 shrink-0">
          <div>
            <p className="text-sm font-semibold text-gray-900">{staff.name}</p>
            <p className="text-xs text-gray-400">{staff.email}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <IconX size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <PermissionPicker perms={permissions} onChange={setPermissions} />
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-gray-100 space-y-2 shrink-0">
          {confirmRemove ? (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 mb-2">
              <p className="text-sm text-red-700 mb-2">Remove <strong>{staff.name}</strong>?</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmRemove(false)}
                  className="flex-1 text-xs text-gray-500 border border-gray-200 py-1.5 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => { void handleRemove(); }}
                  disabled={removing}
                  className="flex-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 py-1.5 rounded-md"
                >
                  {removing ? 'Removing…' : 'Remove'}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirmRemove(true)}
              className="w-full text-sm font-medium text-red-600 border border-red-200 py-2 rounded-md hover:bg-red-50 transition-colors"
            >
              Remove staff member
            </button>
          )}
          <button
            onClick={() => { void handleSave(); }}
            disabled={saving}
            className="w-full bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium py-2.5 rounded-md transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </>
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
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [resendingIds, setResendingIds] = useState<Set<string>>(new Set());

  const [productSchema, setProductSchema] = useState<ProductSchema>(user?.productSchema ?? DEFAULT_SCHEMA);
  const [savingSchema, setSavingSchema] = useState(false);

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

  async function resendInvite(staffId: string) {
    setResendingIds((prev) => new Set(prev).add(staffId));
    try {
      await api.post(`/auth/resend-invite/${staffId}`, {});
      success('Invitation resent');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to resend invitation');
    } finally {
      setResendingIds((prev) => { const next = new Set(prev); next.delete(staffId); return next; });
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

  async function saveSchema() {
    setSavingSchema(true);
    try {
      await api.patch('/auth/schema', { productSchema });
      const currentUser = getUser();
      if (currentUser) setUser({ ...currentUser, productSchema });
      success('Product schema saved');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to save schema');
    } finally {
      setSavingSchema(false);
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
      <main className="flex-1 p-4 md:p-6 max-w-2xl mx-auto space-y-6 w-full">

        {/* Business profile */}
        <section className="bg-white rounded-xl border border-gray-200 p-5">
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

        {/* Product schema */}
        {user?.role === 'WHOLESALER' && (
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-[#111827] mb-1">Product schema</h2>
            <p className="text-xs text-gray-500 mb-4">Define how your inventory items are named, graded, and photographed.</p>

            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-3 flex items-start gap-2.5 mb-4">
              <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 leading-relaxed">
                Changing condition grades or attribute names will affect how existing inventory is displayed. Existing items keep their stored values — only the labels and options shown here will change.
              </p>
            </div>

            <SchemaEditor schema={productSchema} onChange={setProductSchema} />

            <div className="mt-5 pt-4 border-t border-gray-100">
              <button
                onClick={() => { void saveSchema(); }}
                disabled={savingSchema}
                className="bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors disabled:opacity-50"
              >
                {savingSchema ? 'Saving…' : 'Save schema'}
              </button>
            </div>
          </section>
        )}

        {/* Staff */}
        {user?.role === 'WHOLESALER' && (
          <section className="bg-white rounded-xl border border-gray-200 p-5">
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
                {[1, 2].map((i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
              </div>
            ) : staff.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No staff members yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left text-xs font-medium text-gray-400 pb-2 pr-3">Name</th>
                      <th className="text-left text-xs font-medium text-gray-400 pb-2 pr-3">Access level</th>
                      <th className="text-left text-xs font-medium text-gray-400 pb-2 pr-3">Permissions</th>
                      <th className="text-left text-xs font-medium text-gray-400 pb-2 pr-3">Status</th>
                      <th className="text-left text-xs font-medium text-gray-400 pb-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {staff.map((s) => {
                      const preset = getPresetLabel(s.permissions);
                      const isActive = Boolean(s.lastLoginAt);
                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-gray-50 cursor-pointer"
                          onClick={() => setEditingStaff(s)}
                        >
                          <td className="py-3 pr-3">
                            <p className="font-medium text-gray-900 leading-tight">{s.name}</p>
                            <p className="text-xs text-gray-400">{s.email}</p>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="capitalize text-gray-700">{preset}</span>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="text-gray-500">{s.permissions.length}</span>
                          </td>
                          <td className="py-3 pr-3">
                            <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                              isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                              {isActive ? 'Active' : 'Invited'}
                            </span>
                          </td>
                          <td className="py-3">
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              {!isActive && (
                                <button
                                  onClick={() => { void resendInvite(s.id); }}
                                  disabled={resendingIds.has(s.id)}
                                  className="p-1.5 text-gray-400 hover:text-[#D97706] hover:bg-amber-50 rounded-md transition-colors disabled:opacity-40"
                                  title="Resend invitation"
                                >
                                  {resendingIds.has(s.id) ? (
                                    <span className="w-3.5 h-3.5 border border-current border-t-transparent rounded-full animate-spin inline-block" />
                                  ) : (
                                    <IconSend size={14} />
                                  )}
                                </button>
                              )}
                              <button
                                onClick={() => setEditingStaff(s)}
                                className="p-1.5 text-gray-400 hover:text-[#D97706] hover:bg-amber-50 rounded-md transition-colors"
                                title="Edit permissions"
                              >
                                <IconPencil size={14} />
                              </button>
                              <button
                                onClick={() => setEditingStaff(s)}
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                                title="Remove staff member"
                              >
                                <IconTrash size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Subscription */}
        <section className="bg-white rounded-xl border border-gray-200 p-5">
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
        <section className="bg-white rounded-xl border border-gray-200 p-5">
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

      {editingStaff && (
        <StaffEditSlideOver
          staff={editingStaff}
          onClose={() => setEditingStaff(null)}
          onSaved={(id, perms) => {
            setStaff((prev) => prev.map((s) => s.id === id ? { ...s, permissions: perms } : s));
          }}
          onRemoved={(id) => {
            setStaff((prev) => prev.filter((s) => s.id !== id));
          }}
        />
      )}
    </>
  );
}
