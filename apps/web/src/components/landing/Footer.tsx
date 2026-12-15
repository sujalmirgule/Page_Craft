import React from 'react';
import { Link } from 'react-router-dom';
import { PagecraftMark } from './Navbar';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#E7E0D0] bg-[#FFF8E8]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8 text-sm">
        <div className="md:col-span-5 space-y-3">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <PagecraftMark className="w-6 h-6" />
            <span className="font-bold text-base text-[#191A16]">Pagecraft</span>
          </Link>
          <p className="text-xs text-[#4D4F40] max-w-xs leading-relaxed">
            A visual portfolio & website studio uniting modular design blocks, AI assistance, and real-time team collaboration.
          </p>
        </div>

        <div className="md:col-span-2 space-y-2.5 text-xs">
          <p className="font-bold uppercase tracking-wider text-[#191A16]">Product</p>
          <ul className="space-y-2 text-[#4D4F40]">
            <li><a href="#product" className="hover:text-[#191A16]">Visual Editor</a></li>
            <li><a href="#features" className="hover:text-[#191A16]">Features</a></li>
            <li><a href="#templates" className="hover:text-[#191A16]">Templates</a></li>
            <li><a href="#pricing" className="hover:text-[#191A16]">Pricing</a></li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-2.5 text-xs">
          <p className="font-bold uppercase tracking-wider text-[#191A16]">Resources</p>
          <ul className="space-y-2 text-[#4D4F40]">
            <li><Link to="/showcase" className="hover:text-[#191A16]">Showcase</Link></li>
            <li><Link to="/designs" className="hover:text-[#191A16]">Reusable Designs</Link></li>
            <li><Link to="/dashboard" className="hover:text-[#191A16]">Workspace Studio</Link></li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-xs">
          <p className="font-bold uppercase tracking-wider text-[#191A16]">Account</p>
          <ul className="space-y-2 text-[#4D4F40]">
            <li><Link to="/login" className="hover:text-[#191A16]">Sign in</Link></li>
            <li><Link to="/register" className="hover:text-[#191A16]">Create Account</Link></li>
            <li><Link to="/forgot-password" className="hover:text-[#191A16]">Reset Password</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E7E0D0]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#4D4F40]">
          <span>© {new Date().getFullYear()} Pagecraft. All rights reserved.</span>
          <span>Light Editorial Edition · Built with React, Three.js & TypeScript</span>
        </div>
      </div>
    </footer>
  );
};
