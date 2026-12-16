import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { can, type Role } from '@pagecraft/permissions';
import {
  BarChart3,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FolderOpen,
  Layers,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

interface PortfolioRow {
  _id: string;
  id?: string;
  title: string;
  slug: string;
  editorMode?: string;
  isPublished: boolean;
  updatedAt: string;
  pages: any[];
}

export const PortfoliosPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, workspaces, activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const portfoliosQuery = useQuery({
    queryKey: ['portfolios', activeWorkspaceId],
    queryFn: () =>
      apiRequest<PortfolioRow[]>(
        activeWorkspaceId ? `/portfolios?workspaceId=${activeWorkspaceId}` : '/portfolios'
      ),
    enabled: Boolean(user),
  });

  const activeWorkspace: any = workspaces.find((w: any) => (w._id || w.id) === activeWorkspaceId) || workspaces[0];
  const effectiveRole: Role = useMemo(() => {
    if (!user) return 'viewer';
    if (user.role === 'super_admin' || user.role === 'admin') return user.role;
    const m = (activeWorkspace?.members || []).find((x: any) => String(x.userId) === String(user.id));
    return (m?.role as Role) || 'owner';
  }, [user, activeWorkspace]);

  const filtered = useMemo(() => {
    const items = portfoliosQuery.data || [];
    return items.filter((p) => {
      if (statusFilter === 'published' && !p.isPublished) return false;
      if (statusFilter === 'draft' && p.isPublished) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!`${p.title} ${p.slug}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [portfoliosQuery.data, statusFilter, search]);

  const handleDuplicate = async (item: PortfolioRow) => {
    try {
      const cloned = await apiRequest<PortfolioRow>(`/portfolios/${item._id || item.id}/duplicate`, {
        method: 'POST',
        body: {},
      });
      notify('success', 'Portfolio duplicated', `Created "${cloned.title}".`);
      await qc.invalidateQueries({ queryKey: ['portfolios'] });
    } catch (err: any) {
      notify('error', 'Duplication failed', err?.message || 'Permission or plan limit reached.');
    }
  };

  const handleTrash = async (item: PortfolioRow) => {
    try {
      await apiRequest(`/portfolios/${item._id || item.id}`, { method: 'DELETE' });
      notify('info', 'Moved to 7-day Trash', `"${item.title}" can be restored from Trash within 7 days.`);
      await qc.invalidateQueries({ queryKey: ['portfolios'] });
      await qc.invalidateQueries({ queryKey: ['trash'] });
      await qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    } catch (err: any) {
      notify('error', 'Delete failed', err?.message || 'Only workspace owners can delete portfolios.');
    }
  };

  return (
    <AppShell pageTitle="Portfolios">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl text-[#191A16] flex items-center gap-2.5">
              <Layers className="w-6 h-6 text-[#777B52]" /> Workspace Portfolios
            </h1>
            <p className="text-xs text-[#4D4F40] mt-1">
              Build with 15 editorial templates, structured blocks, hybrid freeform canvas elements, or AI drafts.
            </p>
          </div>
          {can(effectiveRole, 'portfolio:create') && (
            <button
              type="button"
              onClick={() => navigate('/portfolios/create')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" /> New Portfolio
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#6B6D5E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search portfolios by title or URL slug..."
              className="w-full rounded-full border border-[#E7E0D0] bg-[#FFFDF7] pl-9 pr-4 py-2 text-xs text-[#191A16]"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(['all', 'published', 'draft'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold capitalize ${
                  statusFilter === st ? 'bg-[#777B52] text-[#FFF8E8]' : 'border border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {portfoliosQuery.isLoading ? (
          <div className="py-16 flex items-center justify-center text-[#4D4F40] text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading portfolios...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#777B52]/40 bg-[#FFFDF7] p-12 text-center space-y-3">
            <FolderOpen className="w-10 h-10 text-[#777B52] mx-auto" />
            <h2 className="font-editorial text-2xl text-[#191A16]">No matching portfolios found</h2>
            <p className="text-xs text-[#4D4F40] max-w-md mx-auto">
              Create a new portfolio from templates, start blank in Hybrid Freeform Studio, or explore Reusable Designs.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <Link to="/portfolios/create" className="px-5 py-2 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold">
                Create Portfolio
              </Link>
              <Link to="/designs" className="px-5 py-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#191A16] text-xs font-semibold">
                Browse 15 Templates
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((item) => {
              const id = item._id || item.id;
              return (
                <div
                  key={id}
                  className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 flex flex-col justify-between gap-4 hover:border-[#777B52] hover:shadow-md transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-[#191A16] truncate">{item.title}</h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                          item.isPublished ? 'bg-[#777B52] text-[#FFF8E8]' : 'bg-[#F5EFE0] text-[#4D4F40] border border-[#E7E0D0]'
                        }`}
                      >
                        {item.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-mono text-[#777B52] truncate">/{item.slug}</p>
                      <span className="px-2 py-0.5 rounded-full bg-[#FAF6EA] border border-[#E7E0D0] text-[10px] uppercase font-semibold text-[#615F52]">
                        {item.editorMode || 'blocks'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4D4F40]">
                      {item.pages?.length || 1} page(s) · Updated {new Date(item.updatedAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#E7E0D0]">
                    <Link
                      to={`/editor/${id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Open Editor
                    </Link>
                    <Link
                      to={`/preview/${id}`}
                      title="Preview Draft"
                      className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#191A16] hover:border-[#777B52]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Link>
                    {item.isPublished && (
                      <Link
                        to={`/p/${item.slug}`}
                        title="Open Live Site"
                        className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#777B52] hover:border-[#777B52]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    )}
                    <Link
                      to={`/analytics/${id}`}
                      title="Analytics"
                      className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#191A16] hover:border-[#777B52]"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                    </Link>
                    {can(effectiveRole, 'portfolio:duplicate') && (
                      <button
                        type="button"
                        onClick={() => handleDuplicate(item)}
                        title="Duplicate"
                        className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#4D4F40] hover:text-[#191A16] hover:border-[#777B52]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {can(effectiveRole, 'portfolio:delete') && (
                      <button
                        type="button"
                        onClick={() => handleTrash(item)}
                        title="Move to 7-day Trash"
                        className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#4D4F40] hover:text-rose-700 hover:border-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
