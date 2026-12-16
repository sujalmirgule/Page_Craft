import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Loader2, ShieldAlert } from 'lucide-react';
import { apiRequest, getApiBaseUrl } from '../lib/api';
import { ResumeRenderer } from '../components/ResumeRenderer';

export const PublicResumePage: React.FC = () => {
  const { shareSlug } = useParams<{ shareSlug: string }>();

  const query = useQuery({
    queryKey: ['public-resume', shareSlug],
    queryFn: () => apiRequest<any>(`/public/resumes/${encodeURIComponent(shareSlug || '')}`, { skipAuthRetry: true }),
    enabled: Boolean(shareSlug),
  });

  if (query.isLoading) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] flex items-center justify-center text-sm text-[#4D4F40] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading shared resume...
      </div>
    );
  }

  if (query.isError || !query.data?.snapshot) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-8 text-center space-y-3 shadow-sm">
          <ShieldAlert className="w-10 h-10 text-[#777B52] mx-auto" />
          <h1 className="font-editorial text-2xl text-[#191A16]">Resume Unavailable</h1>
          <p className="text-xs text-[#4D4F40]">
            This resume is private, has been unpublished, or sharing was revoked by its owner.
          </p>
          <Link to="/" className="inline-block px-5 py-2 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold">
            Return to Pagecraft
          </Link>
        </div>
      </div>
    );
  }

  const snap = query.data.snapshot;
  const pdfHref = `${getApiBaseUrl()}/public/resumes/${encodeURIComponent(shareSlug || '')}/pdf`;

  return (
    <div className="min-h-screen bg-[#EFE8D6] py-8 px-4 space-y-6">
      <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF7] border border-[#E7E0D0] rounded-2xl px-5 py-3 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-[#4D4F40]">
          <FileText className="w-4 h-4 text-[#777B52]" />
          <span className="font-semibold text-[#191A16]">{query.data.title}</span>
          <span>· Public Contact-Redacted View</span>
        </div>
        {Array.isArray(query.data.allowedModes) && query.data.allowedModes.includes('download') && (
          <a
            href={pdfHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </a>
        )}
      </div>

      <div className="max-w-4xl mx-auto">
        <ResumeRenderer
          templateId={snap.templateId}
          style={snap.style}
          sectionOrder={snap.sectionOrder}
          content={snap.content}
          paginated
        />
      </div>
    </div>
  );
};
