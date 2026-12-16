import { ProviderNotConfiguredError } from './entitlements.js';

export interface EmailSendInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export function isEmailProviderConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY || '').trim());
}

/**
 * Sends transactional emails (password reset, invitations) using Resend REST API.
 * Strictly requires RESEND_API_KEY; never simulates email delivery when unconfigured.
 */
export async function sendTransactionalEmail(input: EmailSendInput): Promise<{ messageId: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'Pagecraft <onboarding@resend.dev>').trim();

  if (!apiKey) {
    throw new ProviderNotConfiguredError(
      'EMAIL_PROVIDER_NOT_CONFIGURED',
      'Transactional email provider (RESEND_API_KEY) is not configured on the server.'
    );
  }

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`EMAIL_SEND_FAILED: HTTP ${resp.status} ${errText.slice(0, 160)}`);
  }

  const json = (await resp.json()) as { id?: string };
  return { messageId: json.id || 'sent' };
}
