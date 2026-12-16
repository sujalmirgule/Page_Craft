import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { can, type Role } from '@pagecraft/permissions';
import {
  LayoutDashboard,
  Sparkles,
  Palette,
  FileText,
  UserCheck,
  Boxes,
  Layers,
  CreditCard,
  Settings,
  ShieldAlert,
  Bell,
  LogOut,
  Check,
  Menu,
  X,
  Users,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ChevronRight,
  ChevronDown,
  Plus,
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

interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefixes?: string[];
  visible?: boolean;
  badge?: string | number;
  subItems?: Array<{ to: string; label: string }>;
}

const SIDEBAR_STORAGE_KEY = 'pagecraft_sidebar_collapsed';

function resolveRouteMeta(pathname: string): { title: string; crumbs: Array<{ label: string; to?: string }> } {
  if (pathname.startsWith('/dashboard')) return { title: 'Dashboard', crumbs: [{ label: 'Workspace' }, { label: 'Dashboard' }] };
  if (pathname.startsWith('/portfolios/create')) {
    return {
      title: 'Create Portfolio',
      crumbs: [{ label: 'Portfolio', to: '/portfolios' }, { label: 'New Portfolio' }],
    };
  }
  if (pathname.startsWith('/portfolios')) return { title: 'Portfolios', crumbs: [{ label: 'Workspace' }, { label: 'Portfolio' }] };
  if (pathname.startsWith('/resumes/templates')) {
    return {
      title: 'Resume Templates',
      crumbs: [{ label: 'Resume', to: '/resumes' }, { label: 'Templates' }],
    };
  }
  if (pathname.startsWith('/resumes/')) {
    return {
      title: 'Resume Studio',
      crumbs: [{ label: 'Resume', to: '/resumes' }, { label: 'Editor' }],
    };
  }
  if (pathname.startsWith('/resumes')) return { title: 'Resume Studio', crumbs: [{ label: 'Workspace' }, { label: 'Resume' }] };
  if (pathname.startsWith('/profile')) return { title: 'Professional Profile', crumbs: [{ label: 'Workspace' }, { label: 'Profile' }] };
  if (pathname.startsWith('/components')) return { title: 'My Components', crumbs: [{ label: 'Workspace' }, { label: 'My Components' }] };
  if (pathname.startsWith('/designs')) return { title: 'Templates Gallery', crumbs: [{ label: 'Workspace' }, { label: 'Templates' }] };
  if (pathname.startsWith('/showcase')) return { title: 'Community Showcase', crumbs: [{ label: 'Workspace' }, { label: 'Showcase' }] };
  if (pathname.startsWith('/team')) return { title: 'Workspace Team', crumbs: [{ label: 'Management' }, { label: 'Workspace Team' }] };
  if (pathname.startsWith('/trash')) return { title: 'Trash (7-Day Recovery)', crumbs: [{ label: 'Management' }, { label: 'Trash' }] };
  if (pathname.startsWith('/notifications')) return { title: 'Notifications', crumbs: [{ label: 'Management' }, { label: 'Notifications' }] };
  if (pathname.startsWith('/billing')) return { title: 'Billing & Plans', crumbs: [{ label: 'Management' }, { label: 'Billing' }] };
  if (pathname.startsWith('/settings')) return { title: 'Settings & Domains', crumbs: [{ label: 'Management' }, { label: 'Settings' }] };
  if (pathname.startsWith('/analytics')) return { title: 'Portfolio Analytics', crumbs: [{ label: 'Portfolio', to: '/portfolios' }, { label: 'Analytics' }] };
  if (pathname.startsWith('/admin')) return { title: 'Admin Moderation', crumbs: [{ label: 'Management' }, { label: 'Admin' }] };
  return { title: 'Pagecraft', crumbs: [{ label: 'Workspace' }] };
}

