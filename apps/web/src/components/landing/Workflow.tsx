import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, Layers, PenTool, Rocket, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

const LazyCollaborationScene = lazy(() =>
  import('../three/CollaborationScene').then((m) => ({ default: m.CollaborationScene }))
);

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: PenTool,
    title: 'Start with an idea',
    desc: 'Create a portfolio or clone a template in seconds using your clean workspace.',
  },
  {
    step: '02',
    icon: Layers,
    title: 'Design visually',
    desc: 'Arrange any of the 14 canonical blocks, customize themes, and preview breakpoints.',
  },
  {
    step: '03',
    icon: Sparkles,
    title: 'Enhance with AI',
    desc: 'Refine bios, achievements, and SEO using text or conversational voice guidance.',
  },
  {
    step: '04',
    icon: Rocket,
    title: 'Publish your website',
    desc: 'Ship an immutable live site with analytics, custom domain SSL, and ATS PDF export.',
  },
];

const PLANS = [
  {
    name: 'Free',
    price: '₹0',
    period: 'forever',
    desc: 'Ideal for building and publishing your first portfolio.',
    features: ['1 Portfolio', 'All 14 Official Blocks', 'Normal PDF Export', '5 AI Requests / mo'],
    highlight: false,
  },
  {
    name: 'Pro',
    price: '₹499',
    period: '/ month',
    desc: 'Built for professionals launching custom domains and ATS resumes.',
    features: ['10 Portfolios', 'Server ATS PDF Export', 'Custom Domains & SSL', '100 AI Requests / mo'],
    highlight: true,
  },
  {
    name: 'Business',
    price: '₹1,499',
    period: '/ month',
    desc: 'Full studio collaboration for teams and agencies.',
    features: ['50 Portfolios', '50 Team Collaborators', '1,000 AI Requests / mo', '70/30 Reusable Design Sales'],
    highlight: false,
  },
];

export const Workflow: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-20 sm:space-y-28 py-12">
      {/* SECTION 7: Build Together */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6"
        >
          <Suspense
            fallback={
              <div className="w-full h-[290px] sm:h-[340px] rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] animate-pulse" />
            }
          >
            <LazyCollaborationScene />
          </Suspense>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6 space-y-5"
        >
          <span className="inline-block px-3 py-1 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#777B52] text-[11px] font-bold uppercase tracking-wider">
            Collaboration
          </span>
          <h2 className="font-editorial text-4xl sm:text-5xl text-[#191A16] leading-[1.08]">
            Build together.
          </h2>
          <p className="text-sm sm:text-base text-[#4D4F40] leading-relaxed max-w-xl">
            Invite your team, assign fine-grained Owner, Editor, or Viewer permissions, and work together simultaneously over real-time CRDT WebSocket synchronization.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="flex -space-x-2">
              {[
                { label: 'OW', bg: '#777B52', color: '#FFF8E8' },
                { label: 'ED', bg: '#F4D76B', color: '#191A16' },
                { label: 'VW', bg: '#E7E0D0', color: '#191A16' },
              ].map((badge) => (
                <span
                  key={badge.label}
                  className="w-9 h-9 rounded-full border-2 border-[#FFF8E8] flex items-center justify-center text-[11px] font-bold shadow-sm"
                  style={{ backgroundColor: badge.bg, color: badge.color }}
                >
                  {badge.label}
                </span>
              ))}
            </div>
            <span className="text-xs font-medium text-[#4D4F40]">
              Role-isolated multi-tenant workspaces with presence tracking
            </span>
          </div>
        </motion.div>
      </div>

      {/* SECTION 8: How It Works Workflow */}
      <section aria-label="Workflow steps" className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-[#777B52]">Workflow</p>
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#191A16]">How it works.</h2>
          </div>
          <p className="text-sm text-[#4D4F40] max-w-md">
            Go from blank canvas to a custom-domain published website in four deliberate steps.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-3 hover:border-[#777B52] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-editorial text-2xl text-[#777B52]">{item.step}</span>
                  <div className="w-9 h-9 rounded-xl bg-[#F4D76B]/60 flex items-center justify-center text-[#191A16]">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-semibold text-base text-[#191A16]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#4D4F40] leading-relaxed">{item.desc}</p>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight className="hidden lg:block w-4 h-4 text-[#777B52]/60 absolute top-7 -right-3.5 z-10 bg-[#FFF8E8] rounded-full" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Transparent Plan Overview matching #pricing anchor */}
      <section id="pricing" aria-label="Plans overview" className="space-y-8 pt-2">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[#777B52]">Simple Plans</p>
          <h2 className="font-editorial text-4xl sm:text-5xl text-[#191A16]">
            Start free, scale when your studio grows.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl border p-6 sm:p-7 flex flex-col justify-between gap-6 ${
                plan.highlight
                  ? 'border-[#191A16] bg-[#FFFDF7] shadow-lg'
                  : 'border-[#E7E0D0] bg-[#FFFDF7]/70'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-base text-[#191A16]">{plan.name}</span>
                  {plan.highlight && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F4D76B] text-[#191A16] text-[11px] font-bold">
                      Most Popular
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-editorial text-4xl text-[#191A16]">{plan.price}</span>
                  <span className="text-xs text-[#4D4F40]">{plan.period}</span>
                </div>
                <p className="text-xs text-[#4D4F40]">{plan.desc}</p>
                <ul className="space-y-2 text-xs text-[#191A16] pt-2 border-t border-[#E7E0D0]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#777B52] shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to={user ? '/billing' : '/register'}
                className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-semibold transition-colors ${
                  plan.highlight
                    ? 'bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16]'
                    : 'border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] text-[#191A16]'
                }`}
              >
                <span>{user ? `Select ${plan.name}` : `Start with ${plan.name}`}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
