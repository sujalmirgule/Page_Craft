import type { PlanTier } from '@pagecraft/types';

export interface PlanEntitlements {
  tier: PlanTier;
  name: string;
  priceMonthlyInr: number;
  maxPortfolios: number;
  maxCollaboratorsPerWorkspace: number;
  customDomainsAllowed: boolean;
  atsPdfExportAllowed: boolean;
  aiRequestsPerMonth: number;
  maxVisibleVersionSnapshots: number;
  analyticsRetentionDays: number;
}

export const PLAN_ENTITLEMENTS: Record<PlanTier, PlanEntitlements> = {
  free: {
    tier: 'free',
    name: 'Starter Free',
    priceMonthlyInr: 0,
    maxPortfolios: 1,
    maxCollaboratorsPerWorkspace: 1,
    customDomainsAllowed: false,
    atsPdfExportAllowed: false,
    aiRequestsPerMonth: 5,
    maxVisibleVersionSnapshots: 5,
    analyticsRetentionDays: 30,
  },
  pro: {
    tier: 'pro',
    name: 'Pro Creator',
    priceMonthlyInr: 499,
    maxPortfolios: 10,
    maxCollaboratorsPerWorkspace: 5,
    customDomainsAllowed: true,
    atsPdfExportAllowed: true,
    aiRequestsPerMonth: 100,
    maxVisibleVersionSnapshots: 5,
    analyticsRetentionDays: 180,
  },
  business: {
    tier: 'business',
    name: 'Business Studio',
    priceMonthlyInr: 1499,
    maxPortfolios: 50,
    maxCollaboratorsPerWorkspace: 50,
    customDomainsAllowed: true,
    atsPdfExportAllowed: true,
    aiRequestsPerMonth: 1000,
    maxVisibleVersionSnapshots: 5,
    analyticsRetentionDays: 365,
  },
};

export function getPlanEntitlements(plan: PlanTier | undefined): PlanEntitlements {
  return PLAN_ENTITLEMENTS[plan ?? 'free'] || PLAN_ENTITLEMENTS.free;
}

export class ProviderNotConfiguredError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ProviderNotConfiguredError';
    this.code = code;
  }
}
