import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert, Ban, CheckCircle } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export const AdminPage: React.FC = () => {
  const { notify } = useToast();

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiRequest<any>('/admin/overview'),
  });

  const modQuery = useQuery({
    queryKey: ['admin-moderation'],
    queryFn: () => apiRequest<any>('/admin/moderation'),
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiRequest<any[]>('/admin/users'),
  });

  const handleModerate = async (kind: 'showcase' | 'design' | 'comment', id: string, status: string) => {
    try {
      await apiRequest(`/admin/moderation/${kind}/${id}`, {
        method: 'PATCH',
        body: { status },
      });
      notify('success', 'Moderation updated', `${kind} item marked ${status}.`);
      await modQuery.refetch();
    } catch (err: any) {
      notify('error', 'Moderation failed', err?.message);
    }
  };

  const handleToggleUser = async (userId: string, nextActive: boolean) => {
    try {
      await apiRequest(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: { isActive: nextActive, ...(nextActive ? {} : { bannedReason: 'Admin policy action' }) },
      });
      notify('success', 'User status updated');
      await usersQuery.refetch();
    } catch (err: any) {
      notify('error', 'Action failed', err?.message);
    }
  };

  const overview = overviewQuery.data;

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-violet-400" /> Super Admin Console
          </h1>
          <p className="text-xs text-slate-400 mt-1">Platform-wide metrics, Showcase & Design moderation, user enforcement, and audit trails.</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Users', val: overview?.users?.total ?? 0 },
            { label: 'Draft Portfolios', val: overview?.portfolios?.drafts ?? 0 },
            { label: 'Published Sites', val: overview?.portfolios?.published ?? 0 },
            { label: 'Revenue Captured', val: `₹${overview?.totalRevenueInr ?? 0}` },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5">
              <p className="text-xs text-slate-400">{k.label}</p>
              <p className="text-2xl font-bold text-white mt-1">{k.val}</p>
            </div>
          ))}
        </div>

        {/* Moderation Panel */}
        <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">Showcase & Design Moderation</h2>
          <div className="space-y-2 text-xs">
            {(modQuery.data?.showcaseEntries || []).map((item: any) => (
              <div key={item._id} className="p-3 rounded-xl bg-[#0A0D10] border border-[#1E2630] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-emerald-400 font-semibold">[Showcase]</span> {item.title} — <span className="uppercase">{item.moderationStatus}</span>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => handleModerate('showcase', item._id, 'approved')} className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-300">Approve</button>
                  <button type="button" onClick={() => handleModerate('showcase', item._id, 'flagged')} className="px-2 py-1 rounded bg-amber-500/15 text-amber-300">Flag</button>
                  <button type="button" onClick={() => handleModerate('showcase', item._id, 'removed')} className="px-2 py-1 rounded bg-rose-500/15 text-rose-300">Remove</button>
                </div>
              </div>
            ))}
            {(modQuery.data?.reusableDesigns || []).map((item: any) => (
              <div key={item._id} className="p-3 rounded-xl bg-[#0A0D10] border border-[#1E2630] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-violet-400 font-semibold">[Design]</span> {item.title} — <span className="uppercase">{item.moderationStatus}</span>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => handleModerate('design', item._id, 'approved')} className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-300">Approve</button>
                  <button type="button" onClick={() => handleModerate('design', item._id, 'removed')} className="px-2 py-1 rounded bg-rose-500/15 text-rose-300">Remove</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* User Enforcement */}
        <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">Accounts & Session Revocation</h2>
          <div className="space-y-2 text-xs">
            {(usersQuery.data || []).map((u) => (
              <div key={u._id} className="p-3 rounded-xl bg-[#0A0D10] border border-[#1E2630] flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-white">{u.name}</span> ({u.email}) — <span className="uppercase text-emerald-400">{u.plan}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleUser(u._id, !u.isActive)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${u.isActive ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}`}
                >
                  {u.isActive ? <><Ban className="w-3 h-3" /> Suspend</> : <><CheckCircle className="w-3 h-3" /> Reactivate</>}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
