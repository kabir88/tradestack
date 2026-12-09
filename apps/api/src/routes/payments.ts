import { Router, type IRouter } from 'express';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import { verifyWebhookSignature } from '../lib/paystack';
import { whatsappService } from '../services/whatsapp.service';

const router: IRouter = Router();

// POST /v1/payments/webhook — Paystack event handler
// express.raw() captures the body as a Buffer so we can verify the HMAC signature.
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const signature = req.headers['x-paystack-signature'] as string | undefined;
      const rawBody = req.body as Buffer;

      if (!signature || !verifyWebhookSignature(rawBody, signature)) {
        res.status(400).json({ success: false, error: 'Invalid signature' });
        return;
      }

      const event = JSON.parse(rawBody.toString()) as {
        event: string;
        data: {
          reference: string;
          amount: number;
          paid_at: string;
          customer?: { email?: string };
        };
      };

      if (event.event === 'charge.success') {
        const { reference, amount, paid_at } = event.data;

        const { data: order } = await supabase
          .from('order')
          .select('id, tenantId, buyerId, totalAmount, status')
          .eq('paymentRef', reference)
          .maybeSingle();

        if (order && (order as Record<string, unknown>)['status'] !== 'PAID') {
          const o = order as { id: string; tenantId: string; buyerId: string; totalAmount: number; status: string };

          await supabase
            .from('order')
            .update({
              status: 'PAID',
              amountPaid: amount / 100,
              paidAt: paid_at,
              updatedAt: new Date().toISOString(),
            })
            .eq('id', o.id);

          // Notify buyer on WhatsApp
          const { data: buyer } = await supabase
            .from('buyer')
            .select('name, whatsappNumber')
            .eq('id', o.buyerId)
            .maybeSingle();

          if (buyer) {
            const b = buyer as { name: string; whatsappNumber: string };
            const { data: tenantRow } = await supabase
              .from('tenant')
              .select('name, currency, locale')
              .eq('id', o.tenantId)
              .maybeSingle();
            const store = (tenantRow ?? {}) as { name?: string; currency?: string; locale?: string };
            void whatsappService.paymentConfirmation(b.whatsappNumber, {
              buyerName: b.name,
              orderId: o.id,
              totalAmount: o.totalAmount,
              storeName: store.name,
              money: { currency: store.currency ?? 'NGN', locale: store.locale ?? 'en-NG' },
            });
          }
        }
      }

      // Always acknowledge quickly — Paystack retries if we don't respond 200
      res.json({ received: true });
    } catch (err) { next(err); }
  },
);

export default router;
