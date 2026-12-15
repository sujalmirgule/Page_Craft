import React, { useState } from 'react';
import type { BlockSchema, BreakpointKey, ThemeConfig } from '@pagecraft/types';
import {
  THEME_PRESETS,
  FONT_PAIRINGS,
  resolveThemeConfig,
} from '@pagecraft/theme-engine';
import { Eye, EyeOff, Plus, Trash2, Upload, Palette, Sliders, Box } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from './ToastProvider';
import { useAuthStore } from '../stores/authStore';

interface BlockInspectorProps {
  block: BlockSchema | null;
  theme: ThemeConfig;
  breakpoint: BreakpointKey;
  portfolioId: string;
  onUpdateBlock: (patch: Partial<BlockSchema>) => void;
  onUpdateTheme: (theme: ThemeConfig) => void;
}

export const BlockInspector: React.FC<BlockInspectorProps> = ({
  block,
  theme,
  breakpoint,
  portfolioId,
  onUpdateBlock,
  onUpdateTheme,
}) => {
  const { notify } = useToast();
  const { activeWorkspaceId } = useAuthStore();
  const [inspectorTab, setInspectorTab] = useState<'content' | 'style' | 'theme'>(
    block ? 'content' : 'theme'
  );
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const handleCloudinaryUpload = async (
    file: File,
    onUrlReady: (secureUrl: string) => void
  ) => {
    if (!activeWorkspaceId) return;
    setUploadingMedia(true);
    try {
      const signed = await apiRequest<{
        cloudName: string;
        apiKey: string;
        timestamp: number;
        folder: string;
        signature: string;
        uploadUrl: string;
      }>('/media/sign-upload', {
        method: 'POST',
        body: { workspaceId: activeWorkspaceId, portfolioId },
      });

      const form = new FormData();
      form.append('file', file);
      form.append('api_key', signed.apiKey);
      form.append('timestamp', String(signed.timestamp));
      form.append('folder', signed.folder);
      form.append('signature', signed.signature);

      const uploadResp = await fetch(signed.uploadUrl, { method: 'POST', body: form });
      if (!uploadResp.ok) throw new Error('Cloudinary upload failed');
      const uploaded = await uploadResp.json();

      await apiRequest('/media/assets', {
        method: 'POST',
        body: {
          workspaceId: activeWorkspaceId,
          portfolioId,
          publicId: uploaded.public_id,
          secureUrl: uploaded.secure_url,
          format: uploaded.format || 'webp',
          bytes: uploaded.bytes || file.size,
          width: uploaded.width,
          height: uploaded.height,
          originalFilename: file.name,
          folder: signed.folder,
        },
      });

      onUrlReady(uploaded.secure_url);
      notify('success', 'Asset uploaded', `${file.name} saved to workspace media library.`);
    } catch (err: any) {
      notify('error', 'Upload unavailable', err?.message || 'Cloudinary upload failed');
    } finally {
      setUploadingMedia(false);
    }
  };

  const updateContent = (patch: Record<string, any>) => {
    if (!block) return;
    onUpdateBlock({ content: { ...(block as any).content, ...patch } } as any);
  };

  const updateListField = (listKey: string, nextList: any[]) => {
    updateContent({ [listKey]: nextList });
  };

  const inputClass =
    'w-full rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 px-2.5 py-1.5 text-xs text-[#191A16] placeholder:text-[#8E8B7A] focus:border-[#777B52] focus:bg-[#FFFDF7] focus:outline-none transition-colors';
  const labelClass = 'block text-[11px] font-medium text-[#615F52] mb-1';

  const renderContentEditor = () => {
    if (!block) {
      return (
        <div className="p-4 text-xs text-[#615F52] text-center space-y-2">
          <p>Select a block on the canvas to edit its fields, or switch to Theme Studio.</p>
        </div>
      );
    }

    const c: any = block.content;

    switch (block.type) {
      case 'hero':
      case 'header':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Full Name</label>
              <input className={inputClass} value={c.fullName || ''} onChange={(e) => updateContent({ fullName: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Headline</label>
              <input className={inputClass} value={c.headline || ''} onChange={(e) => updateContent({ headline: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Short Bio</label>
              <textarea rows={3} className={inputClass} value={c.bioShort || ''} onChange={(e) => updateContent({ bioShort: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Avatar URL</label>
              <div className="flex gap-1.5">
                <input className={inputClass} value={c.avatarUrl || ''} onChange={(e) => updateContent({ avatarUrl: e.target.value })} placeholder="https://..." />
                <label className="px-2 py-1.5 rounded-lg border border-[#E7E0D0] bg-[#F5EFE0] hover:bg-[#EFE7D4] text-xs text-[#191A16] cursor-pointer flex items-center gap-1 shrink-0 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingMedia}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleCloudinaryUpload(file, (url) => updateContent({ avatarUrl: url }));
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className={labelClass}>CTA Button Label / URL</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  className={inputClass}
                  placeholder="Label"
                  value={c.ctaButton?.label || ''}
                  onChange={(e) =>
                    updateContent({
                      ctaButton: e.target.value
                        ? { label: e.target.value, url: c.ctaButton?.url || '#contact' }
                        : undefined,
                    })
                  }
                />
                <input
                  className={inputClass}
                  placeholder="https:// or #contact"
                  value={c.ctaButton?.url || ''}
                  onChange={(e) =>
                    updateContent({
                      ctaButton: { label: c.ctaButton?.label || 'Contact', url: e.target.value },
                    })
                  }
                />
              </div>
            </div>
          </div>
        );

      case 'about':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Section Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Bio Paragraphs (one per line)</label>
              <textarea
                rows={4}
                className={inputClass}
                value={(c.bioParagraphs || []).join('\n')}
                onChange={(e) => updateContent({ bioParagraphs: e.target.value.split('\n').filter(Boolean) })}
              />
            </div>
            <div>
              <label className={labelClass}>Highlights (one per line)</label>
              <textarea
                rows={3}
                className={inputClass}
                value={(c.highlights || []).join('\n')}
                onChange={(e) => updateContent({ highlights: e.target.value.split('\n').filter(Boolean) })}
              />
            </div>
          </div>
        );

      case 'projects':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Section Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Layout</label>
              <select className={inputClass} value={c.layout || 'grid'} onChange={(e) => updateContent({ layout: e.target.value })}>
                <option value="grid">Grid</option>
                <option value="cards">Cards</option>
                <option value="compact">Compact</option>
              </select>
            </div>
            <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#3D3C34]">Projects ({c.projectsList?.length || 0})</span>
                <button
                  type="button"
                  onClick={() =>
                    updateListField('projectsList', [
                      ...(c.projectsList || []),
                      { id: `proj-${Date.now().toString(36)}`, title: 'New Project', description: 'Project summary', tags: ['TypeScript'] },
                    ])
                  }
                  className="text-[11px] text-[#777B52] hover:text-[#565A38] font-medium flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>
              {(c.projectsList || []).map((proj: any, idx: number) => (
                <div key={proj.id || idx} className="p-2.5 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-2">
                  <div className="flex justify-between gap-2">
                    <input
                      className={inputClass}
                      value={proj.title}
                      onChange={(e) => {
                        const next = [...c.projectsList];
                        next[idx] = { ...proj, title: e.target.value };
                        updateListField('projectsList', next);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => updateListField('projectsList', c.projectsList.filter((_: any, i: number) => i !== idx))}
                      className="text-rose-700 hover:text-rose-800 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    className={inputClass}
                    value={proj.description}
                    onChange={(e) => {
                      const next = [...c.projectsList];
                      next[idx] = { ...proj, description: e.target.value };
                      updateListField('projectsList', next);
                    }}
                  />
                  <input
                    className={inputClass}
                    placeholder="Tags comma-separated"
                    value={(proj.tags || []).join(', ')}
                    onChange={(e) => {
                      const next = [...c.projectsList];
                      next[idx] = { ...proj, tags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) };
                      updateListField('projectsList', next);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        );

      case 'skills':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Section Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.categories || []).map((cat: any, idx: number) => (
              <div key={idx} className="p-2.5 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-2">
                <div className="flex justify-between gap-2">
                  <input
                    className={inputClass}
                    value={cat.categoryName}
                    onChange={(e) => {
                      const next = [...c.categories];
                      next[idx] = { ...cat, categoryName: e.target.value };
                      updateListField('categories', next);
                    }}
                  />
                  <button type="button" onClick={() => updateListField('categories', c.categories.filter((_: any, i: number) => i !== idx))} className="text-rose-700 hover:text-rose-800 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  className={inputClass}
                  value={(cat.skillsList || []).join(', ')}
                  onChange={(e) => {
                    const next = [...c.categories];
                    next[idx] = { ...cat, skillsList: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) };
                    updateListField('categories', next);
                  }}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateListField('categories', [...(c.categories || []), { categoryName: 'Tools', skillsList: ['Docker'] }])}
              className="text-xs text-[#777B52] hover:text-[#565A38] font-medium flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Skill Group
            </button>
          </div>
        );

      case 'experience':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Section Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.timeline || []).map((exp: any, idx: number) => (
              <div key={idx} className="p-2.5 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-1.5">
                <div className="flex justify-between gap-2">
                  <input
                    className={inputClass}
                    placeholder="Role"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...c.timeline];
                      next[idx] = { ...exp, role: e.target.value };
                      updateListField('timeline', next);
                    }}
                  />
                  <button type="button" onClick={() => updateListField('timeline', c.timeline.filter((_: any, i: number) => i !== idx))} className="text-rose-700 hover:text-rose-800 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  className={inputClass}
                  placeholder="Company"
                  value={exp.company}
                  onChange={(e) => {
                    const next = [...c.timeline];
                    next[idx] = { ...exp, company: e.target.value };
                    updateListField('timeline', next);
                  }}
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    className={inputClass}
                    placeholder="Start (2023-01)"
                    value={exp.startDate}
                    onChange={(e) => {
                      const next = [...c.timeline];
                      next[idx] = { ...exp, startDate: e.target.value };
                      updateListField('timeline', next);
                    }}
                  />
                  <input
                    className={inputClass}
                    placeholder="End or Present"
                    value={exp.endDate}
                    onChange={(e) => {
                      const next = [...c.timeline];
                      next[idx] = { ...exp, endDate: e.target.value };
                      updateListField('timeline', next);
                    }}
                  />
                </div>
                <textarea
                  rows={2}
                  className={inputClass}
                  placeholder="Achievements (one per line)"
                  value={(exp.achievements || []).join('\n')}
                  onChange={(e) => {
                    const next = [...c.timeline];
                    next[idx] = { ...exp, achievements: e.target.value.split('\n').filter(Boolean) };
                    updateListField('timeline', next);
                  }}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                updateListField('timeline', [
                  ...(c.timeline || []),
                  { role: 'Software Engineer', company: 'Company', startDate: '2024-01', endDate: 'Present', isCurrent: true, achievements: ['Built core features'] },
                ])
              }
              className="text-xs text-[#777B52] hover:text-[#565A38] font-medium flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Role
            </button>
          </div>
        );

      case 'contact':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Section Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input type="email" className={inputClass} value={c.email || ''} onChange={(e) => updateContent({ email: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input className={inputClass} value={c.phone || ''} onChange={(e) => updateContent({ phone: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Location</label>
              <input className={inputClass} value={c.location || ''} onChange={(e) => updateContent({ location: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#3D3C34]">
              <input type="checkbox" checked={Boolean(c.showContactForm)} onChange={(e) => updateContent({ showContactForm: e.target.checked })} />
              <span>Display contact form</span>
            </label>
          </div>
        );

      case 'education':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.entries || []).map((edu: any, idx: number) => (
              <div key={edu.id || idx} className="p-2.5 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-1.5">
                <input
                  className={inputClass}
                  placeholder="Institution"
                  value={edu.institution}
                  onChange={(e) => {
                    const next = [...c.entries];
                    next[idx] = { ...edu, institution: e.target.value };
                    updateListField('entries', next);
                  }}
                />
                <input
                  className={inputClass}
                  placeholder="Degree"
                  value={edu.degree}
                  onChange={(e) => {
                    const next = [...c.entries];
                    next[idx] = { ...edu, degree: e.target.value };
                    updateListField('entries', next);
                  }}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                updateListField('entries', [
                  ...(c.entries || []),
                  { id: `edu-${Date.now().toString(36)}`, institution: 'University', degree: 'B.S. Computer Science', startDate: '2020', endDate: '2024', highlights: [] },
                ])
              }
              className="text-xs text-[#777B52] hover:text-[#565A38] font-medium flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Education
            </button>
          </div>
        );

      case 'certifications':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.items || []).map((cert: any, idx: number) => (
              <div key={cert.id || idx} className="p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-1.5">
                <input
                  className={inputClass}
                  value={cert.name}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...cert, name: e.target.value };
                    updateListField('items', next);
                  }}
                />
                <input
                  className={inputClass}
                  value={cert.issuer}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...cert, issuer: e.target.value };
                    updateListField('items', next);
                  }}
                />
              </div>
            ))}
          </div>
        );

      case 'services':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.servicesList || []).map((srv: any, idx: number) => (
              <div key={srv.id || idx} className="p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-1.5">
                <input
                  className={inputClass}
                  value={srv.name}
                  onChange={(e) => {
                    const next = [...c.servicesList];
                    next[idx] = { ...srv, name: e.target.value };
                    updateListField('servicesList', next);
                  }}
                />
                <textarea
                  rows={2}
                  className={inputClass}
                  value={srv.description}
                  onChange={(e) => {
                    const next = [...c.servicesList];
                    next[idx] = { ...srv, description: e.target.value };
                    updateListField('servicesList', next);
                  }}
                />
              </div>
            ))}
          </div>
        );

      case 'testimonials':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.items || []).map((t: any, idx: number) => (
              <div key={t.id || idx} className="p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-1.5">
                <input
                  className={inputClass}
                  value={t.authorName}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...t, authorName: e.target.value };
                    updateListField('items', next);
                  }}
                />
                <textarea
                  rows={2}
                  className={inputClass}
                  value={t.quote}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...t, quote: e.target.value };
                    updateListField('items', next);
                  }}
                />
              </div>
            ))}
          </div>
        );

      case 'social-links':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.links || []).map((lnk: any, idx: number) => (
              <div key={idx} className="grid grid-cols-2 gap-1.5">
                <input
                  className={inputClass}
                  value={lnk.platform}
                  onChange={(e) => {
                    const next = [...c.links];
                    next[idx] = { ...lnk, platform: e.target.value };
                    updateListField('links', next);
                  }}
                />
                <input
                  className={inputClass}
                  value={lnk.url}
                  onChange={(e) => {
                    const next = [...c.links];
                    next[idx] = { ...lnk, url: e.target.value };
                    updateListField('links', next);
                  }}
                />
              </div>
            ))}
          </div>
        );

      case 'image-gallery':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Columns</label>
              <select className={inputClass} value={c.columns || 3} onChange={(e) => updateContent({ columns: Number(e.target.value) })}>
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </div>
            <label className="w-full py-2.5 rounded-xl border border-dashed border-[#777B52]/50 bg-[#F5EFE0] hover:bg-[#EFE7D4] text-[#565A38] font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingMedia ? 'Uploading...' : 'Upload Image to Cloudinary'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingMedia}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleCloudinaryUpload(file, (url) =>
                      updateListField('images', [
                        ...(c.images || []),
                        { id: `img-${Date.now().toString(36)}`, url, alt: file.name, caption: '' },
                      ])
                    );
                  }
                }}
              />
            </label>
            {(c.images || []).map((img: any, idx: number) => (
              <div key={img.id || idx} className="p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-1">
                <div className="flex justify-between gap-1.5">
                  <input
                    className={inputClass}
                    value={img.url}
                    onChange={(e) => {
                      const next = [...c.images];
                      next[idx] = { ...img, url: e.target.value };
                      updateListField('images', next);
                    }}
                  />
                  <button type="button" onClick={() => updateListField('images', c.images.filter((_: any, i: number) => i !== idx))} className="text-rose-700 hover:text-rose-800 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  className={inputClass}
                  placeholder="Alt text"
                  value={img.alt}
                  onChange={(e) => {
                    const next = [...c.images];
                    next[idx] = { ...img, alt: e.target.value };
                    updateListField('images', next);
                  }}
                />
              </div>
            ))}
          </div>
        );

      case 'achievements':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            {(c.items || []).map((ach: any, idx: number) => (
              <div key={ach.id || idx} className="p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 space-y-1">
                <input
                  className={inputClass}
                  value={ach.title}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...ach, title: e.target.value };
                    updateListField('items', next);
                  }}
                />
                <textarea
                  rows={2}
                  className={inputClass}
                  value={ach.description}
                  onChange={(e) => {
                    const next = [...c.items];
                    next[idx] = { ...ach, description: e.target.value };
                    updateListField('items', next);
                  }}
                />
              </div>
            ))}
          </div>
        );

      case 'rich-text':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Heading</label>
              <input className={inputClass} value={c.title || ''} onChange={(e) => updateContent({ title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Body Content</label>
              <textarea rows={7} className={inputClass} value={c.body || ''} onChange={(e) => updateContent({ body: e.target.value })} />
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Sub-tabs */}
      <div className="grid grid-cols-3 border-b border-[#E7E0D0] bg-[#F5EFE0]/60 p-1.5 gap-1">
        {[
          { id: 'content', label: 'Block', icon: Box },
          { id: 'style', label: 'Responsive', icon: Sliders },
          { id: 'theme', label: 'Theme', icon: Palette },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setInspectorTab(t.id as any)}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                inspectorTab === t.id
                  ? 'bg-[#191A16] text-[#FFF8E8] shadow-xs'
                  : 'text-[#615F52] hover:text-[#191A16]'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {inspectorTab === 'content' && renderContentEditor()}

        {inspectorTab === 'style' && block && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#191A16]">Block Visibility</span>
              <button
                type="button"
                onClick={() => onUpdateBlock({ hidden: !block.hidden })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8] text-xs font-medium text-[#191A16]"
              >
                {block.hidden ? <EyeOff className="w-3.5 h-3.5 text-rose-700" /> : <Eye className="w-3.5 h-3.5 text-[#777B52]" />}
                <span>{block.hidden ? 'Hidden' : 'Visible'}</span>
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
              <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
                {breakpoint} Padding Overrides
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass}>Top (px)</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    className={inputClass}
                    value={block.responsive?.paddingTop?.[breakpoint] ?? block.padding.top}
                    onChange={(e) =>
                      onUpdateBlock({
                        responsive: {
                          ...block.responsive,
                          paddingTop: {
                            ...block.responsive?.paddingTop,
                            [breakpoint]: Number(e.target.value),
                          },
                        },
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Bottom (px)</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    className={inputClass}
                    value={block.responsive?.paddingBottom?.[breakpoint] ?? block.padding.bottom}
                    onChange={(e) =>
                      onUpdateBlock({
                        responsive: {
                          ...block.responsive,
                          paddingBottom: {
                            ...block.responsive?.paddingBottom,
                            [breakpoint]: Number(e.target.value),
                          },
                        },
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
              <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
                Device Visibility
              </p>
              {(['desktop', 'tablet', 'mobile'] as BreakpointKey[]).map((bp) => {
                const isVis = block.visibility?.[bp] !== false;
                return (
                  <label key={bp} className="flex items-center justify-between text-xs text-[#3D3C34] capitalize">
                    <span>Show on {bp}</span>
                    <input
                      type="checkbox"
                      checked={isVis}
                      onChange={(e) =>
                        onUpdateBlock({
                          visibility: {
                            ...block.visibility,
                            [bp]: e.target.checked,
                          },
                        })
                      }
                    />
                  </label>
                );
              })}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
              <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
                Block Styles
              </p>
              <div>
                <label className={labelClass}>Text Alignment</label>
                <select
                  className={inputClass}
                  value={block.styles?.textAlign || 'left'}
                  onChange={(e) =>
                    onUpdateBlock({ styles: { ...block.styles, textAlign: e.target.value as any } })
                  }
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {inspectorTab === 'theme' && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Theme Presets (Content Preserved)</label>
              <div className="space-y-1.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateTheme(resolveThemeConfig(theme, { presetId: preset.id }))}
                    className="w-full text-left p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/70 hover:border-[#777B52] hover:bg-[#F5EFE0] transition-colors flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#191A16]">{preset.name}</p>
                      <p className="text-[10px] text-[#615F52]">{preset.description}</p>
                    </div>
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-[#191A16]/15"
                      style={{ backgroundColor: preset.theme.colorPalette.primary }}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#E7E0D0] space-y-2">
              <label className={labelClass}>Font Pairing</label>
              <select
                className={inputClass}
                value={theme.fontFamily}
                onChange={(e) => onUpdateTheme(resolveThemeConfig(theme, { fontFamily: e.target.value }))}
              >
                {FONT_PAIRINGS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-[#E7E0D0] space-y-2">
              <label className={labelClass}>Palette Tokens</label>
              {(['primary', 'background', 'surface', 'text'] as const).map((tokenKey) => (
                <div key={tokenKey} className="flex items-center justify-between gap-2 text-xs">
                  <span className="capitalize text-[#3D3C34]">{tokenKey}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={theme.colorPalette[tokenKey]}
                      onChange={(e) =>
                        onUpdateTheme(
                          resolveThemeConfig(theme, {
                            colorPalette: { [tokenKey]: e.target.value },
                          })
                        )
                      }
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-[11px] text-[#615F52]">
                      {theme.colorPalette[tokenKey]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
