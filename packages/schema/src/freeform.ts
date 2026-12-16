import type {
  FreeformElement,
  FreeformElementType,
  PortfolioDocument,
  ResumeIntegrationBlock,
} from '@pagecraft/types';

export interface FreeformElementRegistryEntry {
  type: FreeformElementType;
  label: string;
  category: 'Typography' | 'Media' | 'Interactive' | 'Layout' | 'Composite';
  defaultLayoutMode: 'flow' | 'grid' | 'flex' | 'free';
  defaultStyles: FreeformElement['styles'];
  defaultContent: Record<string, any>;
}

export const FREEFORM_ELEMENT_REGISTRY: FreeformElementRegistryEntry[] = [
  {
    type: 'heading',
    label: 'Heading',
    category: 'Typography',
    defaultLayoutMode: 'flow',
    defaultStyles: { fontSize: '32px', fontWeight: '700', padding: '8px 0px', textAlign: 'left' },
    defaultContent: { text: 'Crafted Digital Experiences', level: 'h2' },
  },
  {
    type: 'subheading',
    label: 'Subheading',
    category: 'Typography',
    defaultLayoutMode: 'flow',
    defaultStyles: { fontSize: '20px', fontWeight: '600', padding: '4px 0px', textAlign: 'left' },
    defaultContent: { text: 'Systems architecture & product engineering', level: 'h3' },
  },
  {
    type: 'paragraph',
    label: 'Paragraph',
    category: 'Typography',
    defaultLayoutMode: 'flow',
    defaultStyles: { fontSize: '15px', fontWeight: '400', padding: '6px 0px', textAlign: 'left' },
    defaultContent: {
      text: 'Write a concise story describing your engineering approach, outcomes, and collaborative process.',
    },
  },
  {
    type: 'rich-text',
    label: 'Rich Text',
    category: 'Typography',
    defaultLayoutMode: 'flow',
    defaultStyles: { fontSize: '15px', padding: '12px', borderRadius: '12px' },
    defaultContent: { title: 'Editorial Note', body: 'Highlight key takeaways or structured markdown notes.', format: 'markdown' },
  },
  {
    type: 'image',
    label: 'Image',
    category: 'Media',
    defaultLayoutMode: 'flow',
    defaultStyles: { width: '100%', borderRadius: '16px', padding: '4px 0px' },
    defaultContent: { url: '', alt: 'Portfolio showcase visual', caption: '' },
  },
  {
    type: 'image-gallery',
    label: 'Image Gallery',
    category: 'Media',
    defaultLayoutMode: 'grid',
    defaultStyles: { columns: 2, gap: '12px', borderRadius: '12px' },
    defaultContent: { images: [{ url: '', caption: 'Case Study Snapshot' }, { url: '', caption: 'System Diagram' }] },
  },
  {
    type: 'video-embed',
    label: 'Video Embed',
    category: 'Media',
    defaultLayoutMode: 'flow',
    defaultStyles: { width: '100%', borderRadius: '14px', padding: '8px 0px' },
    defaultContent: { url: 'https://www.youtube.com/embed/dQw4w9WgXcQ', title: 'Product Walkthrough' },
  },
  {
    type: 'button',
    label: 'Button',
    category: 'Interactive',
    defaultLayoutMode: 'flow',
    defaultStyles: { backgroundColor: '#777B52', textColor: '#FFF8E8', borderRadius: '9999px', padding: '10px 20px', fontWeight: '600' },
    defaultContent: { label: 'View Case Study', url: 'https://example.com', variant: 'primary' },
  },
  {
    type: 'link',
    label: 'Link',
    category: 'Interactive',
    defaultLayoutMode: 'flow',
    defaultStyles: { fontSize: '14px', fontWeight: '600', textColor: '#777B52' },
    defaultContent: { label: 'Read Architecture Notes →', url: 'https://example.com' },
  },
  {
    type: 'icon',
    label: 'Icon Badge',
    category: 'Interactive',
    defaultLayoutMode: 'flow',
    defaultStyles: { padding: '10px', borderRadius: '12px', backgroundColor: '#F5EFE0', textColor: '#777B52' },
    defaultContent: { iconName: 'sparkles', label: 'Featured Highlight' },
  },
  {
    type: 'divider',
    label: 'Divider',
    category: 'Layout',
    defaultLayoutMode: 'flow',
    defaultStyles: { padding: '12px 0px', borderColor: '#E7E0D0' },
    defaultContent: { thickness: 1 },
  },
  {
    type: 'spacer',
    label: 'Spacer',
    category: 'Layout',
    defaultLayoutMode: 'flow',
    defaultStyles: { height: '32px' },
    defaultContent: { heightPx: 32 },
  },
  {
    type: 'container',
    label: 'Container',
    category: 'Layout',
    defaultLayoutMode: 'flow',
    defaultStyles: { padding: '24px', borderRadius: '20px', borderWidth: 1, borderColor: '#E7E0D0', backgroundColor: '#FFFDF7' },
    defaultContent: { title: 'Section Container' },
  },
  {
    type: 'grid',
    label: 'Responsive Grid',
    category: 'Layout',
    defaultLayoutMode: 'grid',
    defaultStyles: { columns: 2, gap: '16px', padding: '16px', borderRadius: '16px' },
    defaultContent: { title: '2-Column Grid' },
  },
  {
    type: 'flex-layout',
    label: 'Flex Layout',
    category: 'Layout',
    defaultLayoutMode: 'flex',
    defaultStyles: { flexDirection: 'row', gap: '12px', alignItems: 'center', justifyContent: 'space-between', padding: '12px' },
    defaultContent: { title: 'Flex Row' },
  },
  {
    type: 'card',
    label: 'Feature Card',
    category: 'Composite',
    defaultLayoutMode: 'flow',
    defaultStyles: { padding: '20px', borderRadius: '18px', borderWidth: 1, borderColor: '#E7E0D0', backgroundColor: '#FFFDF7', shadow: 'sm' },
    defaultContent: { heading: 'Selected Project', body: 'Concise outcome summary with technologies and metrics.', ctaLabel: 'Inspect', ctaUrl: '' },
  },
  {
    type: 'badge',
    label: 'Pill Badge',
    category: 'Composite',
    defaultLayoutMode: 'flow',
    defaultStyles: { backgroundColor: '#F4D76B', textColor: '#191A16', borderRadius: '9999px', padding: '4px 12px', fontSize: '12px', fontWeight: '600' },
    defaultContent: { text: 'Available for Q3 Advisory' },
  },
  {
    type: 'social-links',
    label: 'Social Links Row',
    category: 'Composite',
    defaultLayoutMode: 'flex',
    defaultStyles: { gap: '10px', flexDirection: 'row' },
    defaultContent: { links: [{ platform: 'GitHub', url: 'https://github.com' }, { platform: 'LinkedIn', url: 'https://linkedin.com' }] },
  },
  {
    type: 'custom-section',
    label: 'Custom Section',
    category: 'Composite',
    defaultLayoutMode: 'flow',
    defaultStyles: { padding: '24px', borderRadius: '20px', backgroundColor: '#FAF7EE', borderWidth: 1, borderColor: '#E7E0D0' },
    defaultContent: { eyebrow: 'OVERVIEW', heading: 'Custom Editorial Block', body: 'Combine bespoke copy and layout styling cleanly.' },
  },
  {
    type: 'pagecraft-block',
    label: 'Embedded Block Slot',
    category: 'Composite',
    defaultLayoutMode: 'flow',
    defaultStyles: { padding: '12px' },
    defaultContent: { embeddedBlockType: 'skills', label: 'Skills Matrix Slot' },
  },
];

