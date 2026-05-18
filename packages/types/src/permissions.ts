export const PERM = {
  INVENTORY_READ:    'inventory:read',
  INVENTORY_WRITE:   'inventory:write',
  INVENTORY_DELETE:  'inventory:delete',
  PHOTOS_WRITE:      'photos:write',
  CONDITION_WRITE:   'condition:write',
  ORDERS_READ:       'orders:read',
  ORDERS_CONFIRM:    'orders:confirm',
  ORDERS_DISPATCH:   'orders:dispatch',
  ORDERS_FINANCIALS: 'orders:financials',
  BUYERS_READ:       'buyers:read',
  BUYERS_WRITE:      'buyers:write',
  BUYERS_FINANCIALS: 'buyers:financials',
  ANALYTICS_READ:    'analytics:read',
  SOURCING_READ:     'sourcing:read',
  SOURCING_WRITE:    'sourcing:write',
  SETTINGS_READ:     'settings:read',
  SETTINGS_WRITE:    'settings:write',
} as const;

export type Permission = typeof PERM[keyof typeof PERM];

const IMPLIES: Record<string, Permission[]> = {
  'inventory:write':   ['inventory:read'],
  'buyers:write':      ['buyers:read'],
  'buyers:financials': ['buyers:read'],
  'sourcing:write':    ['sourcing:read'],
  'settings:write':    ['settings:read'],
  'orders:confirm':    ['orders:read'],
  'orders:dispatch':   ['orders:read'],
  'orders:financials': ['orders:read'],
};

export function hasPermission(userPerms: string[], required: Permission): boolean {
  if (userPerms.includes(required)) return true;
  return userPerms.some(p => (IMPLIES[p] ?? []).includes(required));
}

export const PRESETS = {
  warehouse: [
    PERM.INVENTORY_READ, PERM.INVENTORY_WRITE,
    PERM.PHOTOS_WRITE, PERM.CONDITION_WRITE,
    PERM.ORDERS_READ, PERM.ORDERS_DISPATCH,
  ],
  senior: [
    PERM.INVENTORY_READ, PERM.INVENTORY_WRITE,
    PERM.PHOTOS_WRITE, PERM.CONDITION_WRITE,
    PERM.ORDERS_READ, PERM.ORDERS_CONFIRM, PERM.ORDERS_DISPATCH,
    PERM.BUYERS_READ, PERM.BUYERS_WRITE,
    PERM.ANALYTICS_READ,
    PERM.SOURCING_READ, PERM.SOURCING_WRITE,
    PERM.SETTINGS_READ,
  ],
  'view-only': [PERM.INVENTORY_READ, PERM.ORDERS_READ],
} satisfies Record<string, Permission[]>;

export type PresetKey = keyof typeof PRESETS | 'custom';

export function getPresetLabel(perms: string[]): PresetKey {
  for (const [key, val] of Object.entries(PRESETS)) {
    if (val.length === perms.length && val.every(p => perms.includes(p)))
      return key as PresetKey;
  }
  return 'custom';
}

export const PERMISSION_GROUPS: Array<{
  label: string;
  items: Array<{ perm: Permission; label: string; default: boolean }>;
}> = [
  {
    label: 'Inventory',
    items: [
      { perm: PERM.INVENTORY_READ,   label: 'View inventory',          default: true },
      { perm: PERM.INVENTORY_WRITE,  label: 'Add and edit pairs',      default: false },
      { perm: PERM.INVENTORY_DELETE, label: 'Delete pairs',            default: false },
      { perm: PERM.PHOTOS_WRITE,     label: 'Upload photos',           default: false },
      { perm: PERM.CONDITION_WRITE,  label: 'Update condition grades', default: false },
    ],
  },
  {
    label: 'Orders',
    items: [
      { perm: PERM.ORDERS_READ,       label: 'View orders',         default: true },
      { perm: PERM.ORDERS_CONFIRM,    label: 'Confirm orders',      default: false },
      { perm: PERM.ORDERS_DISPATCH,   label: 'Mark as dispatched',  default: false },
      { perm: PERM.ORDERS_FINANCIALS, label: 'See payment amounts', default: false },
    ],
  },
  {
    label: 'Buyers',
    items: [
      { perm: PERM.BUYERS_READ,       label: 'View buyers',         default: false },
      { perm: PERM.BUYERS_WRITE,      label: 'Add and edit buyers', default: false },
      { perm: PERM.BUYERS_FINANCIALS, label: 'See credit balances', default: false },
    ],
  },
  {
    label: 'Business',
    items: [
      { perm: PERM.ANALYTICS_READ,  label: 'View analytics',       default: false },
      { perm: PERM.SOURCING_READ,   label: 'View sourcing',        default: false },
      { perm: PERM.SOURCING_WRITE,  label: 'Add and edit sources', default: false },
      { perm: PERM.SETTINGS_READ,   label: 'View settings',        default: false },
      { perm: PERM.SETTINGS_WRITE,  label: 'Edit settings',        default: false },
    ],
  },
];
