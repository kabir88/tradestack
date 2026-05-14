import crypto from 'crypto';

const BASE = 'https://api.paystack.co';

function secretKey(): string {
  const key = process.env['PAYSTACK_SECRET_KEY'] ?? '';
  return key;
}

export interface PaystackTransaction {
  authorizationUrl: string;
  reference: string;
}

export async function initializeTransaction(params: {
  email: string;
  amountKobo: number;
  reference: string;
  metadata?: Record<string, unknown>;
}): Promise<PaystackTransaction> {
  const key = secretKey();
  if (!key || key.startsWith('sk_test_...')) {
    // Creds not configured — return a stub so the rest of the flow still works
    return {
      authorizationUrl: `https://checkout.paystack.com/stub/${params.reference}`,
      reference: params.reference,
    };
  }

  const res = await fetch(`${BASE}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amountKobo,
      reference: params.reference,
      metadata: params.metadata ?? {},
      currency: 'NGN',
    }),
  });

  const body = await res.json() as { status: boolean; data?: { authorization_url: string; reference: string } };
  if (!body.status || !body.data) throw new Error('Paystack initialization failed');

  return {
    authorizationUrl: body.data.authorization_url,
    reference: body.data.reference,
  };
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
  const key = secretKey();
  if (!key || key.startsWith('sk_test_...')) return false;
  const hash = crypto.createHmac('sha512', key).update(rawBody).digest('hex');
  return hash === signature;
}
