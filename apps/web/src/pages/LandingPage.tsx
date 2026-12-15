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
          y: 22,
          duration: 0.7,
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
    <div ref={rootRef} className="min-h-screen bg-[#FFF8E8] text-[#191A16] overflow-x-clip">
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
      <VoiceAiAssistant />
    </div>
  );
};
