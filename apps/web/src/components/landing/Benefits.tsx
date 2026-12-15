import React from 'react';
import { motion } from 'framer-motion';
import { Box, Globe, Sparkles, Users } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: Box,
    title: 'Visual Builder',
    desc: 'Drag, drop, and customize modular blocks with full layout control.',
    accent: '#E7E0D0',
  },
  {
    icon: Sparkles,
    title: 'AI Creation',
    desc: 'Generate pages, bios, and SEO metadata with your built-in AI partner.',
    accent: '#F4D76B',
  },
  {
    icon: Users,
    title: 'Collaborate',
    desc: 'Co-edit in shared team workspaces over real-time CRDT synchronization.',
    accent: '#E7E0D0',
  },
  {
    icon: Globe,
    title: 'Publish Instantly',
    desc: 'Launch immutable websites, custom domains, and ATS resumes in one click.',
    accent: '#777B52',
  },
];

export const Benefits: React.FC = () => {
  return (
    <section aria-label="Core benefits" className="relative z-20 max-w-7xl mx-auto px-5 sm:px-8 -mt-6 sm:-mt-8 pb-16">
      <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-[0_18px_50px_-24px_rgba(25,26,22,0.12)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E7E0D0]">
        {HIGHLIGHTS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45, delay: idx * 0.06 }}
              className="p-6 sm:p-7 flex flex-col gap-3 hover:bg-[#FFF8E8]/70 transition-colors first:rounded-t-3xl sm:first:rounded-l-3xl sm:first:rounded-tr-none last:rounded-b-3xl sm:last:rounded-r-3xl sm:last:rounded-bl-none"
            >
              <div className="w-10 h-10 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8] flex items-center justify-center">
                <Icon
                  className="w-4 h-4"
                  style={{ color: item.accent === '#F4D76B' ? '#191A16' : '#777B52' }}
                />
              </div>
              <h2 className="font-semibold text-base text-[#191A16]">{item.title}</h2>
              <p className="text-xs sm:text-sm text-[#4D4F40] leading-relaxed">{item.desc}</p>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
