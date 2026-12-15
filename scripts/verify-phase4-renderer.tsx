import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  COMPONENT_REGISTRY,
  OFFICIAL_COMPONENT_LIST,
  getComponentDefinition,
  hasComponentDefinition,
  validateRegisteredBlock,
  createRegisteredBlock,
  DynamicBlockRenderer,
  DynamicPageRenderer,
  DynamicPortfolioRenderer,
  sanitizeSafeUrl,
} from '../packages/components/src/index';
import {
  OFFICIAL_BLOCK_TYPES,
  DEFAULT_THEME,
  createStarterPortfolio,
} from '../packages/schema/src/index';
import type {
  BlockSchema,
  PageSchema,
  PortfolioDocument,
} from '../packages/types/src/index';

console.log('=== PAGECRAFT PHASE 4 — MILESTONE D.4.4: COMPONENT REGISTRY & DYNAMIC RENDERER VERIFICATION ===\n');

let pass = 0;
let fail = 0;

function check(condition: boolean, desc: string): void {
  if (condition) {
    console.log(`  [PASS] ${desc}`);
    pass++;
  } else {
    console.error(`  [FAIL] ${desc}`);
    fail++;
  }
}

function runTests(): void {
  // ====================================================
  // TEST 1: Component Registry Contract & Completeness
  // ====================================================
  console.log('Test 1: Component Registry Completeness & Metadata');
  check(
    OFFICIAL_COMPONENT_LIST.length === 14,
    'OFFICIAL_COMPONENT_LIST exports exactly 14 official block definitions'
  );
  check(
    OFFICIAL_BLOCK_TYPES.every((type) => hasComponentDefinition(type)),
    'All 14 official block types exist in COMPONENT_REGISTRY'
  );
  check(
    hasComponentDefinition('header'),
    'Legacy "header" alias exists in COMPONENT_REGISTRY'
  );
  check(
    !hasComponentDefinition('non-existent-block'),
    'hasComponentDefinition returns false for unsupported block type'
  );
  check(
    getComponentDefinition('non-existent-block') === undefined,
    'getComponentDefinition returns undefined for unsupported block type'
  );

  for (const def of OFFICIAL_COMPONENT_LIST) {
    const hasContractFields =
      typeof def.type === 'string' &&
      typeof def.version === 'number' &&
      typeof def.label === 'string' &&
      typeof def.defaultProps === 'function' &&
      Boolean(def.schema) &&
      typeof def.renderer === 'function' &&
      Array.isArray(def.responsiveRules?.supportedBreakpoints) &&
      typeof def.validation === 'function';
    check(hasContractFields, `Registry entry "${def.type}" satisfies ComponentDefinition contract`);
  }

  // ====================================================
  // TEST 2: Registry Creation & Validation
  // ====================================================
  console.log('\nTest 2: Registry Creation & Validation Helpers');
  const createdOfficialBlocks: BlockSchema[] = [];

  for (let i = 0; i < OFFICIAL_BLOCK_TYPES.length; i++) {
    const type = OFFICIAL_BLOCK_TYPES[i];
    const block = createRegisteredBlock(type, `reg-${type}-1`, i);
    const validation = validateRegisteredBlock(block);
    check(validation.valid && validation.errors.length === 0, `createRegisteredBlock("${type}") passes validation`);
    createdOfficialBlocks.push(block);
  }

  check(!validateRegisteredBlock(null).valid, 'validateRegisteredBlock rejects null');
  check(!validateRegisteredBlock({}).valid, 'validateRegisteredBlock rejects object missing type');
  check(!validateRegisteredBlock({ type: 'unknown-type' }).valid, 'validateRegisteredBlock rejects unsupported type');
  check(
    !validateRegisteredBlock({
      id: 'bad-contact',
      type: 'contact',
      order: 0,
      padding: { top: 20, bottom: 20 },
      hidden: false,
      content: { title: 'Contact', email: 'invalid-email', showContactForm: true },
    }).valid,
    'validateRegisteredBlock rejects invalid block properties with descriptive errors'
  );

  // ====================================================
  // TEST 3: Render All 14 Official Blocks Dynamically
  // ====================================================
  console.log('\nTest 3: DynamicBlockRenderer Across All 14 Official Block Types');
  const expectedTextByType: Record<string, string> = {
    hero: 'Alex Morgan',
    about: 'About Me',
    projects: 'Distributed Real-Time Engine',
    skills: 'TypeScript',
    experience: 'Senior Software Engineer',
    contact: 'alex.morgan@example.com',
    education: 'State University of Technology',
    certifications: 'MongoDB Certified Developer Associate',
    services: 'Full-Stack Architecture &amp; MVP Delivery',
    testimonials: 'Jordan Lee',
    'social-links': 'GitHub',
    'image-gallery': 'Engineering studio showcase',
    achievements: 'Open Source Maintainer Award',
    'rich-text': 'custom formatted notes',
  };

  for (const block of createdOfficialBlocks) {
    const html = renderToStaticMarkup(
      <DynamicBlockRenderer block={block} theme={DEFAULT_THEME} />
    );
    const expectedText = expectedTextByType[block.type];
    check(
      html.includes(`data-block-type="${block.type}"`) &&
        html.includes(`data-block-id="${block.id}"`) &&
        !html.includes('data-block-status=') &&
        html.includes(expectedText),
      `Dynamically renders "${block.type}" block with expected domain content`
    );
  }

  // Legacy 'header' block rendering
  const legacyHeader = createRegisteredBlock('header', 'reg-header-legacy', 0);
  const legacyHtml = renderToStaticMarkup(
    <DynamicBlockRenderer block={legacyHeader} theme={DEFAULT_THEME} />
  );
  check(
    legacyHtml.includes('data-block-type="header"') && legacyHtml.includes('Alex Morgan'),
    'Dynamically renders backwards-compatible "header" block through Hero renderer'
  );

  // ====================================================
  // TEST 4: Unsupported & Malformed Block Safety
  // ====================================================
  console.log('\nTest 4: Safe Handling of Unsupported & Invalid Block Payloads');
  const unsupportedHtml = renderToStaticMarkup(
    <DynamicBlockRenderer
      block={{ id: 'b-future', type: 'future-3d-canvas', order: 0, content: {} }}
    />
  );
  check(
    unsupportedHtml.includes('data-block-status="unsupported"') &&
      unsupportedHtml.includes('Unsupported block type'),
    'Unsupported block type renders safe fallback without throwing'
  );

  const invalidPayloadHtml = renderToStaticMarkup(
    <DynamicBlockRenderer
      block={{
        id: 'b-corrupt',
        type: 'contact',
        order: 0,
        padding: { top: 40, bottom: 40 },
        hidden: false,
        content: { title: 'Hi', email: 'not-an-email', showContactForm: true },
      }}
    />
  );
  check(
    invalidPayloadHtml.includes('data-block-status="invalid"') &&
      invalidPayloadHtml.includes('Invalid block configuration'),
    'Invalid block properties render safe fallback with validation feedback'
  );

  const nullPayloadHtml = renderToStaticMarkup(<DynamicBlockRenderer block={null} />);
  check(nullPayloadHtml.includes('data-block-status="invalid"'), 'Null block payload renders safe fallback');

  const customFallbackHtml = renderToStaticMarkup(
    <DynamicBlockRenderer
      block={{ id: 'b-x', type: 'unknown', order: 0 }}
      renderFallback={(info) => <div data-custom-fallback={info.reason}>Custom Fallback</div>}
    />
  );
  check(
    customFallbackHtml.includes('data-custom-fallback="unsupported"'),
    'Custom renderFallback callback handles unsupported block cleanly'
  );

  // ====================================================
  // TEST 5: Visibility, Styles, Breakpoints & XSS Defense
  // ====================================================
  console.log('\nTest 5: Visibility, Breakpoint Columns, Styles & XSS Sanitization');
  const hiddenBlock = { ...createdOfficialBlocks[1], hidden: true };
  check(
    renderToStaticMarkup(<DynamicBlockRenderer block={hiddenBlock} />) === '',
    'Hidden block (hidden: true) renders empty markup by default'
  );
  check(
    renderToStaticMarkup(<DynamicBlockRenderer block={hiddenBlock} showHidden />).includes('About Me'),
    'Hidden block renders when showHidden=true'
  );

  const mobileHiddenBlock: BlockSchema = {
    ...createdOfficialBlocks[1],
    visibility: { desktop: true, tablet: true, mobile: false },
  };
  check(
    renderToStaticMarkup(<DynamicBlockRenderer block={mobileHiddenBlock} breakpoint="desktop" />).includes('About Me') &&
      renderToStaticMarkup(<DynamicBlockRenderer block={mobileHiddenBlock} breakpoint="mobile" />) === '',
    'Breakpoint visibility hides block cleanly on mobile while preserving desktop render'
  );

  const galleryBlock = createdOfficialBlocks.find((b) => b.type === 'image-gallery')!;
  const desktopGalleryHtml = renderToStaticMarkup(
    <DynamicBlockRenderer block={galleryBlock} breakpoint="desktop" />
  );
  const mobileGalleryHtml = renderToStaticMarkup(
    <DynamicBlockRenderer block={galleryBlock} breakpoint="mobile" />
  );
  check(
    desktopGalleryHtml.includes('repeat(3, minmax(0, 1fr))') &&
      mobileGalleryHtml.includes('repeat(1, minmax(0, 1fr))'),
    'Gallery grid resolves 3 columns on desktop and 1 column on mobile'
  );

  check(sanitizeSafeUrl('javascript:alert(1)') === undefined, 'sanitizeSafeUrl blocks javascript: protocol');
  check(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>') === undefined, 'sanitizeSafeUrl blocks data: protocol');
  check(sanitizeSafeUrl('https://github.com/alex') === 'https://github.com/alex', 'sanitizeSafeUrl permits https: URL');

  const xssHeroBlock: BlockSchema = {
    ...createdOfficialBlocks[0],
    type: 'hero',
    content: {
      fullName: 'Alex <Safe>',
      headline: 'Engineer',
      bioShort: 'Bio',
      socialLinks: [],
      ctaButton: { label: 'Click Me', url: 'javascript:alert(1)' },
    },
  } as BlockSchema;
  const xssHeroHtml = renderToStaticMarkup(<DynamicBlockRenderer block={xssHeroBlock} />);
  check(
    !xssHeroHtml.includes('javascript:alert(1)') && xssHeroHtml.includes('Alex &lt;Safe&gt;'),
    'Sanitizes dangerous javascript: CTA URLs and escapes text HTML safely'
  );

  // ====================================================
  // TEST 6: DynamicPageRenderer & PortfolioDocument Integration
  // ====================================================
  console.log('\nTest 6: DynamicPageRenderer & DynamicPortfolioRenderer Canonical Integration');
  const unsortedBlocks = [
    { ...createdOfficialBlocks[2], id: 'blk-third', order: 2 },
    { ...createdOfficialBlocks[0], id: 'blk-first', order: 0 },
    { ...createdOfficialBlocks[1], id: 'blk-second', order: 1 },
  ];
  const unsortedPage: PageSchema = {
    id: 'page-ordered',
    slug: 'ordered',
    title: 'Ordered Page',
    isHomePage: false,
    isVisible: true,
    blocks: unsortedBlocks,
  };
  const pageHtml = renderToStaticMarkup(<DynamicPageRenderer page={unsortedPage} />);
  const idxFirst = pageHtml.indexOf('data-block-id="blk-first"');
  const idxSecond = pageHtml.indexOf('data-block-id="blk-second"');
  const idxThird = pageHtml.indexOf('data-block-id="blk-third"');
  check(
    idxFirst !== -1 && idxFirst < idxSecond && idxSecond < idxThird,
    'DynamicPageRenderer sorts blocks deterministically by order without mutating input'
  );
  check(unsortedPage.blocks[0].id === 'blk-third', 'Source page.blocks array remains unmutated');

  // Starter portfolio + multi-page navigation resolution
  const starterPortfolio = createStarterPortfolio('u-1', 'ws-1', 'alex-render');
  const secondPage: PageSchema = {
    id: 'page-credentials',
    slug: 'credentials',
    title: 'Credentials',
    isHomePage: false,
    isVisible: true,
    blocks: createdOfficialBlocks.slice(6), // Remaining 8 extended blocks
  };
  const hiddenPage: PageSchema = {
    id: 'page-secret',
    slug: 'secret',
    title: 'Hidden Draft Page',
    isHomePage: false,
    isVisible: false,
    blocks: [],
  };

  const fullPortfolio: PortfolioDocument = {
    ...starterPortfolio,
    title: 'Alex Morgan Studio',
    navigation: {
      showNavbar: true,
      sticky: true,
      links: [
        { label: 'Home', pageId: 'page-home' },
        { label: 'Credentials', pageId: 'page-credentials' },
        { label: 'Hidden', pageId: 'page-secret' },
        { label: 'Broken Ref', pageId: 'page-does-not-exist' },
      ],
    },
    pages: [starterPortfolio.pages[0], secondPage, hiddenPage],
  };

  const homeRenderHtml = renderToStaticMarkup(
    <DynamicPortfolioRenderer portfolio={fullPortfolio} />
  );
  check(
    homeRenderHtml.includes('data-portfolio-slug="alex-render"') &&
      homeRenderHtml.includes('--pc-color-primary:#0ea5e9') &&
      homeRenderHtml.includes('Alex Morgan Studio') &&
      homeRenderHtml.includes('href="#/"') &&
      homeRenderHtml.includes('href="#/credentials"') &&
      !homeRenderHtml.includes('Hidden Draft Page') &&
      !homeRenderHtml.includes('Broken Ref') &&
      homeRenderHtml.includes('Distributed Real-Time Engine'),
    'DynamicPortfolioRenderer renders theme CSS variables, ID-resolved visible navigation, and home page blocks'
  );

  const credentialsRenderHtml = renderToStaticMarkup(
    <DynamicPortfolioRenderer portfolio={fullPortfolio} activePageId="page-credentials" />
  );
  check(
    credentialsRenderHtml.includes('data-page-id="page-credentials"') &&
      credentialsRenderHtml.includes('State University of Technology') &&
      credentialsRenderHtml.includes('Open Source Maintainer Award'),
    'DynamicPortfolioRenderer switches pages cleanly via activePageId'
  );

  // Genuine empty portfolio state (no fake demo content injected)
  const emptyPortfolio: PortfolioDocument = {
    ...starterPortfolio,
    pages: [],
  };
  const emptyHtml = renderToStaticMarkup(<DynamicPortfolioRenderer portfolio={emptyPortfolio} />);
  check(
    emptyHtml.includes('This portfolio has no pages yet.'),
    'Empty portfolio renders genuine empty state without fabricating demo content'
  );

  console.log(`\n====================================================`);
  console.log(`Total checks: ${pass + fail} | Passed: ${pass} | Failed: ${fail}`);
  console.log(`====================================================\n`);

  if (fail > 0) {
    process.exit(1);
  }
}

runTests();
