import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, Loader2, ShieldCheck } from 'lucide-react';
import type { ResumeDocument } from '@pagecraft/types';
import { AppShell } from '../components/AppShell';
import { ResumeRenderer } from '../components/ResumeRenderer';
import { apiRequest, downloadProtectedBinary } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export const ResumePreviewPage: React.FC = () => {
  const { resumeId } = useParams<{ resumeId: string }>();
  const { notify } = useToast();

  const query = useQuery({
    queryKey: ['resume-preview', resumeId],
    queryFn: () => apiRequest<{ resume: ResumeDocument; versions: any[] }>(`/resumes/${resumeId}`),
    enabled: Boolean(resumeId),
  });

  const resume = query.data?.resume;

  const handleDownload = async (ats = false) => {
    if (!resume) return;
    try {
      await downloadProtectedBinary(
        `/resumes/${resume.id}/export/pdf${ats ? '?ats=true' : ''}`,
        `${resume.title.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}${ats ? '-ats' : ''}.pdf`
      );
      notify('success', ats ? 'ATS PDF downloaded' : 'PDF downloaded');
    } catch (err: any) {
      notify('error', 'Download failed', err?.message || 'Unable to export PDF');
    }
  };

  return (
    <AppShell pageTitle={resume ? `Preview: ${resume.title}` : 'Resume Preview'}>
      <div className="flex flex-col flex-1 min-h-0">
        <div className="border-b border-[#E7E0D0] bg-[#FFFDF7] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to={`/resumes/${resumeId}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-xs font-semibold text-[#191A16]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Resume Studio
            </Link>
            {resume && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#777B52]">
                <ShieldCheck className="w-3.5 h-3.5" /> Private Draft
              </span>
            )}
          </div>
          {resume && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownload(false)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => void handleDownload(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> Download ATS PDF
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-auto bg-[#EAE2CE] p-4 sm:p-8 flex justify-center">
          {query.isLoading ? (
            <div className="py-20 flex items-center gap-2 text-xs text-[#4D4F40]">
              <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Rendering resume preview...
            </div>
          ) : query.isError || !resume ? (
            <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-10 text-center space-y-2 max-w-md self-start mt-10">
              <h2 className="font-editorial text-2xl text-[#191A16]">Resume Not Found</h2>
              <p className="text-xs text-[#4D4F40]">This resume may have been deleted or belongs to another account.</p>
            </div>
          ) : (
            <div className="w-full max-w-[850px]">
              <ResumeRenderer
                templateId={resume.templateId}
                style={resume.style}
                sectionOrder={resume.sectionOrder}
                content={resume.content}
                paginated
              />
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
