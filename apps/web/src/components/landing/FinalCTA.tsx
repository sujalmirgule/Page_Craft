import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

export const FinalCTA: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <section aria-label="Get started" className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-16">
      <div className="relative overflow-hidden rounded-[2rem] bg-[#777B52] text-[#FFF8E8] px-6 py-16 sm:px-14 sm:py-20 shadow-xl">
        {/* Left & Right Sculptural Cream Limestone Arch Echoes */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 260"
          className="hidden sm:block pointer-events-none absolute -bottom-2 -left-4 w-48 lg:w-56 opacity-90"
        >
          <path
            d="M20 260V120C20 65 65 20 120 20C175 20 220 65 220 120V260H176V122C176 91 151 66 120 66C89 66 64 91 64 122V260H20Z"
            fill="#EFE5D1"
          />
          <rect x="0" y="220" width="220" height="40" rx="10" fill="#E7DCC4" />
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 220 220"
          className="hidden md:block pointer-events-none absolute -bottom-2 right-0 w-44 lg:w-52 opacity-90"
        >
          <circle cx="150" cy="80" r="46" fill="#F4D76B" opacity="0.88" />
          <rect x="40" y="150" width="180" height="30" rx="8" fill="#EFE5D1" />
          <rect x="10" y="185" width="210" height="35" rx="8" fill="#E7DCC4" />
        </svg>

        <div className="relative z-10 max-w-2xl mx-auto text-center space-y-5">
          <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl leading-[1.06] text-[#FFF8E8]">
            Your next great website starts here.
          </h2>
          <p className="text-sm sm:text-base text-[#FFF8E8]/85 leading-relaxed max-w-lg mx-auto">
            Bring your ideas to life with a creative space built for the way you think.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] font-semibold text-sm shadow-sm transition-all hover:-translate-y-0.5"
            >
              <span>Start Creating</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              to="/showcase"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#FFF8E8]/40 bg-[#FFF8E8]/10 hover:bg-[#FFF8E8]/20 text-[#FFF8E8] font-medium text-sm transition-colors"
            >
              <span>View Showcase</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
