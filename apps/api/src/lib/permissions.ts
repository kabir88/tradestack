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
