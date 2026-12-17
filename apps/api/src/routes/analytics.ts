import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';

const router: IRouter = Router();

router.use(authMiddleware, tenantMiddleware, requirePermission(PERM.ANALYTICS_READ));

// GET /v1/analytics/summary?from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = req.tenant.id;
    const to = (req.query['to'] as string) || new Date().toISOString().split('T')[0]!;
    const from = (req.query['from'] as string) || (() => {
      const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().split('T')[0]!;
    })();

    // Revenue and pair stats from sold pairs within date range
    const { data: soldPairs } = await supabase
      .from('pair')
      .select('costPrice, askingPrice, daysHeld, colorwayId, colorway(name)')
      .eq('tenantId', tenantId)
      .eq('status', 'SOLD')
      .gte('updatedAt', `${from}T00:00:00.000Z`)
      .lte('updatedAt', `${to}T23:59:59.999Z`);

    const pairs = ((soldPairs ?? []) as unknown) as Array<{
      costPrice: string; askingPrice: string; daysHeld: number;
      colorwayId: string; colorway: { name: string };
    }>;

    const pairsSold = pairs.length;
    const totalRevenue = pairs.reduce((s, p) => s + parseFloat(p.askingPrice), 0);
    const totalCost = pairs.reduce((s, p) => s + parseFloat(p.costPrice), 0);
    const grossProfit = totalRevenue - totalCost;
    const grossMarginPercent = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    const avgDaysToSell = pairsSold > 0 ? Math.round(pairs.reduce((s, p) => s + p.daysHeld, 0) / pairsSold) : 0;

    // Capital in inventory
    const { data: availablePairs } = await supabase
      .from('pair')
      .select('costPrice')
      .eq('tenantId', tenantId)
      .in('status', ['AVAILABLE', 'RESERVED', 'CONSIGNED']);

    const capitalInInventory = (availablePairs ?? []).reduce(
      (s, p) => s + parseFloat(String(p.costPrice)), 0
    );

    // Top colorways by profit
    const colorwayMap: Record<string, { name: string; profit: number; count: number }> = {};
    for (const p of pairs) {
      const profit = parseFloat(p.askingPrice) - parseFloat(p.costPrice);
      if (!colorwayMap[p.colorwayId]) {
        colorwayMap[p.colorwayId] = { name: p.colorway?.name ?? 'Unknown', profit: 0, count: 0 };
      }
      colorwayMap[p.colorwayId]!.profit += profit;
      colorwayMap[p.colorwayId]!.count += 1;
    }
    const topColorways = Object.entries(colorwayMap)
      .sort((a, b) => b[1].profit - a[1].profit)
      .slice(0, 10)
      .map(([colorwayId, v]) => ({ colorwayId, name: v.name, profit: v.profit, pairsSold: v.count }));

    const dailyMap: Record<string, number> = {};

    // Fetch paid orders in range for revenue chart
    const { data: paidOrders } = await supabase
      .from('order')
      .select('totalAmount, paidAt')
      .eq('tenantId', tenantId)
      .eq('paymentStatus', 'PAID')
      .gte('paidAt', `${from}T00:00:00.000Z`)
      .lte('paidAt', `${to}T23:59:59.999Z`);

    for (const o of (paidOrders ?? []) as Array<{ totalAmount: string; paidAt: string }>) {
      const day = o.paidAt.split('T')[0]!;
      dailyMap[day] = (dailyMap[day] ?? 0) + parseFloat(o.totalAmount);
    }

    res.json({
      success: true,
      data: {
        totalRevenue,
        totalCost,
        grossProfit,
        grossMarginPercent,
        pairsSold,
        avgDaysToSell,
        capitalInInventory,
        topColorways,
        dailyRevenue: dailyMap,
      },
    });
  } catch (err) { next(err); }
});

// GET /v1/analytics/inventory-aging
router.get('/inventory-aging', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { data: pairs } = await supabase
      .from('pair')
      .select('costPrice, daysHeld')
      .eq('tenantId', req.tenant.id)
      .in('status', ['AVAILABLE', 'RESERVED', 'CONSIGNED']);

    const buckets = [
      { label: '0–14 days', min: 0, max: 14 },
      { label: '15–30 days', min: 15, max: 30 },
      { label: '31–60 days', min: 31, max: 60 },
      { label: '60+ days', min: 61, max: Infinity },
    ];

    const result = buckets.map((b) => {
      const matching = (pairs ?? []).filter(
        (p) => {
          const d = p.daysHeld as number;
          return d >= b.min && d <= b.max;
        }
      );
      const total = matching.reduce((s, p) => s + parseFloat(String(p.costPrice)), 0);
      return { label: b.label, pairCount: matching.length, capitalAtRisk: total };
    });

    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