export const AppShell: React.FC<{
  children: React.ReactNode;
  pageTitle?: string;
}> = ({ children, pageTitle }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isInitialized, workspaces, activeWorkspaceId, setActiveWorkspaceId, logout } = useAuthStore();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Close transient drawers on route transition
  useEffect(() => {
    setMobileDrawerOpen(false);
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setSearchFocused(false);
  }, [location.pathname]);

  // Escape key dismissal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      }
      return next;
    });
  };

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
      // ignore non-critical notification action error
    }
  };

  const activeWorkspace: any = useMemo(
    () => workspaces.find((w: any) => (w._id || w.id) === activeWorkspaceId) || workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  // Determine authenticated user's effective role inside active workspace for strict RBAC navigation
  const effectiveRole: Role = useMemo(() => {
    if (!user) return 'viewer';
    if (user.role === 'super_admin' || user.role === 'admin') return user.role;
    const member = (activeWorkspace?.members || []).find(
      (m: any) => String(m.userId) === String(user.id)
    );
    return (member?.role as Role) || 'owner';
  }, [user, activeWorkspace]);

  const workspaceItems: SidebarNavItem[] = useMemo(
    () => [
      {
        to: '/dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        matchPrefixes: ['/dashboard'],
      },
      {
        to: '/portfolios',
        label: 'Portfolio',
        icon: Layers,
        matchPrefixes: ['/portfolios', '/editor', '/preview', '/analytics'],
        subItems: [
          { to: '/portfolios', label: 'All Portfolios' },
          ...(can(effectiveRole, 'portfolio:create') ? [{ to: '/portfolios/create', label: 'New Portfolio' }] : []),
        ],
      },
      {
        to: '/resumes',
        label: 'Resume',
        icon: FileText,
        matchPrefixes: ['/resumes'],
        subItems: [
          { to: '/resumes', label: 'My Resumes' },
          { to: '/resumes/templates', label: '12 Resume Templates' },
        ],
      },
      {
        to: '/profile',
        label: 'Professional Profile',
        icon: UserCheck,
        matchPrefixes: ['/profile'],
      },
      {
        to: '/components',
        label: 'My Components',
        icon: Boxes,
        matchPrefixes: ['/components'],
      },
      {
        to: '/designs',
        label: 'Templates',
        icon: Palette,
        matchPrefixes: ['/designs'],
      },
      {
        to: '/showcase',
        label: 'Showcase',
        icon: Sparkles,
        matchPrefixes: ['/showcase'],
      },
    ],
    [effectiveRole]
  );

  const managementItems: SidebarNavItem[] = useMemo(
    () => [
      {
        to: '/team',
        label: 'Workspace Team',
        icon: Users,
        matchPrefixes: ['/team'],
        visible: true,
      },
      {
        to: '/trash',
        label: 'Trash',
        icon: Trash2,
        matchPrefixes: ['/trash'],
        visible: can(effectiveRole, 'portfolio:delete'),
      },
      {
        to: '/notifications',
        label: 'Notifications',
        icon: Bell,
        matchPrefixes: ['/notifications'],
        visible: true,
        badge: unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : undefined,
      },
      {
        to: '/billing',
        label: 'Billing',
        icon: CreditCard,
        matchPrefixes: ['/billing'],
        visible: can(effectiveRole, 'billing:manage'),
      },
      {
        to: '/settings',
        label: 'Settings',
        icon: Settings,
        matchPrefixes: ['/settings'],
        visible: true,
      },
      {
        to: '/admin',
        label: 'Admin Moderation',
        icon: ShieldAlert,
        matchPrefixes: ['/admin'],
        visible: user?.role === 'super_admin' || user?.role === 'admin',
      },
    ],
    [effectiveRole, unreadCount, user?.role]
  );

  const quickSearchTargets = useMemo(() => {
    const all = [...workspaceItems, ...managementItems.filter((i) => i.visible !== false)];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return all.slice(0, 6);
    return all.filter((i) => i.label.toLowerCase().includes(q));
  }, [workspaceItems, managementItems, searchQuery]);

  const routeMeta = resolveRouteMeta(location.pathname);

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] text-[#191A16] flex items-center justify-center text-xs font-medium text-[#4D4F40]">
        Loading workspace...
      </div>
    );
  }

  // Unauthenticated public browsing shell (Showcase / Designs / Resume Templates)
  if (!user) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] text-[#191A16] flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-[#E7E0D0] bg-[#FFF8E8]/95 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52] rounded-lg">
              <PagecraftMark className="w-7 h-7 transition-transform group-hover:scale-105" />
              <span className="font-bold tracking-tight text-base text-[#191A16]">Pagecraft</span>
            </Link>
            <nav className="hidden md:flex items-center gap-1.5" aria-label="Public gallery navigation">
              {[
                { to: '/designs', label: 'Templates' },
                { to: '/resumes/templates', label: 'Resume Templates' },
                { to: '/showcase', label: 'Showcase' },
              ].map((item) => {
                const active = location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      active ? 'bg-[#777B52] text-[#FFF8E8]' : 'text-[#4D4F40] hover:bg-[#F5EFE0] hover:text-[#191A16]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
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
        </header>
        <main className="flex-1 flex flex-col min-w-0">{children}</main>
      </div>
    );
  }

  const isNavActive = (item: SidebarNavItem) => {
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((p) => location.pathname.startsWith(p));
    }
    return location.pathname.startsWith(item.to);
  };

  const renderSidebarContent = (isMobileDrawer = false) => {
    const isCompact = !isMobileDrawer && collapsed;
    return (
      <div className="flex flex-col h-full">
        {/* Brand Header */}
        <div className={`h-16 px-4 flex items-center ${isCompact ? 'justify-center' : 'justify-between'} border-b border-[#E7E0D0] shrink-0`}>
          <Link
            to="/dashboard"
            title="Pagecraft Dashboard"
            className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52] rounded-lg"
          >
            <PagecraftMark className="w-7 h-7 shrink-0" />
            {!isCompact && (
              <span className="font-bold tracking-tight text-base text-[#191A16]">
                Pagecraft
              </span>
            )}
          </Link>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-[#4D4F40] hover:bg-[#EFE8D6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Independent Scrollable Nav */}
        <nav
          aria-label="Application sidebar"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-6"
        >
          {/* WORKSPACE SECTION */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7A7C6B]">
                Workspace
              </p>
            )}
            {workspaceItems.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item);
              return (
                <div key={item.to}>
                  <Link
                    to={item.to}
                    title={isCompact ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex items-center ${isCompact ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-xl text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52] ${
                      active
                        ? 'bg-[#777B52] text-[#FFF8E8] shadow-sm font-semibold'
                        : 'text-[#3F4135] hover:bg-[#EFE8D6] hover:text-[#191A16]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {isCompact && (
                      <span
                        role="tooltip"
                        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full ml-2.5 px-2.5 py-1 rounded-lg bg-[#191A16] text-[#FFF8E8] text-[11px] font-medium whitespace-nowrap shadow-lg z-50"
                      >
                        {item.label}
                      </span>
                    )}
                  </Link>

                  {!isCompact && active && item.subItems && (
                    <div className="mt-1 ml-6 pl-3 border-l border-[#DED6C3] space-y-0.5">
                      {item.subItems.map((sub) => {
                        const subActive = location.pathname === sub.to;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            className={`block px-2.5 py-1.5 rounded-lg text-[11px] transition-colors ${
                              subActive
                                ? 'bg-[#F4D76B]/55 text-[#191A16] font-semibold'
                                : 'text-[#5C5E4E] hover:text-[#191A16] hover:bg-[#EFE8D6]/60'
                            }`}
                          >
                            {sub.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* MANAGEMENT SECTION */}
          <div className="space-y-1 pt-4 border-t border-[#E7E0D0]">
            {!isCompact && (
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7A7C6B]">
                Management
              </p>
            )}
            {managementItems
              .filter((item) => item.visible !== false)
              .map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={isCompact ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex items-center ${isCompact ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-xl text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52] ${
                      active
                        ? 'bg-[#777B52] text-[#FFF8E8] shadow-sm font-semibold'
                        : 'text-[#3F4135] hover:bg-[#EFE8D6] hover:text-[#191A16]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCompact && item.badge !== undefined && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#F4D76B] text-[#191A16] text-[10px] font-bold leading-none">
                        {item.badge}
                      </span>
                    )}
                    {isCompact && (
                      <span
                        role="tooltip"
                        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full ml-2.5 px-2.5 py-1 rounded-lg bg-[#191A16] text-[#FFF8E8] text-[11px] font-medium whitespace-nowrap shadow-lg z-50"
                      >
                        {item.label}
                      </span>
                    )}
                  </Link>
                );
              })}
          </div>
        </nav>

        {/* Bottom Collapse Toggle */}
        {!isMobileDrawer && (
          <div className="p-3 border-t border-[#E7E0D0] shrink-0">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`w-full flex items-center ${isCompact ? 'justify-center px-2' : 'gap-2.5 px-3'} py-2 rounded-xl text-xs font-medium text-[#4D4F40] hover:bg-[#EFE8D6] hover:text-[#191A16] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52]`}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4 shrink-0" />
                  <span>Collapse sidebar</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FFF8E8] text-[#191A16] flex">
      {/* Persistent Collapsible Desktop Sidebar */}
      <aside
        data-testid="desktop-sidebar"
        className={`hidden lg:flex flex-col shrink-0 border-r border-[#E7E0D0] bg-[#FAF6EA] sticky top-0 h-screen z-30 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile & Tablet Slide-In Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#191A16]/45 backdrop-blur-[2px]"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            data-testid="mobile-sidebar-drawer"
            className="relative w-72 max-w-[82vw] h-full bg-[#FAF6EA] border-r border-[#E7E0D0] shadow-2xl z-10 flex flex-col"
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Right Main Column: Top Header + Scrollable Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 border-b border-[#E7E0D0] bg-[#FFF8E8]/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16] hover:border-[#777B52] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="hidden lg:flex items-center gap-1 text-[11px] text-[#6B6D5E] truncate">
                {routeMeta.crumbs.map((c, idx) => (
                  <React.Fragment key={c.label}>
                    {idx > 0 && <ChevronRight className="w-3 h-3 opacity-60 shrink-0" />}
                    {c.to ? (
                      <Link to={c.to} className="hover:text-[#191A16] font-medium whitespace-nowrap">
                        {c.label}
                      </Link>
                    ) : (
                      <span className={`whitespace-nowrap ${idx === routeMeta.crumbs.length - 1 ? 'text-[#191A16] font-semibold' : ''}`}>
                        {c.label}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
              <p className="lg:hidden text-sm font-bold text-[#191A16] truncate">
                {pageTitle || routeMeta.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Quick Jump Search */}
            <div className="relative hidden lg:block w-52 xl:w-64">
              <Search className="w-3.5 h-3.5 text-[#6B6D5E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Quick navigation search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && quickSearchTargets[0]) {
                    navigate(quickSearchTargets[0].to);
                    setSearchQuery('');
                    setSearchFocused(false);
                  }
                }}
                placeholder="Jump to workspace section..."
                className="w-full rounded-full border border-[#E7E0D0] bg-[#FFFDF7] pl-8 pr-3 py-1.5 text-xs text-[#191A16] placeholder:text-[#7A7C6B] focus:outline-none focus:border-[#777B52]"
              />
              {searchFocused && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-xl p-1.5 z-50">
                  {quickSearchTargets.length === 0 ? (
                    <p className="text-[11px] text-[#6B6D5E] px-2.5 py-2">No matching section.</p>
                  ) : (
                    quickSearchTargets.map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.to}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            navigate(t.to);
                            setSearchQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs text-[#191A16] hover:bg-[#F5EFE0] text-left"
                        >
                          <Icon className="w-3.5 h-3.5 text-[#777B52]" />
                          <span>{t.label}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Active Workspace Selector */}
            {workspaces.length > 0 && (
              <div className="relative hidden sm:inline-flex items-center shrink-0">
                <select
                  aria-label="Active workspace"
                  value={activeWorkspaceId || ''}
                  onChange={(e) => setActiveWorkspaceId(e.target.value)}
                  className="appearance-none max-w-[180px] truncate bg-[#FFFDF7] border border-[#E7E0D0] rounded-full pl-3 pr-7 py-1.5 text-xs font-medium text-[#191A16] focus:outline-none focus:border-[#777B52] whitespace-nowrap"
                >
                  {workspaces.map((ws: any) => (
                    <option key={ws._id || ws.id} value={ws._id || ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-[#6B6D5E] pointer-events-none absolute right-2.5" />
              </div>
            )}

            {/* Quick Create CTA */}
            {can(effectiveRole, 'portfolio:create') && (
              <Link
                to="/portfolios/create"
                className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create</span>
              </Link>
            )}

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((o) => !o);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-[#191A16] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52]"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F4D76B] border border-[#191A16]/15 text-[#191A16] text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-2xl p-3.5 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E7E0D0]">
                    <span className="text-xs font-bold text-[#191A16]">Notifications</span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[11px] font-semibold text-[#777B52] hover:underline flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Mark all read
                        </button>
                      )}
                      <Link
                        to="/notifications"
                        className="text-[11px] font-semibold text-[#191A16] hover:underline"
                      >
                        View all
                      </Link>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#4D4F40] py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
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

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileMenuOpen((o) => !o);
                }}
                aria-label="Account menu"
                className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52]"
              >
                <span className="w-6 h-6 rounded-full bg-[#777B52] text-[#FFF8E8] text-[11px] font-bold flex items-center justify-center uppercase shrink-0">
                  {(user.name || user.email || 'U').slice(0, 1)}
                </span>
                <span className="hidden sm:block text-left max-w-[110px]">
                  <span className="block text-xs font-semibold text-[#191A16] truncate leading-tight">
                    {user.name}
                  </span>
                  <span className="block text-[9px] uppercase tracking-wider text-[#777B52] font-bold leading-none mt-0.5">
                    {user.plan} · {effectiveRole}
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6B6D5E] hidden sm:block" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-2xl p-2 z-50 space-y-1">
                  <div className="px-3 py-2 border-b border-[#E7E0D0]">
                    <p className="text-xs font-bold text-[#191A16] truncate">{user.name}</p>
                    <p className="text-[11px] text-[#6B6D5E] truncate">{user.email}</p>
                  </div>
                  <Link
                    to="/profile"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#191A16] hover:bg-[#F5EFE0]"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[#777B52]" /> Professional Profile
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#191A16] hover:bg-[#F5EFE0]"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#777B52]" /> Settings & Domains
                  </Link>
                  {can(effectiveRole, 'billing:manage') && (
                    <Link
                      to="/billing"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#191A16] hover:bg-[#F5EFE0]"
                    >
                      <CreditCard className="w-3.5 h-3.5 text-[#777B52]" /> Plan & Billing
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      navigate('/');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-rose-700 hover:bg-rose-50 font-semibold text-left"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col min-w-0 pb-16">{children}</main>
      </div>

      <VoiceAiAssistant />
    </div>
  );
};
