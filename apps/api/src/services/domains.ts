import crypto from 'node:crypto';
import dns from 'node:dns/promises';

const DOMAIN_REGEX = /^(?!-)(?:[a-z0-9-]{1,63}\.)+[a-z]{2,24}$/;

export function normalizeCustomDomain(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .replace(/\.$/, '');
}

export function isValidCustomDomain(domain: string): boolean {
  if (!domain || domain.length > 253) return false;
  if (domain === 'localhost' || domain.endsWith('.local') || /^\d+\.\d+\.\d+\.\d+$/.test(domain)) {
    return false;
  }
  return DOMAIN_REGEX.test(domain);
}

export function generateDomainVerificationToken(): string {
  return `pagecraft-verify=${crypto.randomBytes(16).toString('hex')}`;
}

export async function verifyCustomDomainDns(
  domain: string,
  expectedToken: string,
  expectedCnameTarget: string
): Promise<{
  verified: boolean;
  txtMatched: boolean;
  cnameMatched: boolean;
  error?: string;
}> {
  let txtMatched = false;
  let cnameMatched = false;

  try {
    const txtRecords = await dns.resolveTxt(`_pagecraft-verify.${domain}`);
    const flatTxt = txtRecords.map((chunks) => chunks.join(''));
    txtMatched = flatTxt.some((entry) => entry.trim() === expectedToken);
  } catch {
    txtMatched = false;
  }

  try {
    const cnameRecords = await dns.resolveCname(domain);
    const targetLower = expectedCnameTarget.toLowerCase();
    cnameMatched = cnameRecords.some((c) => c.toLowerCase().replace(/\.$/, '') === targetLower);
  } catch {
    cnameMatched = false;
  }

  const verified = txtMatched || cnameMatched;
  return {
    verified,
    txtMatched,
    cnameMatched,
    ...(!verified
      ? {
          error: `Neither TXT _pagecraft-verify.${domain} (${expectedToken}) nor CNAME ${domain} -> ${expectedCnameTarget} could be verified via DNS.`,
        }
      : {}),
  };
}
