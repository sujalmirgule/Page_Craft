import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check, Play, Sparkles, X } from 'lucide-react';
import { HeroScene } from '../three/HeroScene';
import { useAuthStore } from '../../stores/authStore';

export const Hero: React.FC = () => {
  const { user } = useAuthStore();
  const [demoOpen, setDemoOpen] = useState(false);

  return (
    <section
      id="product"
      className="relative overflow-hidden bg-[#FFF8E8] pt-8 pb-16 sm:pt-12 sm:pb-24"
    >
      {/* Supplied Sunlit Architectural Environment Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-no-repeat bg-cover bg-[position:78%_center] sm:bg-[position:right_center] opacity-95"
        style={{ backgroundImage: "url('/assets/hero-environment.jpg')" }}
      />

      {/* Restrained Vanilla Cream readability gradient (left-side typography contrast only, preserving right architectural arches & foliage) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(92deg, rgba(255,248,232,0.96) 0%, rgba(255,248,232,0.88) 34%, rgba(255,248,232,0.28) 60%, rgba(255,248,232,0.02) 100%)',
        }}
      />

      {/* Soft cream bottom blend into the Benefits tray */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FFF8E8] via-[#FFF8E8]/70 to-transparent"
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-4 items-center relative z-10">
        {/* Left Editorial Typography */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="lg:col-span-5 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7]/95 text-xs font-medium text-[#191A16] shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#777B52]" />
            <span>AI-Powered Visual Website Studio</span>
          </div>

          <h1 className="font-editorial text-5xl sm:text-6xl lg:text-[66px] leading-[1.03] tracking-tight text-[#191A16]">
            Your vision. <br className="hidden sm:inline" />
            Your canvas. <br />
            <span className="italic underline decoration-[#F4D76B] decoration-4 underline-offset-8">
              Your website.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-[#383A2F] leading-relaxed max-w-lg">
            Turn your ideas into beautiful, professional websites with a visual editor and the power of AI. Design freely, build faster, and publish with confidence.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] font-semibold text-sm shadow-sm transition-all hover:-translate-y-0.5"
            >
              <span>Start Creating</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => setDemoOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7]/95 hover:border-[#777B52] text-[#191A16] font-medium text-sm transition-colors shadow-sm"
            >
              <span className="w-5 h-5 rounded-full bg-[#191A16] text-[#FFF8E8] inline-flex items-center justify-center">
                <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
              </span>
              <span>Watch Demo</span>
            </button>
          </div>

          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-[#383A2F]">
            {['No Code', 'AI Assistant', 'Real-time Collaboration'].map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#777B52]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Right Interactive 3D Metallic Laptop Scene */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="lg:col-span-7 drop-shadow-[0_24px_45px_rgba(25,26,22,0.12)]"
        >
          <HeroScene />
        </motion.div>
      </div>

      {/* Interactive Product Walkthrough Modal ("Watch Demo") */}
      {demoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pagecraft studio overview"
          className="fixed inset-0 z-50 bg-[#191A16]/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-3xl border border-[#E7E0D0] bg-[#FFF8E8] p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#777B52]">
                  Inside Pagecraft Studio
                </p>
                <h2 className="font-editorial text-3xl text-[#191A16] mt-1">
                  Visual Blocks, Groq AI & Instant Publishing
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDemoOpen(false)}
                aria-label="Close demo preview"
                className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {[
                {
                  step: '01 · Visual Studio',
                  desc: 'Drag any of 14 canonical blocks onto your canvas, edit inline, switch breakpoints, and autosave with full version snapshots.',
                },
                {
                  step: '02 · Voice & Text AI',
                  desc: 'Ask the built-in Groq AI Companion in English, Hindi, or Hinglish to generate content, critique layouts, or diagnose errors.',
                },
                {
                  step: '03 · Team Workspaces',
                  desc: 'Invite Editors and Viewers with Owner/Editor/Viewer permissions and collaborate simultaneously over CRDT WebSockets.',
                },
                {
                  step: '04 · Live Publish & PDF',
                  desc: 'Publish immutable public URLs, connect custom domains, inspect visitor analytics, or export ATS-compatible resumes.',
                },
              ].map((card) => (
                <div
                  key={card.step}
                  className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-1.5"
                >
                  <p className="font-semibold text-[#191A16]">{card.step}</p>
                  <p className="text-xs text-[#4D4F40] leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Link
                to="/showcase"
                onClick={() => setDemoOpen(false)}
                className="px-4 py-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-xs font-semibold text-[#191A16]"
              >
                Explore Live Showcase
              </Link>
              <Link
                to={user ? '/dashboard' : '/register'}
                onClick={() => setDemoOpen(false)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
              >
                <span>Open Studio Now</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
