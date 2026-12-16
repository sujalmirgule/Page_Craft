import crypto from 'node:crypto';
import { ProviderNotConfiguredError } from './entitlements.js';

export interface RazorpayConfig {
  keyId?: string;
  keySecret?: string;
  webhookSecret?: string;
}

export function resolveRazorpayCredentials(cfg?: RazorpayConfig): {
  keyId: string;
  keySecret: string;
  webhookSecret?: string;
} {
  const keyId = cfg?.keyId || process.env.RAZORPAY_KEY_ID;
  const keySecret = cfg?.keySecret || process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = cfg?.webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!keyId || !keySecret) {
    throw new ProviderNotConfiguredError(
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
      'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.'
    );
  }

  return { keyId: keyId.trim(), keySecret: keySecret.trim(), webhookSecret: webhookSecret?.trim() };
}

export async function createRazorpayOrder(
  params: { amountInr: number; receipt: string; notes?: Record<string, string> },
  cfg?: RazorpayConfig
): Promise<{ id: string; amount: number; currency: string; receipt: string; status: string }> {
  const { keyId, keySecret } = resolveRazorpayCredentials(cfg);
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const resp = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(params.amountInr * 100), // Paise
      currency: 'INR',
      receipt: params.receipt.slice(0, 40),
      notes: params.notes || {},
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`RAZORPAY_ORDER_FAILED: HTTP ${resp.status} ${errText.slice(0, 200)}`);
  }

  return (await resp.json()) as {
    id: string;
    amount: number;
    currency: string;
    receipt: string;
    status: string;
  };
}

export function verifyRazorpayPaymentSignature(
  params: { orderId: string; paymentId: string; signature: string },
  cfg?: RazorpayConfig
): boolean {
  const { keySecret } = resolveRazorpayCredentials(cfg);
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(params.signature || '', 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  headerSignature: string,
  cfg?: RazorpayConfig
): boolean {
  const secret = cfg?.webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    throw new ProviderNotConfiguredError(
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
      'Razorpay webhook secret is not configured.'
    );
  }
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(headerSignature || '', 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function calculateRevenueSplit(amountInr: number): {
  platformFeeInr: number;
  creatorShareInr: number;
} {
  const platformFeeInr = Math.round(amountInr * 0.3);
  const creatorShareInr = Math.max(0, amountInr - platformFeeInr);
  return { platformFeeInr, creatorShareInr };
}
