import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Navbar } from '../components/landing/Navbar';
import { Hero } from '../components/landing/Hero';
import { Benefits } from '../components/landing/Benefits';
import { FeatureSections } from '../components/landing/FeatureSections';
import { Workflow } from '../components/landing/Workflow';
import { FinalCTA } from '../components/landing/FinalCTA';
import { Footer } from '../components/landing/Footer';
import { VoiceAiAssistant } from '../components/VoiceAiAssistant';
import { usePrefersReducedMotion } from '../components/three/ScenePrimitives';

gsap.registerPlugin(ScrollTrigger);

export const LandingPage: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.pc-reveal').forEach((el) => {
        gsap.from(el, {
          opacity: 0,
          y: 20,
          duration: 0.68,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#FFF8E8] text-[#191A16] overflow-x-clip relative">
      {/* Continuous subtle warm sunlit environmental ambiance continuing through lower sections */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.18] bg-cover bg-no-repeat bg-[position:right_center]"
        style={{ backgroundImage: "url('/assets/hero-environment.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 12% 38%, rgba(244,215,107,0.14), transparent 44%), radial-gradient(circle at 86% 68%, rgba(119,123,82,0.1), transparent 48%), linear-gradient(180deg, rgba(255,248,232,0.72) 0%, rgba(255,248,232,0.88) 45%, rgba(255,248,232,0.92) 100%)',
        }}
      />

      <div className="relative z-10">
        <Navbar />
        <main>
          <Hero />
          <Benefits />
          <div className="pc-reveal">
            <FeatureSections />
          </div>
          <div className="pc-reveal">
            <Workflow />
          </div>
          <div className="pc-reveal">
            <FinalCTA />
          </div>
        </main>
        <Footer />
      </div>
      <VoiceAiAssistant />
    </div>
  );
};
