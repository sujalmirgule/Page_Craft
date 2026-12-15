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
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-emerald-400" /> Billing, Plans & Creator Revenue
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Current Tier: <span className="uppercase text-emerald-400 font-semibold">{currentPlan}</span> • Creator Design Revenue Split: 70% Creator / 30% Pagecraft
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5">
            <p className="text-xs text-slate-400">Portfolios Usage</p>
            <p className="text-2xl font-bold text-white mt-1">
              {data?.usage?.portfoliosCount ?? 0} / {data?.entitlements?.maxPortfolios ?? 1}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5">
            <p className="text-xs text-slate-400">Monthly Gemini AI Quota</p>
            <p className="text-2xl font-bold text-white mt-1">
              {data?.usage?.aiRequestsThisMonth ?? 0} / {data?.usage?.aiLimit ?? 5}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5">
            <p className="text-xs text-slate-400">Creator Design Earnings (70%)</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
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
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-4 ${
                  isActive ? 'border-emerald-500/60 bg-emerald-950/15' : 'border-[#1E2630] bg-[#11161C]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-white capitalize">{spec?.name || tierKey}</h2>
                    <span className="text-lg font-bold text-emerald-400">
                      ₹{spec?.priceMonthlyInr ?? 0}/mo
                    </span>
                  </div>
                  <ul className="text-xs text-slate-300 space-y-1.5">
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Up to {spec?.maxPortfolios} portfolios</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> {spec?.aiRequestsPerMonth} AI requests/month</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Custom Domains: {spec?.customDomainsAllowed ? 'Included' : 'Pro+'}</li>
                    <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> ATS Server PDF: {spec?.atsPdfExportAllowed ? 'Included' : 'Pro+'}</li>
                  </ul>
                </div>

                {tierKey !== 'free' && !isActive && (
                  <button
                    type="button"
                    onClick={() => handleUpgrade(tierKey)}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0A0D10] text-xs font-semibold"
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
