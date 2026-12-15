import React from 'react';
import { Loader2, X } from 'lucide-react';

export const EditorialCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}> = ({ children, className = '', interactive = false }) => (
  <div
    className={`rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-[0_12px_36px_-22px_rgba(25,26,22,0.16)] ${
      interactive ? 'hover:border-[#777B52] hover:shadow-lg transition-all' : ''
    } ${className}`}
  >
    {children}
  </div>
);

export const EditorialBadge: React.FC<{
  children: React.ReactNode;
  tone?: 'olive' | 'butter' | 'stone' | 'ink' | 'rose';
  className?: string;
}> = ({ children, tone = 'stone', className = '' }) => {
  const styles: Record<string, string> = {
    olive: 'bg-[#777B52] text-[#FFF8E8]',
    butter: 'bg-[#F4D76B] text-[#191A16]',
    stone: 'border border-[#E7E0D0] bg-[#F5EFE0] text-[#4D4F40]',
    ink: 'bg-[#191A16] text-[#FFF8E8]',
    rose: 'bg-rose-100 text-rose-800 border border-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const EditorialModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-lg', children }) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        className={`w-full ${maxWidth} rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 shadow-2xl space-y-4 text-[#191A16]`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E7E0D0] pb-3">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#191A16] leading-tight">{title}</h2>
            {subtitle && <p className="text-xs text-[#4D4F40] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] text-[#191A16]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const EditorialLoadingScreen: React.FC<{ label?: string }> = ({
  label = 'Loading workspace...',
}) => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-sm text-[#4D4F40]">
    <Loader2 className="w-6 h-6 animate-spin text-[#777B52]" />
    <span>{label}</span>
  </div>
);
