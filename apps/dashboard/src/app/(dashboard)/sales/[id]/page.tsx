'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { IconArrowLeft, IconCash, IconPlus, IconPrinter, IconBrandWhatsapp } from '@tabler/icons-react';
import { PERM } from '@tradestack/types';
import { Topbar } from '@/components/layout/Topbar';
import { RecordPaymentModal } from '@/components/sales/RecordPaymentModal';
import { useToast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { getUser } from '@/lib/auth';
import { businessDate, money } from '@/lib/money';
import { usePermission } from '@/lib/permissions';
import {
  CHANNEL_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_STYLE, customerLabel, orderLabel, type SaleDetail,
} from '@/lib/sales';

// Only the receipt is printed: the sidebar and buttons are hidden.
const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #receipt, #receipt * { visibility: visible !important; }
  #receipt { position: absolute; left: 0; top: 0; width: 100%; max-width: 80mm; box-shadow: none !important; border: 0 !important; }
  @page { margin: 6mm; }
}`;

function ReceiptPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const { success } = useToast();
  const canSell = usePermission(PERM.ORDERS_CONFIRM);
  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const isNew = search.get('new') === '1';
  const change = Number(search.get('change') ?? 0);
  const businessName = getUser()?.tenantName ?? '';

  useEffect(() => {
    api.get<SaleDetail>(`/sales/${params.id}`)
      .then(setSale)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load this sale'));
  }, [params.id]);

  if (error) {
    return (
      <>
        <Topbar title="Receipt" />
        <main className="flex-1 p-6"><p className="text-sm text-red-600">{error}</p></main>
      </>
    );
  }
  if (!sale) {
    return (
      <>
        <Topbar title="Receipt" />
        <main className="flex-1 p-6"><div className="max-w-md mx-auto h-96 bg-gray-100 rounded-xl animate-pulse" /></main>
      </>
    );
  }

  const label = orderLabel(sale);
  const status = PAYMENT_STATUS_STYLE[sale.paymentStatus];
  const lines = sale.order_item;
  const placed = businessDate(sale.placedAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const whatsappText = [
    `${businessName} — receipt ${label}`,
    placed,
    '',
    ...lines.map((l) => `${l.quantity} × ${l.description ?? 'Item'}: ${money(l.lineTotal ?? l.price)}`),
    '',
    `Total: ${money(sale.totalAmount)}`,
    `Paid: ${money(sale.amountPaid)}`,
    ...(sale.balanceDue > 0 ? [`Still owed: ${money(sale.balanceDue)}`] : []),
    '',
    'Thank you!',
  ].join('\n');

  return (
    <>
      <style>{PRINT_CSS}</style>
      <Topbar title={`Receipt ${label}`} />
      <main className="flex-1 p-4 md:p-6">
        <div className="max-w-md mx-auto">
          <div className="flex items-center justify-between mb-4">
            <Link href="/orders" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
              <IconArrowLeft size={16} /> Orders
            </Link>
            {canSell && (
              <Link href="/sell" className="inline-flex items-center gap-1.5 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-3.5 py-2 rounded-lg">
                <IconPlus size={16} /> New sale
              </Link>
            )}
          </div>

          {isNew && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl px-4 py-3 mb-4">
              Sale {label} recorded.
              {change > 0 && <> Give <span className="font-semibold">{money(change)}</span> change.</>}
            </div>
          )}

          <div id="receipt" className="bg-white rounded-xl border border-gray-200 p-6 font-[system-ui] text-gray-900">
            <div className="text-center mb-4">
              <p className="text-lg font-bold">{businessName}</p>
              {sale.location && <p className="text-xs text-gray-500">{sale.location.name}</p>}
              <p className="text-xs text-gray-500 mt-1">Receipt {label} · {placed}</p>
              <p className="text-xs text-gray-500">{CHANNEL_LABELS[sale.channel] ?? sale.channel}{sale.soldBy ? ` · served by ${sale.soldBy.name}` : ''}</p>
            </div>

            <p className="text-sm mb-3"><span className="text-gray-500">Customer:</span> {customerLabel(sale)}</p>

            <table className="w-full text-sm">
              <tbody>
                {lines.map((l) => (
                  <tr key={l.id} className="align-top border-t border-dashed border-gray-200">
                    <td className="py-2 pr-2">
                      <p>{l.description ?? l.pair?.internalRef ?? 'Item'}</p>
                      <p className="text-xs text-gray-500">
                        {l.quantity} × {money(l.unitPrice ?? l.price)}
                        {Number(l.discount) > 0 && <> · discount {money(l.discount)}</>}
                      </p>
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">{money(l.lineTotal ?? l.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-gray-300 mt-2 pt-2 space-y-1 text-sm">
              {sale.subtotal != null && Number(sale.subtotal) !== Number(sale.totalAmount) && (
                <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{money(sale.subtotal)}</span></div>
              )}
              {Number(sale.discountTotal) > 0 && (
                <div className="flex justify-between text-gray-600"><span>Discounts</span><span>−{money(sale.discountTotal)}</span></div>
              )}
              {Number(sale.taxTotal) > 0 && (
                <div className="flex justify-between text-gray-600"><span>Tax</span><span>{money(sale.taxTotal)}</span></div>
              )}
              <div className="flex justify-between font-bold text-base"><span>Total</span><span>{money(sale.totalAmount)}</span></div>
              {sale.payment.map((p) => (
                <div key={p.id} className="flex justify-between text-gray-600">
                  <span>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}{p.reference ? ` (${p.reference})` : ''}</span>
                  <span>{money(p.amount)}</span>
                </div>
              ))}
              {sale.balanceDue > 0 && (
                <div className="flex justify-between font-semibold text-red-600"><span>Still owed</span><span>{money(sale.balanceDue)}</span></div>
              )}
            </div>

            <div className="text-center mt-4">
              <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${status.className}`}>{status.label}</span>
              {sale.notes && <p className="text-xs text-gray-500 mt-2">{sale.notes}</p>}
              <p className="text-xs text-gray-400 mt-3">Thank you!</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            <button onClick={() => window.print()} className="flex-1 inline-flex items-center justify-center gap-2 border border-gray-300 bg-white text-sm font-medium px-4 py-2.5 rounded-lg hover:bg-gray-50">
              <IconPrinter size={16} /> Print
            </button>
            {sale.buyer && (
              <a
                href={`https://wa.me/${sale.buyer.whatsappNumber}?text=${encodeURIComponent(whatsappText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 border border-gray-300 bg-white text-sm font-medium px-4 py-2.5 rounded-lg hover:bg-gray-50"
              >
                <IconBrandWhatsapp size={16} /> Send on WhatsApp
              </a>
            )}
            {canSell && sale.balanceDue > 0 && !['CANCELLED', 'REFUNDED'].includes(sale.status) && (
              <button onClick={() => setPaying(true)} className="w-full inline-flex items-center justify-center gap-2 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-4 py-2.5 rounded-lg">
                <IconCash size={16} /> Record payment
              </button>
            )}
          </div>
        </div>
      </main>

      {paying && (
        <RecordPaymentModal
          orderId={sale.id}
          orderLabel={label}
          balanceDue={sale.balanceDue}
          onClose={() => setPaying(false)}
          onSaved={(updated) => { setPaying(false); setSale(updated); success('Payment recorded'); }}
        />
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReceiptPage />
    </Suspense>
  );
}
