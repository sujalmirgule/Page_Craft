import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

interface TrashEntry {
  _id: string;
  originalPortfolioId: string;
  originalSlug: string;
  title: string;
  deletedAt: string;
  expiresAt: string;
}

export const TrashPage: React.FC = () => {
  const qc = useQueryClient();
  const { user, activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();

  const trashQuery = useQuery({
    queryKey: ['trash', activeWorkspaceId],
    queryFn: () => apiRequest<TrashEntry[]>('/trash'),
    enabled: Boolean(user),
  });

  const handleRestore = async (entry: TrashEntry) => {
    try {
      await apiRequest(`/trash/${entry._id}/restore`, { method: 'POST', body: {} });
      notify('success', 'Portfolio restored', `"${entry.title}" is active again.`);
      await qc.invalidateQueries({ queryKey: ['trash'] });
      await qc.invalidateQueries({ queryKey: ['portfolios'] });
      await qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    } catch (err: any) {
      notify('error', 'Restore failed', err?.message || 'Permission denied');
    }
  };

  const handlePurge = async (entry: TrashEntry) => {
    try {
      await apiRequest(`/trash/${entry._id}`, { method: 'DELETE' });
      notify('success', 'Permanently deleted', `"${entry.title}" was permanently removed.`);
      await qc.invalidateQueries({ queryKey: ['trash'] });
    } catch (err: any) {
      notify('error', 'Purge failed', err?.message || 'Permission denied');
    }
  };

  const items = trashQuery.data || [];

  return (
    <AppShell pageTitle="Trash">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="font-editorial text-3xl text-[#191A16] flex items-center gap-2.5">
            <Trash2 className="w-6 h-6 text-[#777B52]" /> 7-Day Recoverable Trash
          </h1>
          <p className="text-xs text-[#4D4F40] mt-1">
            Deleted portfolios stay recoverable here for 7 days with all pages, blocks, and freeform layouts preserved.
          </p>
        </div>

        {trashQuery.isLoading ? (
          <div className="py-12 flex items-center gap-2 text-xs text-[#4D4F40]">
            <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading trashed portfolios...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-12 text-center text-xs text-[#4D4F40]">
            Trash is empty. No deleted portfolios await recovery.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((entry) => (
              <div
                key={entry._id}
                className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <h2 className="text-sm font-semibold text-[#191A16]">{entry.title}</h2>
                  <p className="text-xs font-mono text-[#4D4F40]">
                    /{entry.originalSlug} · Expires {new Date(entry.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRestore(entry)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePurge(entry)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-rose-300 bg-rose-50 text-rose-800 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
