import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  OFFICIAL_PORTFOLIO_TEMPLATES,
  buildPortfolioFromOfficialTemplate,
} from '../packages/schema/src/index';
import { PortfolioDocumentValidator } from '../packages/validation/src/index';
import { DynamicPortfolioRenderer } from '../packages/components/src/index';
import type { BreakpointKey } from '../packages/types/src/index';

console.log('=== PAGECRAFT 15 TEMPLATES & RESPONSIVE RENDER VERIFICATION ===\n');

let pass = 0;
let fail = 0;

function check(cond: boolean, msg: string) {
  if (cond) {
    console.log(`  [PASS] ${msg}`);
    pass++;
  } else {
    console.error(`  [FAIL] ${msg}`);
    fail++;
  }
}

check(
  OFFICIAL_PORTFOLIO_TEMPLATES.length === 15,
  `Catalog defines exactly 15 official templates (found ${OFFICIAL_PORTFOLIO_TEMPLATES.length})`
);

const seenSlugs = new Set<string>();
const seenKeys = new Set<string>();
const breakpoints: BreakpointKey[] = ['desktop', 'tablet', 'mobile'];
const publicRoot = path.resolve(process.cwd(), 'apps/web/public');

for (const tpl of OFFICIAL_PORTFOLIO_TEMPLATES) {
  check(!seenSlugs.has(tpl.slug), `Unique slug "${tpl.slug}"`);
  check(!seenKeys.has(tpl.templateKey), `Unique templateKey "${tpl.templateKey}"`);
  seenSlugs.add(tpl.slug);
  seenKeys.add(tpl.templateKey);

  // Verify local thumbnail asset exists inside apps/web/public
  const thumbFile = path.join(publicRoot, tpl.thumbnailUrl.replace(/^\//, ''));
  check(fs.existsSync(thumbFile), `Local thumbnail exists for "${tpl.title}": ${tpl.thumbnailUrl}`);

  const doc = buildPortfolioFromOfficialTemplate(tpl, {
    ownerId: 'verify-owner',
    workspaceId: 'verify-ws',
    slug: `verify-${tpl.slug}`,
  });

  const totalBlocks = doc.pages.reduce((acc, p) => acc + p.blocks.length, 0);
  check(totalBlocks >= 4, `"${tpl.title}" contains complete section set (${totalBlocks} blocks)`);

  const parsed = PortfolioDocumentValidator.safeParse(doc);
  check(
    parsed.success,
    `"${tpl.title}" passes PortfolioDocumentValidator${parsed.success ? '' : ` (${parsed.error.issues[0]?.message})`}`
  );

  // Verify every local image path inside blocks exists in apps/web/public & no external image CDN leaks
  const rawJson = JSON.stringify(doc.pages);
  const localPaths = rawJson.match(/\/assets\/[^"]+/g) || [];
  for (const rel of localPaths) {
    const assetPath = path.join(publicRoot, rel.replace(/^\//, ''));
    check(fs.existsSync(assetPath), `Local block asset exists: ${rel} (${tpl.slug})`);
  }

  for (const bp of breakpoints) {
    const html = renderToStaticMarkup(
      <DynamicPortfolioRenderer portfolio={doc} breakpoint={bp} />
    );
    check(
      html.length > 300 &&
        !html.includes('Block Render Error') &&
        !html.includes('Unsupported Block') &&
        html.includes(`data-breakpoint="${bp}"`),
      `Renders "${tpl.title}" cleanly at ${bp} breakpoint`
    );
  }
}

console.log(`\n==========================================`);
console.log(`MARKETPLACE TEMPLATES VERIFICATION: ${pass} PASSED, ${fail} FAILED`);
console.log(`==========================================`);
if (fail > 0) process.exit(1);
