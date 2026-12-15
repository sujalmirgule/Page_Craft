import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

export const PagecraftMark: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M18 3L31 10.5V25.5L18 33L5 25.5V10.5L18 3Z" fill="#191A16" />
    <path d="M18 3L31 10.5V18L18 10.5L5 18V10.5L18 3Z" fill="#F4D76B" />
    <path d="M18 10.5L31 18V25.5L18 33V18L18 10.5Z" fill="#777B52" />
  </svg>
);

export const Navbar: React.FC = () => {
  const { user } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Product', href: '#product' },
    { label: 'Features', href: '#features' },
    { label: 'Templates', href: '#templates' },
    { label: 'Pricing', href: '#pricing' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#FFF8E8]/90 backdrop-blur-md border-b border-[#E7E0D0]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-2.5 group focus:outline-none">
          <PagecraftMark className="w-7 h-7 transition-transform group-hover:scale-105" />
          <span className="text-lg font-bold tracking-tight text-[#191A16]">Pagecraft</span>
        </Link>

        {/* Desktop Nav Links */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-4 lg:gap-7 text-sm font-medium text-[#191A16]/80">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap hover:text-[#191A16] transition-colors relative py-1 after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 hover:after:w-full after:bg-[#777B52] after:transition-all"
            >
              {item.label}
            </a>
          ))}
          <Link to="/showcase" className="whitespace-nowrap hover:text-[#191A16] transition-colors">
            Showcase
          </Link>
        </nav>

        {/* Actions */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {user ? (
            <Link
              to="/dashboard"
              className="whitespace-nowrap inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] font-semibold text-sm transition-all shadow-sm"
            >
              <span>Open Studio</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="whitespace-nowrap px-4 py-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-sm font-medium text-[#191A16] transition-colors"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="whitespace-nowrap inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] font-semibold text-sm transition-all shadow-sm"
              >
                <span>Start Creating</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="md:hidden p-2 rounded-xl border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16]"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E7E0D0] bg-[#FFF8E8] px-5 py-5 space-y-4">
          <div className="flex flex-col gap-3 text-sm font-medium text-[#191A16]">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-1"
              >
                {item.label}
              </a>
            ))}
            <Link to="/showcase" onClick={() => setMobileOpen(false)} className="py-1">
              Showcase
            </Link>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E7E0D0]">
            {user ? (
              <Link
                to="/dashboard"
                className="w-full text-center px-4 py-2.5 rounded-full bg-[#F4D76B] text-[#191A16] font-semibold text-sm"
              >
                Open Studio
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="flex-1 text-center px-4 py-2.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-sm font-medium text-[#191A16]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="flex-1 text-center px-4 py-2.5 rounded-full bg-[#F4D76B] text-[#191A16] font-semibold text-sm"
                >
                  Start Creating
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
