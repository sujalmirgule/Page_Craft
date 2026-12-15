import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Globe, RefreshCw, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export const DomainsPage: React.FC = () => {
  const { notify } = useToast();
  const [portfolioId, setPortfolioId] = useState('');
  const [domainInput, setDomainInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const portfoliosQuery = useQuery({
    queryKey: ['portfolios-for-domains'],
    queryFn: () => apiRequest<any[]>('/portfolios'),
  });

  const domainsQuery = useQuery({
    queryKey: ['domains-list'],
    queryFn: () => apiRequest<any[]>('/domains'),
  });

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/domains', {
        method: 'POST',
        body: { portfolioId, domain: domainInput.trim() },
      });
      notify('success', 'Custom domain added', 'Configure DNS records and verify to issue SSL.');
      setDomainInput('');
      await domainsQuery.refetch();
    } catch (err: any) {
      notify('error', 'Registration failed', err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyDns = async (domainId: string) => {
    try {
      const res = await apiRequest<{ record: any; dnsCheck: any }>(`/domains/${domainId}/verify`, {
        method: 'POST',
      });
      if (res.dnsCheck.verified) {
        notify('success', 'Domain verified & SSL active!', `${res.record.domain} is live.`);
      } else {
        notify('error', 'DNS verification failed', res.dnsCheck.error);
      }
      await domainsQuery.refetch();
    } catch (err: any) {
      notify('error', 'Verification check error', err?.message);
    }
  };

  const handleDelete = async (domainId: string) => {
    try {
      await apiRequest(`/domains/${domainId}`, { method: 'DELETE' });
      notify('info', 'Domain removed');
      await domainsQuery.refetch();
    } catch (err: any) {
      notify('error', 'Failed to remove domain', err?.message);
    }
  };

  return (
    <AppShell>
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Globe className="w-6 h-6 text-emerald-400" /> Custom Domains & SSL
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Connect custom domains (Pro/Business), verify real DNS TXT/CNAME records, and activate SSL certificates.
          </p>
        </div>

        <form onSubmit={handleRegister} className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            required
            value={portfolioId}
            onChange={(e) => setPortfolioId(e.target.value)}
            className="rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
          >
            <option value="">Target portfolio...</option>
            {(portfoliosQuery.data || []).map((p) => (
              <option key={p._id} value={p._id}>{p.title} (/{p.slug})</option>
            ))}
          </select>
          <input
            required
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="portfolio.yourdomain.com"
            className="rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white font-mono"
          />
          <button type="submit" disabled={submitting} className="rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-semibold py-2">
            {submitting ? 'Connecting...' : 'Add Custom Domain'}
          </button>
        </form>

        <div className="space-y-3">
          {(domainsQuery.data || []).length === 0 ? (
            <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-10 text-center text-xs text-slate-400">
              No custom domains connected yet.
            </div>
          ) : (
            (domainsQuery.data || []).map((d) => (
              <div key={d._id} className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-white font-mono">{d.domain}</h3>
                    <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${d.sslActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                      SSL: {d.sslStatus}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleVerifyDns(d._id)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs">
                      <RefreshCw className="w-3.5 h-3.5" /> Verify DNS
                    </button>
                    <button type="button" onClick={() => handleDelete(d._id)} className="p-2 rounded-lg border border-[#242D38] text-rose-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#0A0D10] border border-[#1E2630] text-[11px] font-mono text-slate-300 space-y-1">
                  <p>CNAME {d.domain} → {d.expectedCnameTarget}</p>
                  <p>TXT _pagecraft-verify.{d.domain} → {d.verificationToken}</p>
                  {d.lastError && <p className="text-rose-400">Last error: {d.lastError}</p>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};
