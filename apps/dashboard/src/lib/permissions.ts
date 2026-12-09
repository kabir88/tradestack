import { hasPermission, getPresetLabel, type Permission } from '@tradestack/types';
import { getUser } from './auth';

export function usePermission(perm: Permission): boolean {
  const user = getUser();
  if (!user) return false;
  if (user.role === 'WHOLESALER') return true;
  return hasPermission(user.permissions, perm);
}

export { hasPermission, getPresetLabel };
export type { Permission };
