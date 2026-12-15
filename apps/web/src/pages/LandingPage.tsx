import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Blocks,
  FileText,
  Globe,
  Layers,
  Palette,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { OFFICIAL_COMPONENT_LIST } from '@pagecraft/components';
import { AppShell } from '../components/AppShell';
import { useAuthStore } from '../stores/authStore';

export const LandingPage: React.FC = () => {
  const { user } = useAuthStore();

  const capabilities = [
    {
      icon: Blocks,
      title: '14 Canonical Blocks & Drag-and-Drop',
      desc: 'Compose structured portfolios from Hero, Projects, Experience, Skills, Education, Testimonials, Image Gallery, and Rich Text sections.',
    },
    {
      icon: Palette,
      title: 'Separated Content & Theme Studio',
      desc: 'Switch typography, palettes, border radii, dark/light modes, or apply Reusable Designs without ever altering your underlying data.',
    },
    {
      icon: Users,
      title: 'Real-Time CRDT Collaboration',
      desc: 'Work together inside shared workspaces with Owner, Editor, and Viewer permissions, live presence, and WebSocket Yjs synchronization.',
    },
    {
      icon: Sparkles,
      title: 'Gemini AI & GitHub Import',
      desc: 'Refine project bullet impact, polish SEO metadata, critique layout gaps, and import live repositories directly from GitHub.',
    },
    {
      icon: FileText,
      title: 'Normal & Server ATS PDF Export',
      desc: 'Generate clean client-side PDFs on any tier or machine-parsable single-column ATS resumes powered by our backend PDF pipeline.',
    },
    {
      icon: Globe,
      title: 'Immutable Publishing & Custom Domains',
      desc: 'Keep work-in-progress drafts isolated while live visitors view immutable snapshots on pagecraft.app/:slug or verified custom domains.',
    },
  ];

  return (
    <AppShell>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[#1E2630] bg-gradient-to-b from-[#0D131A] via-[#0A0D10] to-[#0A0D10]">
        <div className="max-w-6xl mx-auto px-6 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Portfolio Document = Single Source of Truth</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              Craft living developer & creative portfolios that scale cleanly.
            </h1>

            <p className="text-base sm:text-lg text-slate-400 leading-relaxed max-w-2xl">
              Pagecraft unifies a visual 14-block studio, multi-tenant team editing, immutable published snapshots, ATS-ready PDF exports, Showcase feedback, and custom domains in one cohesive platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0A0D10] font-semibold text-sm transition-colors shadow-lg shadow-emerald-950/50"
              >
                <span>{user ? 'Open Studio Dashboard' : 'Create Portfolio Free'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/showcase"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#28323E] bg-[#11161C] hover:border-slate-500 text-slate-200 font-medium text-sm transition-colors"
              >
                <span>Explore Community Showcase</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E2630] pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-semibold text-white">Canonical Registry</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-400">
                  {OFFICIAL_COMPONENT_LIST.length} Official Blocks
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OFFICIAL_COMPONENT_LIST.map((def) => (
                  <span
                    key={def.type}
                    className="px-2.5 py-1 rounded-lg bg-[#0A0D10] border border-[#1E2630] text-[11px] text-slate-300 font-mono"
                  >
                    {def.label}
                  </span>
                ))}
              </div>
              <div className="pt-2 border-t border-[#1E2630] flex items-center justify-between text-xs text-slate-400">
                <span>Desktop • Tablet • Mobile</span>
                <span className="text-violet-300 font-medium">30% / 70% Creator Designs</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="max-w-6xl mx-auto px-6 py-16 lg:py-20 space-y-10">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Engineered end-to-end for real portfolio workflows
          </h2>
          <p className="text-sm text-slate-400">
            Every surface renders from one validated canonical document — zero throwaway page builders or fragile forks.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-3 hover:border-emerald-500/40 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-emerald-400" />
                </div>
                <h3 className="text-base font-semibold text-white">{cap.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing Summary */}
      <section className="border-t border-[#1E2630] bg-[#0D1117]/70">
        <div className="max-w-6xl mx-auto px-6 py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white">Transparent Creator Plans</h2>
              <p className="text-sm text-slate-400 mt-1">
                Start free, then unlock multi-portfolio studios, custom domains, and ATS exports via Razorpay.
              </p>
            </div>
            <Link to="/designs" className="text-xs font-semibold text-emerald-400 hover:underline">
              Browse Reusable Designs →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                name: 'Free',
                price: '₹0',
                items: ['1 active portfolio', 'All 14 block types', 'Client Normal PDF export', '5 Gemini AI actions/mo'],
              },
              {
                name: 'Pro',
                price: '₹499/mo',
                highlight: true,
                items: ['Up to 10 portfolios', 'Custom domains & SSL', 'Server ATS PDF export', '100 Gemini AI actions/mo'],
              },
              {
                name: 'Business',
                price: '₹1,499/mo',
                items: ['Up to 50 portfolios', 'Team RBAC collaboration (50 seats)', '1,000 AI actions/mo', '365-day analytics retention'],
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl border p-6 space-y-4 ${
                  tier.highlight
                    ? 'border-emerald-500/50 bg-emerald-950/15'
                    : 'border-[#1E2630] bg-[#11161C]'
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <h3 className="font-bold text-white">{tier.name}</h3>
                  <span className="text-xl font-bold text-emerald-400">{tier.price}</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-300">
                  {tier.items.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  );
};
