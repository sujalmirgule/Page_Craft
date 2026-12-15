import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Layers,
  LayoutDashboard,
  Sparkles,
  Palette,
  CreditCard,
  Globe,
  ShieldAlert,
  Bell,
  LogOut,
  Check,
  Menu,
  X,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { apiRequest } from '../lib/api';
import { VoiceAiAssistant } from './VoiceAiAssistant';

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  linkUrl?: string;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, workspaces, activeWorkspaceId, setActiveWorkspaceId, logout } = useAuthStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const notifQuery = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () =>
      apiRequest<{ items: NotificationItem[]; unreadCount: number }>('/notifications'),
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const unreadCount = notifQuery.data?.unreadCount || 0;
  const notifications = notifQuery.data?.items || [];

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      await notifQuery.refetch();
    } catch {
      // ignore
    }
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, auth: true },
    { to: '/showcase', label: 'Showcase', icon: Sparkles, auth: false },
    { to: '/designs', label: 'Designs', icon: Palette, auth: false },
    { to: '/billing', label: 'Billing', icon: CreditCard, auth: true },
    { to: '/settings/domains', label: 'Domains', icon: Globe, auth: true },
  ];

  const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  return (
    <div className="min-h-screen bg-[#0A0D10] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 h-16 border-b border-[#1E2630] bg-[#0D1117]/95 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center group-hover:border-emerald-400 transition-colors">
              <Layers className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="font-bold tracking-tight text-sm text-white">
              PAGE<span className="text-emerald-400">CRAFT</span>
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {navItems
              .filter((item) => !item.auth || Boolean(user))
              .map((item) => {
                const active = location.pathname.startsWith(item.to);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            {isAdmin && (
              <Link
                to="/admin"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  location.pathname.startsWith('/admin')
                    ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                    : 'text-violet-300/80 hover:text-violet-200 hover:bg-violet-500/10'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              {workspaces.length > 0 && (
                <select
                  aria-label="Active workspace"
                  value={activeWorkspaceId || ''}
                  onChange={(e) => setActiveWorkspaceId(e.target.value)}
                  className="hidden sm:block max-w-[150px] truncate bg-[#11161C] border border-[#1E2630] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  {workspaces.map((ws: any) => (
                    <option key={ws._id || ws.id} value={ws._id || ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative p-2 rounded-lg border border-[#1E2630] bg-[#11161C] hover:border-slate-600 text-slate-300 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-[#0A0D10] text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#1E2630] bg-[#11161C] shadow-2xl p-3 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#1E2630]">
                      <span className="text-xs font-semibold text-white">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[11px] text-emerald-400 hover:underline flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n._id}
                            className={`p-2 rounded-lg text-xs border ${
                              n.read
                                ? 'border-transparent bg-slate-900/40 text-slate-400'
                                : 'border-emerald-500/25 bg-emerald-950/20 text-slate-200'
                            }`}
                          >
                            <p className="font-semibold">{n.title}</p>
                            <p className="text-[11px] opacity-80 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#1E2630]">
                <div className="text-right">
                  <p className="text-xs font-medium text-white leading-tight">{user.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                    {user.plan} plan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2 rounded-lg border border-[#1E2630] bg-[#11161C] hover:border-rose-500/50 hover:text-rose-300 text-slate-400 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0A0D10] text-xs font-semibold transition-colors"
              >
                Start Free
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#1E2630] bg-[#11161C] text-slate-300"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-[#1E2630] bg-[#0D1117] px-4 py-3 space-y-1">
          {navItems
            .filter((item) => !item.auth || Boolean(user))
            .map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-slate-800/60"
              >
                {item.label}
              </Link>
            ))}
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-xs font-medium text-violet-300 hover:bg-violet-500/10"
            >
              Admin Console
            </Link>
          )}
        </div>
      )}

      <main className="flex-1 flex flex-col">{children}</main>
      <VoiceAiAssistant />
    </div>
  );
};
