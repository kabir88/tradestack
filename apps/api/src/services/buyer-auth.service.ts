import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { supabase } from '../lib/supabase';
import type { AppError } from '../middleware/error';
import { normalisePhone } from '../lib/locale';

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

const OTP_TTL_SECONDS = 5 * 60;


export const buyerAuthService = {
  async requestOtp(tenantSlug: string, rawPhone: string) {
    const { data: tenant } = await supabase
      .from('tenant')
      .select('id, name, slug, country')
      .eq('slug', tenantSlug)
      .maybeSingle();

    if (!tenant) throw appError('Store not found', 404, 'NOT_FOUND');

    const phone = normalisePhone(rawPhone, (tenant as { country?: string }).country ?? 'NG');
    if (phone.length < 8) throw appError('Invalid phone number', 422, 'VALIDATION_ERROR');

    const otp = String(crypto.randomInt(100000, 999999));
    const key = `${(tenant as { id: string }).id}:${phone}`;
    const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString();

    // Upsert into DB so the OTP is durable across serverless instances
    const { error } = await supabase
      .from('otp_code')
      .upsert({ key, otp, expires_at: expiresAt, tenant_id: (tenant as { id: string }).id });

    if (error) throw appError('Failed to generate verification code', 500, 'INTERNAL_ERROR');

    const isDev = process.env['NODE_ENV'] !== 'production';
    return { sent: true, phone, ...(isDev ? { devOtp: otp } : {}) };
  },

  async verifyOtp(tenantSlug: string, rawPhone: string, submittedOtp: string) {
    const { data: tenant } = await supabase
      .from('tenant')
      .select('id, name, slug, country')
      .eq('slug', tenantSlug)
      .maybeSingle();

    if (!tenant) throw appError('Store not found', 404, 'NOT_FOUND');

    const t = tenant as { id: string; name: string; slug: string; country?: string };
    const phone = normalisePhone(rawPhone, t.country ?? 'NG');
    const key = `${t.id}:${phone}`;

    const { data: entry } = await supabase
      .from('otp_code')
      .select('otp, expires_at')
      .eq('key', key)
      .maybeSingle();

    const expired = !entry || new Date(entry.expires_at as string) < new Date();
    if (expired || (entry as { otp: string } | null)?.otp !== submittedOtp) {
      throw appError('Invalid or expired verification code', 401, 'OTP_INVALID');
    }

    // Delete after successful verification (single-use)
    await supabase.from('otp_code').delete().eq('key', key);

    // Find existing buyer or create a new one
    let buyer: { id: string; name: string; whatsappNumber: string } | null = null;

    const { data: existing } = await supabase
      .from('buyer')
      .select('id, name, whatsappNumber')
      .eq('tenantId', t.id)
      .eq('whatsappNumber', phone)
      .maybeSingle();

    if (existing) {
      buyer = existing as { id: string; name: string; whatsappNumber: string };
    } else {
      const { data: created, error } = await supabase
        .from('buyer')
        .insert({ tenantId: t.id, whatsappNumber: phone, name: phone, updatedAt: new Date().toISOString() })
        .select('id, name, whatsappNumber')
        .single();
      if (error || !created) throw appError('Failed to identify buyer', 500, 'INTERNAL_ERROR');
      buyer = created as { id: string; name: string; whatsappNumber: string };
    }

    if (!buyer) throw appError('Failed to identify buyer', 500, 'INTERNAL_ERROR');

    const b = buyer;

    const secret = process.env['JWT_SECRET'];
    if (!secret) throw new Error('JWT_SECRET is not configured');

    const token = jwt.sign(
      { sub: b.id, type: 'BUYER', tenantId: t.id, whatsappNumber: phone },
      secret,
      { expiresIn: '30d' },
    );

    return {
      token,
      buyer: {
        id: b.id,
        name: b.name,
        whatsappNumber: b.whatsappNumber,
        tenantId: t.id,
        tenantSlug: t.slug,
        tenantName: t.name,
      },
    };
  },
};
