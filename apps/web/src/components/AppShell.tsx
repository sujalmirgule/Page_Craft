import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Sparkles,
  Palette,
  FileText,
  UserCheck,
  Boxes,
  Layers,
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
import { PagecraftMark } from './landing/Navbar';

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
    { to: '/portfolios/create', label: 'Portfolio', icon: Layers, auth: true },
    { to: '/resumes', label: 'Resume', icon: FileText, auth: false },
    { to: '/profile', label: 'Profile', icon: UserCheck, auth: true },
    { to: '/components', label: 'My Components', icon: Boxes, auth: true },
    { to: '/showcase', label: 'Showcase', icon: Sparkles, auth: false },
    { to: '/designs', label: 'Templates', icon: Palette, auth: false },
    { to: '/settings/domains', label: 'Settings', icon: Globe, auth: true },
    { to: '/billing', label: 'Billing', icon: CreditCard, auth: true },
  ];

  const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  return (
    <div className="min-h-screen bg-[#FFF8E8] text-[#191A16] flex flex-col">
      <header className="sticky top-0 z-30 h-16 border-b border-[#E7E0D0] bg-[#FFF8E8]/95 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2.5 group">
            <PagecraftMark className="w-7 h-7 transition-transform group-hover:scale-105" />
            <span className="font-bold tracking-tight text-base text-[#191A16]">
              Pagecraft
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main navigation">
            {navItems
              .filter((item) => !item.auth || Boolean(user))
              .map((item) => {
                const active = location.pathname.startsWith(item.to);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#777B52] text-[#FFF8E8] shadow-sm'
                        : 'text-[#4D4F40] hover:text-[#191A16] hover:bg-[#F5EFE0]'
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
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  location.pathname.startsWith('/admin')
                    ? 'bg-[#191A16] text-[#F4D76B]'
                    : 'text-[#777B52] hover:text-[#191A16] hover:bg-[#F5EFE0]'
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
                  className="hidden sm:block max-w-[165px] truncate bg-[#FFFDF7] border border-[#E7E0D0] rounded-full px-3 py-1.5 text-xs font-medium text-[#191A16] focus:outline-none focus:border-[#777B52]"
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
                  className="relative p-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-[#191A16] transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F4D76B] border border-[#191A16]/15 text-[#191A16] text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-2xl p-3.5 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E7E0D0]">
                      <span className="text-xs font-bold text-[#191A16]">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[11px] font-semibold text-[#777B52] hover:underline flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-[#4D4F40] py-4 text-center">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n._id}
                            className={`p-2.5 rounded-xl text-xs border ${
                              n.read
                                ? 'border-[#E7E0D0] bg-[#F5EFE0]/50 text-[#4D4F40]'
                                : 'border-[#777B52]/40 bg-[#FFF8E8] text-[#191A16]'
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

              <div className="hidden sm:flex items-center gap-2 pl-2.5 border-l border-[#E7E0D0]">
                <div className="text-right">
                  <p className="text-xs font-semibold text-[#191A16] leading-tight">{user.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-[#777B52] font-bold">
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
                  className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-rose-400 hover:text-rose-700 text-[#4D4F40] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="whitespace-nowrap px-4 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-xs font-medium text-[#191A16]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="whitespace-nowrap px-4 py-1.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold transition-colors"
              >
                Start Free
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-[#E7E0D0] bg-[#FFFDF7] px-4 py-3 space-y-1">
          {navItems
            .filter((item) => !item.auth || Boolean(user))
            .map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-xl text-xs font-medium text-[#191A16] hover:bg-[#F5EFE0]"
              >
                {item.label}
              </Link>
            ))}
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-xl text-xs font-semibold text-[#777B52] hover:bg-[#F5EFE0]"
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
