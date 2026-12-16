import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BarChart3 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';

export const AnalyticsPage: React.FC = () => {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  const [days, setDays] = useState(30);

  const query = useQuery({
    queryKey: ['analytics', portfolioId, days],
    queryFn: () => apiRequest<any>(`/analytics/portfolios/${portfolioId}?days=${days}`),
    enabled: Boolean(portfolioId),
  });

  const data = query.data;

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="p-2.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:bg-[#F5EFE0] text-[#191A16]">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-editorial text-3xl text-[#191A16] flex items-center gap-2.5">
                <BarChart3 className="w-6 h-6 text-[#777B52]" /> Portfolio Analytics
              </h1>
              <p className="text-xs text-[#615F52] mt-0.5">Real visitor views, sessions, devices, sources, countries, browsers, and page metrics.</p>
            </div>
          </div>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-[#E7E0D0] bg-[#FFFDF7] px-3.5 py-2 text-xs font-medium text-[#191A16]"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Total Views', value: data?.summary?.views ?? 0 },
            { label: 'Unique Visitors', value: data?.summary?.visitors ?? 0 },
            { label: 'Sessions', value: data?.summary?.sessions ?? 0 },
          ].map((stat) => (
            <div key={stat.label} className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 shadow-sm">
              <p className="text-xs font-medium text-[#4D4F40]">{stat.label}</p>
              <p className="font-editorial text-4xl text-[#191A16] mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            { title: 'Devices', items: Object.entries(data?.devices || { desktop: 0, mobile: 0, tablet: 0 }).map(([k, v]) => ({ label: k, count: v as number })) },
            { title: 'Top Sources', items: (data?.sources || []).map((s: any) => ({ label: s.source, count: s.count })) },
            { title: 'Countries', items: (data?.countries || []).map((c: any) => ({ label: c.country, count: c.count })) },
            { title: 'Browsers', items: (data?.browsers || []).map((b: any) => ({ label: b.browser, count: b.count })) },
            { title: 'Top Pages', items: (data?.pages || []).map((p: any) => ({ label: p.pageSlug || '/', count: p.count })) },
          ].map((panel) => (
            <div key={panel.title} className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#191A16] border-b border-[#E7E0D0] pb-2">{panel.title}</h2>
              {panel.items.length === 0 ? (
                <p className="text-xs text-[#4D4F40]">No recorded traffic yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {panel.items.map((item: any) => (
                    <div key={item.label} className="flex justify-between text-[#191A16]">
                      <span className="truncate capitalize">{item.label}</span>
                      <span className="font-mono font-semibold text-[#777B52]">{item.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
