import type { ProductSchema } from '@kicksvault/types';
import { DEFAULT_SCHEMA } from '@kicksvault/types';
import { getUser } from './auth';

export function getSchema(): ProductSchema {
  const user = getUser();
  return user?.productSchema ?? DEFAULT_SCHEMA;
}

export function useSchema(): ProductSchema {
  return getSchema();
}
