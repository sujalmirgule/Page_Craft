import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

export const FinalCTA: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <section aria-label="Get started" className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-16">
      <div
        className="relative overflow-hidden rounded-[2rem] text-[#FFF8E8] px-6 py-16 sm:px-14 sm:py-20 shadow-xl"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(255,248,232,0.12), transparent 55%), linear-gradient(135deg, #777B52 0%, #6A6E47 55%, #5D613E 100%)',
        }}
      >
        {/* Left Dimensional Travertine Arch + Steps + Olive Foliage */}
        <svg
          aria-hidden="true"
          viewBox="0 0 260 280"
          className="hidden sm:block pointer-events-none absolute -bottom-2 -left-2 w-52 lg:w-64 drop-shadow-xl"
        >
          <defs>
            <linearGradient id="ctaStoneA" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5EAD3" />
              <stop offset="100%" stopColor="#DECFAF" />
            </linearGradient>
            <linearGradient id="ctaSkyArch" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCE6EE" />
              <stop offset="100%" stopColor="#F6ECD5" />
            </linearGradient>
          </defs>
          <path
            d="M28 280V125C28 67 74 20 132 20C190 20 236 67 236 125V280H188V126C188 94 163 68 132 68C101 68 76 94 76 126V280H28Z"
            fill="url(#ctaStoneA)"
          />
          <path
            d="M76 280V126C76 94 101 68 132 68C163 68 188 94 188 126V280H76Z"
            fill="url(#ctaSkyArch)"
          />
          <rect x="6" y="218" width="230" height="28" rx="8" fill="#EFE2C7" />
          <rect x="0" y="246" width="256" height="34" rx="10" fill="#E3D3B3" />
          {/* Olive sprig accent */}
          <path d="M18 232C28 196 48 176 68 164" stroke="#535933" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="44" cy="186" rx="14" ry="6" transform="rotate(-32 44 186)" fill="#8B915E" />
          <ellipse cx="64" cy="170" rx="13" ry="5.5" transform="rotate(-12 64 170)" fill="#9CA26B" />
          <ellipse cx="26" cy="204" rx="12" ry="5.5" transform="rotate(-55 26 204)" fill="#8B915E" />
        </svg>

        {/* Right Architectural Steps, Butter Sphere + Botanical Leaves */}
        <svg
          aria-hidden="true"
          viewBox="0 0 260 250"
          className="hidden md:block pointer-events-none absolute -bottom-2 right-0 w-52 lg:w-60 drop-shadow-xl"
        >
          <circle cx="176" cy="86" r="46" fill="#F4D76B" opacity="0.92" />
          <rect x="64" y="156" width="196" height="32" rx="9" fill="#EFE2C7" />
          <rect x="24" y="192" width="236" height="36" rx="10" fill="#E3D3B3" />
          <rect x="0" y="226" width="260" height="30" rx="10" fill="#D8C7A5" />
          {/* Botanical branch */}
          <path d="M236 226C216 184 202 152 178 122" stroke="#4D522F" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="192" cy="144" rx="15" ry="6" transform="rotate(28 192 144)" fill="#9CA26B" />
          <ellipse cx="212" cy="176" rx="14" ry="6" transform="rotate(42 212 176)" fill="#8B915E" />
        </svg>

        <div className="relative z-10 max-w-2xl mx-auto text-center space-y-5">
          <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl leading-[1.06] text-[#FFF8E8]">
            Your next great website starts here.
          </h2>
          <p className="text-sm sm:text-base text-[#FFF8E8]/90 leading-relaxed max-w-lg mx-auto">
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
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#FFF8E8]/45 bg-[#FFF8E8]/10 hover:bg-[#FFF8E8]/20 text-[#FFF8E8] font-medium text-sm transition-colors"
            >
              <span>View Showcase</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
