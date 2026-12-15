import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, CheckCircle2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export const BillingPage: React.FC = () => {
  const { notify } = useToast();

  const billingQuery = useQuery({
    queryKey: ['billing-plans'],
    queryFn: () => apiRequest<any>('/billing/plans'),
  });

  const handleUpgrade = async (plan: 'pro' | 'business') => {
    try {
      const res = await apiRequest<any>('/billing/checkout-order', {
        method: 'POST',
        body: { plan },
      });
      notify(
        'info',
        'Razorpay Order Created',
        `Order ${res.order?.id} initialized. Complete checkout using your Razorpay Checkout widget.`
      );
    } catch (err: any) {
      notify('error', 'Razorpay Checkout Unavailable', err?.message);
    }
  };

  const data = billingQuery.data;
  const currentPlan = data?.currentPlan || 'free';

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#777B52]">
            Plans & Monetization
          </span>
          <h1 className="font-editorial text-3xl text-[#191A16] mt-1 flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-[#777B52]" /> Billing, Plans & Creator Revenue
          </h1>
          <p className="text-xs text-[#615F52] mt-1">
            Current Tier: <span className="uppercase text-[#777B52] font-bold">{currentPlan}</span> • Creator Design Revenue Split: 70% Creator / 30% Pagecraft
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 shadow-editorial-sm">
            <p className="text-xs text-[#615F52]">Portfolios Usage</p>
            <p className="font-editorial text-3xl text-[#191A16] mt-1">
              {data?.usage?.portfoliosCount ?? 0} / {data?.entitlements?.maxPortfolios ?? 1}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 shadow-editorial-sm">
            <p className="text-xs text-[#615F52]">Monthly AI Requests Quota</p>
            <p className="font-editorial text-3xl text-[#191A16] mt-1">
              {data?.usage?.aiRequestsThisMonth ?? 0} / {data?.usage?.aiLimit ?? 5}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 shadow-editorial-sm">
            <p className="text-xs text-[#615F52]">Creator Design Earnings (70%)</p>
            <p className="font-editorial text-3xl text-[#777B52] mt-1">
              ₹{data?.creatorRevenue?.creatorEarningsInr ?? 0}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['free', 'pro', 'business'] as const).map((tierKey) => {
            const spec = data?.allPlans?.[tierKey];
            const isActive = currentPlan === tierKey;
            return (
              <div
                key={tierKey}
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-4 shadow-editorial-sm ${
                  isActive ? 'border-[#777B52] bg-[#F5EFE0]' : 'border-[#E7E0D0] bg-[#FFFDF7]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h2 className="font-editorial text-xl text-[#191A16] capitalize">{spec?.name || tierKey}</h2>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-[#777B52]/15 text-[#565A38] border border-[#777B52]/30">
                          Active
                        </span>
                      )}
                    </div>
                    <span className="text-lg font-bold text-[#191A16]">
                      ₹{spec?.priceMonthlyInr ?? 0}/mo
                    </span>
                  </div>
                  <ul className="text-xs text-[#3D3C34] space-y-2">
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#777B52]" /> Up to {spec?.maxPortfolios} portfolios</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#777B52]" /> {spec?.aiRequestsPerMonth} AI requests/month</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#777B52]" /> Custom Domains: {spec?.customDomainsAllowed ? 'Included' : 'Pro+'}</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#777B52]" /> ATS Server PDF: {spec?.atsPdfExportAllowed ? 'Included' : 'Pro+'}</li>
                  </ul>
                </div>

                {tierKey !== 'free' && !isActive && (
                  <button
                    type="button"
                    onClick={() => handleUpgrade(tierKey)}
                    className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] text-xs font-semibold shadow-sm transition-colors"
                  >
                    Upgrade via Razorpay
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
};
