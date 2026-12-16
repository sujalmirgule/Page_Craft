import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Check, ExternalLink, Loader2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuthStore();

  const notifQuery = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () =>
      apiRequest<{ items: any[]; unreadCount: number }>('/notifications'),
    enabled: Boolean(user),
  });

  const handleMarkAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    await notifQuery.refetch();
  };

  const items = notifQuery.data?.items || [];
  const unread = notifQuery.data?.unreadCount || 0;

  return (
    <AppShell pageTitle="Notifications">
      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-3xl text-[#191A16] flex items-center gap-2.5">
              <Bell className="w-6 h-6 text-[#777B52]" /> Notifications
            </h1>
            <p className="text-xs text-[#4D4F40] mt-1">{unread} unread alert(s)</p>
          </div>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold self-start sm:self-auto"
            >
              <Check className="w-3.5 h-3.5" /> Mark all read
            </button>
          )}
        </div>

        {notifQuery.isLoading ? (
          <div className="py-12 flex items-center gap-2 text-xs text-[#4D4F40]">
            <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading notifications...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-12 text-center text-xs text-[#4D4F40]">
            You are all caught up. Showcase ratings, comments, and workspace updates appear here.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n._id}
                className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.read ? 'border-[#E7E0D0] bg-[#FFFDF7]' : 'border-[#777B52]/50 bg-[#FAF6EA]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#191A16]">{n.title}</span>
                    {!n.read && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F4D76B] text-[#191A16] text-[9px] font-bold uppercase">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4D4F40]">{n.message}</p>
                </div>
                {n.linkUrl && (
                  <Link
                    to={n.linkUrl}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#777B52] hover:underline shrink-0"
                  >
                    Open <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
