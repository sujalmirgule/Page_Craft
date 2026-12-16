import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Globe, Settings as SettingsIcon, Shield, UserCheck } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { AppShell } from '../components/AppShell';

export const SettingsPage: React.FC = () => {
  const { user, workspaces, activeWorkspaceId } = useAuthStore();
  const activeWs: any = workspaces.find((w: any) => (w._id || w.id) === activeWorkspaceId) || workspaces[0];

  return (
    <AppShell pageTitle="Settings">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="font-editorial text-3xl text-[#191A16] flex items-center gap-2.5">
            <SettingsIcon className="w-6 h-6 text-[#777B52]" /> Workspace & Account Settings
          </h1>
          <p className="text-xs text-[#4D4F40] mt-1">
            Manage account identity, authentication providers, custom domains, and workspace governance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#191A16]">
              <UserCheck className="w-4 h-4 text-[#777B52]" /> Account Identity
            </div>
            <div className="space-y-1.5 text-xs">
              <p><span className="text-[#6B6D5E]">Name:</span> <span className="font-semibold text-[#191A16]">{user?.name}</span></p>
              <p><span className="text-[#6B6D5E]">Email:</span> <span className="font-mono text-[#191A16]">{user?.email}</span></p>
              <p><span className="text-[#6B6D5E]">Active Workspace:</span> <span className="font-semibold text-[#191A16]">{activeWs?.name || 'Personal'}</span></p>
              <p><span className="text-[#6B6D5E]">Plan Tier:</span> <span className="uppercase font-bold text-[#777B52]">{user?.plan}</span></p>
            </div>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777B52] hover:underline pt-2"
            >
              Edit Professional Profile <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#191A16]">
              <Globe className="w-4 h-4 text-[#777B52]" /> Custom Domains & SSL
            </div>
            <p className="text-xs text-[#4D4F40]">
              Attach custom domains to published portfolios, verify DNS CNAME/TXT records, and manage SSL lifecycle.
            </p>
            <Link
              to="/settings/domains"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
            >
              Manage Custom Domains <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-3 md:col-span-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#191A16]">
              <Shield className="w-4 h-4 text-[#777B52]" /> Security & Recovery
            </div>
            <p className="text-xs text-[#4D4F40]">
              Session cookies use signed HttpOnly tokens with refresh-token rotation and strict server-side role authorization. Personal resumes and Professional Profiles stay private by default unless explicitly shared.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/forgot-password"
                className="px-4 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-xs font-semibold text-[#191A16]"
              >
                Reset Password
              </Link>
              <Link
                to="/billing"
                className="px-4 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-xs font-semibold text-[#191A16]"
              >
                Plan & Billing
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
