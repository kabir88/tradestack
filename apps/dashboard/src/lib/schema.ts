import type { ProductSchema } from '@tradestack/types';
import { DEFAULT_SCHEMA } from '@tradestack/types';
import { getUser } from './auth';

export function getSchema(): ProductSchema {
  const user = getUser();
  return user?.productSchema ?? DEFAULT_SCHEMA;
}

export function useSchema(): ProductSchema {
  return getSchema();
}
