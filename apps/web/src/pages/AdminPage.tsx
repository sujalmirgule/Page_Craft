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
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-[#777B52]" /> Super Admin Console
          </h1>
          <p className="text-xs text-[#4D4F40] mt-1">Platform-wide metrics, Showcase & Design moderation, user enforcement, and audit trails.</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Users', val: overview?.users?.total ?? 0 },
            { label: 'Draft Portfolios', val: overview?.portfolios?.drafts ?? 0 },
            { label: 'Published Sites', val: overview?.portfolios?.published ?? 0 },
            { label: 'Revenue Captured', val: `₹${overview?.totalRevenueInr ?? 0}` },
          ].map((k) => (
            <div key={k.label} className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 shadow-sm">
              <p className="text-xs text-[#4D4F40]">{k.label}</p>
              <p className="font-editorial text-3xl text-[#191A16] mt-1">{k.val}</p>
            </div>
          ))}
        </div>

        {/* Moderation Panel */}
        <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#191A16]">Showcase & Design Moderation</h2>
          <div className="space-y-2 text-xs">
            {(modQuery.data?.showcaseEntries || []).map((item: any) => (
              <div key={item._id} className="p-3 rounded-2xl bg-[#FFF8E8] border border-[#E7E0D0] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[#777B52] font-bold">[Showcase]</span> {item.title} — <span className="uppercase font-semibold">{item.moderationStatus}</span>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => handleModerate('showcase', item._id, 'approved')} className="px-3 py-1 rounded-full bg-[#777B52] text-[#FFF8E8] font-semibold">Approve</button>
                  <button type="button" onClick={() => handleModerate('showcase', item._id, 'flagged')} className="px-3 py-1 rounded-full bg-[#F4D76B] text-[#191A16] font-semibold">Flag</button>
                  <button type="button" onClick={() => handleModerate('showcase', item._id, 'removed')} className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">Remove</button>
                </div>
              </div>
            ))}
            {(modQuery.data?.reusableDesigns || []).map((item: any) => (
              <div key={item._id} className="p-3 rounded-2xl bg-[#FFF8E8] border border-[#E7E0D0] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[#191A16] font-bold">[Design]</span> {item.title} — <span className="uppercase font-semibold">{item.moderationStatus}</span>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => handleModerate('design', item._id, 'approved')} className="px-3 py-1 rounded-full bg-[#777B52] text-[#FFF8E8] font-semibold">Approve</button>
                  <button type="button" onClick={() => handleModerate('design', item._id, 'removed')} className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">Remove</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* User Enforcement */}
        <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#191A16]">Accounts & Session Revocation</h2>
          <div className="space-y-2 text-xs">
            {(usersQuery.data || []).map((u) => (
              <div key={u._id} className="p-3 rounded-2xl bg-[#FFF8E8] border border-[#E7E0D0] flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#191A16]">{u.name}</span> ({u.email}) — <span className="uppercase font-bold text-[#777B52]">{u.plan}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleUser(u._id, !u.isActive)}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-semibold ${u.isActive ? 'bg-rose-100 text-rose-800' : 'bg-[#777B52] text-[#FFF8E8]'}`}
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
