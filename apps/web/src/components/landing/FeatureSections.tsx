import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

const LazyVisualEditorScene = lazy(() =>
  import('../three/FeatureScenes').then((m) => ({ default: m.VisualEditorScene }))
);
const LazyAiTilesScene = lazy(() =>
  import('../three/FeatureScenes').then((m) => ({ default: m.AiTilesScene }))
);

const TEMPLATES = [
  {
    name: 'Editorial Portfolio',
    role: 'Product & Brand Designer',
    bg: '#FFFDF7',
    accent: '#F4D76B',
    archSky: '#DCE6EE',
    archStone: '#EFE3C8',
    tag: 'Light Editorial',
  },
  {
    name: 'Sage Architect',
    role: 'Systems & Creative Director',
    bg: '#EFE7D4',
    accent: '#777B52',
    archSky: '#F7EBD1',
    archStone: '#777B52',
    tag: 'Minimal Stone',
  },
  {
    name: 'Technical Lead',
    role: 'Principal Software Engineer',
    bg: '#191A16',
    accent: '#F4D76B',
    archSky: '#2E3028',
    archStone: '#F4D76B',
    dark: true,
    tag: 'High Contrast',
  },
  {
    name: 'Studio Casebook',
    role: 'Independent Researcher',
    bg: '#FFF8E8',
    accent: '#777B52',
    archSky: '#DCE6EE',
    archStone: '#E7E0D0',
    tag: 'Multi-Page',
  },
];

const SceneSkeleton: React.FC = () => (
  <div className="w-full h-[300px] sm:h-[360px] rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] animate-pulse" />
);

