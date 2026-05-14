function formatNGN(amount: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amount);
}

function credentials(): { sid: string; token: string; from: string } | null {
  const sid = process.env['TWILIO_ACCOUNT_SID'] ?? '';
  const token = process.env['TWILIO_AUTH_TOKEN'] ?? '';
  const from = process.env['TWILIO_WHATSAPP_FROM'] ?? '';
  if (!sid || sid.startsWith('AC...') || !token || token.startsWith('...') || !from) return null;
  return { sid, token, from };
}

async function send(to: string, body: string): Promise<void> {
  const creds = credentials();
  if (!creds) {
    // Dev mode — log instead of sending
    console.log(`[WhatsApp stub] → ${to}\n${body}`);
    return;
  }

  const toNumber = `whatsapp:+${to.replace(/^\+/, '')}`;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${creds.sid}/Messages.json`;
  const params = new URLSearchParams({ From: creds.from, To: toNumber, Body: body });

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${creds.sid}:${creds.token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error(`[WhatsApp] Send failed (${res.status}): ${err}`);
  }
}

export const whatsappService = {
  async orderConfirmation(phone: string, params: {
    buyerName: string;
    orderId: string;
    totalAmount: number;
    itemCount: number;
    paymentUrl: string;
  }) {
    const message =
      `Hi ${params.buyerName}! 👟\n\n` +
      `Your order has been placed with *${params.itemCount} pair${params.itemCount !== 1 ? 's' : ''}* totalling *${formatNGN(params.totalAmount)}*.\n\n` +
      `Order ref: \`${params.orderId.slice(0, 8).toUpperCase()}\`\n\n` +
      `Tap the link below to complete your payment:\n${params.paymentUrl}\n\n` +
      `_KicksVault — your sneaker store_`;
    await send(phone, message);
  },

  async paymentConfirmation(phone: string, params: {
    buyerName: string;
    orderId: string;
    totalAmount: number;
  }) {
    const message =
      `Payment confirmed! ✅\n\n` +
      `Hi ${params.buyerName}, we've received your payment of *${formatNGN(params.totalAmount)}*.\n\n` +
      `Order ref: \`${params.orderId.slice(0, 8).toUpperCase()}\`\n\n` +
      `We'll be in touch shortly to arrange delivery. Thanks for shopping with us! 🙏\n\n` +
      `_KicksVault_`;
    await send(phone, message);
  },
};
