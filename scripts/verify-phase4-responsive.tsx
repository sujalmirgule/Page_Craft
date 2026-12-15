import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BREAKPOINT_CONFIG,
  resolveResponsiveValue,
  resolveBlockResponsiveConfig,
  generateResponsiveThemeTokens,
  DEFAULT_THEME_CONFIG,
} from '../packages/theme-engine/src/index.ts';
import { createDefaultBlock, createStarterPortfolio } from '../packages/schema/src/index.ts';
import { DynamicBlockRenderer, DynamicPortfolioRenderer } from '../packages/components/src/index.tsx';

console.log('=== PAGECRAFT PHASE 4 — MILESTONE D.4.6: RESPONSIVE ENGINE VERIFICATION ===\n');

let pass = 0;
let fail = 0;

function check(cond, desc) {
  if (cond) {
    console.log(`  [PASS] ${desc}`);
    pass++;
  } else {
    console.error(`  [FAIL] ${desc}`);
    fail++;
  }
}

// 1. Breakpoint definitions
check(BREAKPOINT_CONFIG.desktop.minWidth === 1024, 'Desktop breakpoint minWidth is 1024');
check(BREAKPOINT_CONFIG.tablet.previewWidthPx === 768, 'Tablet preview width is 768px');
check(BREAKPOINT_CONFIG.mobile.previewWidthPx === 390, 'Mobile preview width is 390px');

// 2. Fallback resolution chain (desktop -> tablet -> mobile -> default fallback)
const partialSpacing = { desktop: 80, tablet: 56 };
check(resolveResponsiveValue(partialSpacing, 'desktop', 40) === 80, 'Resolves explicit desktop value (80)');
check(resolveResponsiveValue(partialSpacing, 'tablet', 40) === 56, 'Resolves explicit tablet value (56)');
check(resolveResponsiveValue(partialSpacing, 'mobile', 40) === 56, 'Mobile inherits tablet value (56) when mobile omitted');

const desktopOnlySpacing = { desktop: 72 };
check(resolveResponsiveValue(desktopOnlySpacing, 'mobile', 40) === 72, 'Mobile falls back cleanly to desktop value (72)');
check(resolveResponsiveValue(undefined, 'tablet', 40) === 40, 'Undefined responsive config falls back cleanly to base fallback (40)');

// 3. Non-mutating block responsive resolution
const galleryBlock = createDefaultBlock('image-gallery', 'gallery-resp-1', 0);
galleryBlock.padding = { top: 44, bottom: 36 };
galleryBlock.responsive = {
  paddingTop: { desktop: 96, mobile: 24 },
  fontSize: { desktop: '16px', mobile: '14px' },
  columns: { desktop: 4, tablet: 2, mobile: 1 },
};
galleryBlock.visibility = { desktop: true, tablet: true, mobile: false };

const beforeSnap = JSON.stringify(galleryBlock);
const desktopState = resolveBlockResponsiveConfig(galleryBlock, 'desktop');
const tabletState = resolveBlockResponsiveConfig(galleryBlock, 'tablet');
const mobileState = resolveBlockResponsiveConfig(galleryBlock, 'mobile');

check(JSON.stringify(galleryBlock) === beforeSnap, 'resolveBlockResponsiveConfig never mutates source block');
check(desktopState.paddingTop === 96 && desktopState.columns === 4 && desktopState.visible === true, 'Resolves desktop padding, columns, and visibility');
check(tabletState.paddingTop === 96 && tabletState.fontSize === '16px' && tabletState.columns === 2, 'Tablet inherits desktop paddingTop and fontSize cleanly');
check(mobileState.paddingTop === 24 && mobileState.fontSize === '14px' && mobileState.visible === false && mobileState.columns === 1, 'Mobile applies mobile overrides and visibility=false');

// 4. Responsive theme tokens
const mobileTokens = generateResponsiveThemeTokens(DEFAULT_THEME_CONFIG, 'mobile');
const desktopTokens = generateResponsiveThemeTokens(DEFAULT_THEME_CONFIG, 'desktop');
check(mobileTokens['--pc-type-scale'] === '0.88' && mobileTokens['--pc-container-px'] === '16px', 'Mobile responsive tokens include scaled spacing/type tokens');
check(desktopTokens['--pc-type-scale'] === '1' && desktopTokens['--pc-container-px'] === '24px', 'Desktop responsive tokens preserve baseline scale');

// 5. DynamicRenderer integration across canonical single-document breakpoints
const canonicalDoc = createStarterPortfolio('u-1', 'ws-1', 'responsive-canonical');
canonicalDoc.pages[0].blocks[0].responsive = {
  paddingTop: { desktop: 88, tablet: 52, mobile: 28 },
  fontSize: { desktop: '18px', mobile: '14px' },
};
canonicalDoc.pages[0].blocks[1].visibility = { desktop: true, tablet: true, mobile: false };

const docSnapshot = JSON.stringify(canonicalDoc);
const htmlDesktop = renderToStaticMarkup(React.createElement(DynamicPortfolioRenderer, { portfolio: canonicalDoc, breakpoint: 'desktop' }));
const htmlTablet = renderToStaticMarkup(React.createElement(DynamicPortfolioRenderer, { portfolio: canonicalDoc, breakpoint: 'tablet' }));
const htmlMobile = renderToStaticMarkup(React.createElement(DynamicPortfolioRenderer, { portfolio: canonicalDoc, breakpoint: 'mobile' }));

check(JSON.stringify(canonicalDoc) === docSnapshot, 'Canonical portfolio document remains unmutated across all 3 breakpoint renders');
check(htmlDesktop.includes('padding-top:88px') && htmlDesktop.includes('About Me'), 'Desktop render includes 88px top padding and About Me block');
check(htmlTablet.includes('padding-top:52px') && htmlTablet.includes('About Me'), 'Tablet render includes 52px top padding and About Me block');
check(htmlMobile.includes('padding-top:28px') && !htmlMobile.includes('About Me'), 'Mobile render applies 28px padding and hides mobile-hidden About block');

const customHtml = renderToStaticMarkup(
  React.createElement(DynamicBlockRenderer, { block: galleryBlock, breakpoint: 'tablet' })
);
check(customHtml.includes('padding-top:96px') && customHtml.includes('repeat(2,'), 'DynamicBlockRenderer resolves inherited tablet padding (96px) and 2-column gallery layout');

console.log(`\n====================================================`);
console.log(`Total checks: ${pass + fail} | Passed: ${pass} | Failed: ${fail}`);
console.log(`====================================================\n`);
if (fail > 0) process.exit(1);
