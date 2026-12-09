import { describe, expect, it } from 'vitest';
import * as shared from '../../../packages/types/src/tenant.types';
import { PLAN_ITEM_LIMITS, PLAN_LABELS } from '../src/lib/plans';

describe('plan limits', () => {
  it('match the shared definitions the dashboard uses', () => {
    expect(PLAN_ITEM_LIMITS).toEqual(shared.PLAN_ITEM_LIMITS);
    expect(PLAN_LABELS).toEqual(shared.PLAN_LABELS);
  });

  it('limits the Free plan to 50 items in stock', () => {
    expect(PLAN_ITEM_LIMITS.FREE).toBe(50);
  });
});