export const FeatureSections: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <div id="features" className="max-w-7xl mx-auto px-5 sm:px-8 space-y-20 sm:space-y-28 py-12">
      {/* SECTION 4: A Powerful Visual Editing Experience */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6"
        >
          <Suspense fallback={<SceneSkeleton />}>
            <LazyVisualEditorScene />
          </Suspense>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6 space-y-5"
        >
          <span className="inline-block px-3 py-1 rounded-full bg-[#F4D76B] text-[#191A16] text-[11px] font-bold uppercase tracking-wider">
            Visual Builder
          </span>
          <h2 className="font-editorial text-4xl sm:text-5xl text-[#191A16] leading-[1.08]">
            A powerful visual editing experience.
          </h2>
          <p className="text-sm sm:text-base text-[#4D4F40] leading-relaxed max-w-xl">
            Build structured websites visually on a single canonical document. Drag and drop any of our 14 modular blocks, customize typography tokens cleanly, and switch across desktop, tablet, and mobile viewports without touching your content.
          </p>
          <ul className="space-y-2.5 text-sm text-[#191A16]">
            {[
              'Drag-and-drop block library with inline editing',
              'Desktop, tablet, and mobile responsive visibility rules',
              'Debounced autosave, undo/redo, and 5-version restore history',
            ].map((bullet) => (
              <li key={bullet} className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#E7E0D0] text-[#191A16] inline-flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" />
                </span>
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      </div>

      {/* SECTION 5: Create with the Power of AI */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6 order-2 lg:order-1 space-y-5"
        >
          <span className="inline-block px-3 py-1 rounded-full bg-[#777B52] text-[#FFF8E8] text-[11px] font-bold uppercase tracking-wider">
            AI Assistant
          </span>
          <h2 className="font-editorial text-4xl sm:text-5xl text-[#191A16] leading-[1.08]">
            Create with the power of AI.
          </h2>
          <p className="text-sm sm:text-base text-[#4D4F40] leading-relaxed max-w-xl">
            Receive practical guidance and writing support directly inside Pagecraft. Draft sharp bios, polish technical achievements, optimize SEO metadata, or speak to your onboarding Voice Companion in English, Hindi, or Hinglish.
          </p>
          <ul className="space-y-2.5 text-sm text-[#191A16]">
            {[
              'Interactive voice & text onboarding inside the studio',
              'Content bio, experience bullet, and SEO metadata generation',
              'Context-aware troubleshooting with privacy-sanitized logs',
            ].map((bullet) => (
              <li key={bullet} className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F4D76B] text-[#191A16] inline-flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" />
                </span>
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 16 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6 order-1 lg:order-2"
        >
          <Suspense fallback={<SceneSkeleton />}>
            <LazyAiTilesScene />
          </Suspense>
        </motion.div>
      </div>

      {/* SECTION 6: Professional Templates (Architectural Website Previews) */}
      <section id="templates" className="pt-4 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <span className="inline-block px-3 py-1 rounded-full bg-[#F4D76B] text-[#191A16] text-[11px] font-bold uppercase tracking-wider">
              Templates
            </span>
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#191A16] leading-[1.08]">
              Professional templates for every idea.
            </h2>
            <p className="text-sm sm:text-base text-[#4D4F40]">
              Start from curated Reusable Designs without locking your content. Clone into independent copies or explore the community Showcase.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/designs"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-xs font-semibold text-[#191A16]"
            >
              <span>Browse Designs</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/showcase"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-xs font-semibold text-[#191A16]"
            >
              <span>Live Showcase</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {TEMPLATES.map((tpl) => (
            <Link
              key={tpl.name}
              to={user ? '/designs' : '/register'}
              className="group rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 flex flex-col justify-between gap-4 hover:border-[#777B52] hover:-translate-y-1 hover:shadow-xl transition-all"
            >
              {/* Crisp Architectural Website Preview Frame */}
              <div
                className="h-48 rounded-2xl border border-[#E7E0D0]/80 p-4 flex flex-col justify-between relative overflow-hidden"
                style={{ backgroundColor: tpl.bg }}
              >
                <div className="flex items-center justify-between relative z-10">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: tpl.accent,
                      color: tpl.accent === '#777B52' ? '#FFF8E8' : '#191A16',
                    }}
                  >
                    {tpl.tag}
                  </span>
                  <div className="flex gap-1 opacity-50">
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  </div>
                </div>

                {/* Inner Editorial Headline & Arch Artwork Silhouette */}
                <div className="grid grid-cols-12 items-end gap-2 relative z-10 my-1">
                  <div className="col-span-7 space-y-1.5">
                    <div
                      className="font-editorial text-2xl leading-[1.05]"
                      style={{ color: tpl.dark ? '#FFF8E8' : '#191A16' }}
                    >
                      {tpl.name}
                    </div>
                    <div
                      className="h-1.5 w-16 rounded-full"
                      style={{ backgroundColor: tpl.accent }}
                    />
                  </div>
                  <div className="col-span-5 flex justify-end">
                    <svg viewBox="0 0 80 86" className="w-16 h-16">
                      <path
                        d="M12 86V42C12 24 25 10 40 10C55 10 68 24 68 42V86H12Z"
                        fill={tpl.archStone}
                      />
                      <path
                        d="M23 86V44C23 32 30.5 22 40 22C49.5 22 57 32 57 44V86H23Z"
                        fill={tpl.archSky}
                      />
                    </svg>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 relative z-10">
                  <div className="h-7 rounded-lg opacity-25" style={{ backgroundColor: tpl.dark ? '#FFF8E8' : '#777B52' }} />
                  <div className="h-7 rounded-lg opacity-45" style={{ backgroundColor: tpl.accent }} />
                  <div className="h-7 rounded-lg opacity-25" style={{ backgroundColor: tpl.dark ? '#FFF8E8' : '#777B52' }} />
                </div>
              </div>

              <div className="flex items-center justify-between px-1">
                <div>
                  <p className="text-sm font-semibold text-[#191A16]">{tpl.name}</p>
                  <p className="text-xs text-[#4D4F40]">{tpl.role}</p>
                </div>
                <span className="w-8 h-8 rounded-full border border-[#E7E0D0] group-hover:bg-[#F4D76B] flex items-center justify-center transition-colors">
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#191A16]" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
