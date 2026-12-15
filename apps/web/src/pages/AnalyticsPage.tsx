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
            <Link to="/dashboard" className="p-2 rounded-lg border border-[#1E2630] text-slate-300">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-400" /> Portfolio Analytics
              </h1>
              <p className="text-xs text-slate-400">Real visitor views, sessions, devices, sources, countries, browsers, and page metrics.</p>
            </div>
          </div>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-[#242D38] bg-[#11161C] px-3 py-2 text-xs text-slate-200"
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
            <div key={stat.label} className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5">
              <p className="text-xs text-slate-400">{stat.label}</p>
              <p className="text-3xl font-bold text-white mt-1">{stat.value}</p>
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
            <div key={panel.title} className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">{panel.title}</h2>
              {panel.items.length === 0 ? (
                <p className="text-xs text-slate-500">No recorded traffic yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {panel.items.map((item: any) => (
                    <div key={item.label} className="flex justify-between text-slate-300">
                      <span className="truncate capitalize">{item.label}</span>
                      <span className="font-mono text-emerald-400">{item.count}</span>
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