export function createDefaultFreeformElement(
  type: FreeformElementType,
  id: string,
  order = 0,
  parentId: string | null = null
): FreeformElement {
  const def = FREEFORM_ELEMENT_REGISTRY.find((e) => e.type === type) || FREEFORM_ELEMENT_REGISTRY[0];
  return {
    id,
    type: def.type,
    label: def.label,
    parentId,
    groupId: null,
    order,
    layoutMode: def.defaultLayoutMode,
    position: { x: 24, y: 24 + order * 32, zIndex: order + 1 },
    styles: { ...def.defaultStyles },
    responsive: {
      desktop: { ...def.defaultStyles },
      tablet: { columns: Math.min(def.defaultStyles.columns || 2, 2) },
      mobile: { columns: 1, flexDirection: 'column', fontSize: def.type === 'heading' ? '24px' : undefined },
    },
    visibility: { desktop: true, tablet: true, mobile: true },
    locked: false,
    content: JSON.parse(JSON.stringify(def.defaultContent)),
  };
}

export function createDefaultResumeIntegrationBlock(id: string): ResumeIntegrationBlock {
  return {
    id,
    type: 'resume-integration',
    order: 6,
    padding: { top: 36, bottom: 36 },
    hidden: false,
    content: {
      title: 'Curriculum Vitae / Resume',
      mode: 'embedded',
      resumeId: '',
      shareSlug: '',
      buttonLabel: 'Download Verified Resume PDF',
      description: 'Inspect or download an explicitly authorized, redacted public copy of my resume.',
      showPageNavigation: true,
      allowFullScreen: true,
      allowDownloadInEmbed: true,
    },
  };
}

export function cloneElementsWithFreshIds(
  elements: FreeformElement[],
  prefix = 'cmp',
  sourceComponentId?: string
): FreeformElement[] {
  const idMap = new Map<string, string>();
  const stamp = Date.now().toString(36);
  elements.forEach((el, idx) => {
    idMap.set(el.id, `${prefix}-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`);
  });
  return elements.map((el) => ({
    ...JSON.parse(JSON.stringify(el)),
    id: idMap.get(el.id)!,
    parentId: el.parentId && idMap.has(el.parentId) ? idMap.get(el.parentId)! : null,
    ...(sourceComponentId ? { sourceComponentId } : {}),
  }));
}

export function migratePortfolioDocument(doc: PortfolioDocument): PortfolioDocument {
  if (!doc) return doc;
  const pages = Array.isArray(doc.pages)
    ? doc.pages.map((p) => ({
        ...p,
        editorMode: p.editorMode || doc.editorMode || 'blocks',
        blocks: Array.isArray(p.blocks) ? p.blocks : [],
        freeformElements: Array.isArray(p.freeformElements) ? p.freeformElements : [],
      }))
    : [];
  return {
    ...doc,
    schemaVersion: Math.max(doc.schemaVersion || 1, 2),
    editorMode: doc.editorMode || 'blocks',
    localComponents: Array.isArray(doc.localComponents) ? doc.localComponents : [],
    pages,
  };
}
