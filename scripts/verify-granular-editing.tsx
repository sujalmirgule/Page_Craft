import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DynamicBlockRenderer,
  createRegisteredBlock,
} from '../packages/components/src/index';
import {
  BlockSchemaValidator,
  BlockCreateValidator,
  BlockUpdateValidator,
} from '../packages/validation/src/index';
import {
  duplicateArrayItem,
  patchElementStyle,
  remapElementStylesOnArrayDuplicate,
  remapElementStylesOnArrayRemove,
  remapElementStylesOnArrayReorder,
  remapSelectedElementPathOnArrayReorder,
  removeArrayItem,
  reorderArrayItems,
} from '../packages/document-engine/src/index';
import { OFFICIAL_BLOCK_TYPES } from '../packages/schema/src/index';

console.log('=== PAGECRAFT GRANULAR BLOCK EDITING SYSTEM VERIFICATION ===\n');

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
  // 1. Schema & Validation
  console.log('Test 1: elementStyles Zod Validation');
  const heroBlock = createRegisteredBlock('hero', 'block-hero-test', 0) as any;
  heroBlock.content.socialLinks = [
    { platform: 'GitHub', url: 'https://github.com/octocat' },
    { platform: 'LinkedIn', url: 'https://linkedin.com/in/octocat' },
  ];
  heroBlock.elementStyles = {
    fullName: { color: '#191A16', fontSize: '3xl', fontWeight: 'bold', textAlign: 'left', marginBottom: 12 },
    bioShort: { hidden: true },
  };
  check(BlockSchemaValidator.safeParse(heroBlock).success, 'BlockSchemaValidator accepts elementStyles on hero block');
  check(
    BlockCreateValidator.safeParse({
      type: 'hero',
      elementStyles: { fullName: { color: '#777B52' } },
    }).success,
    'BlockCreateValidator accepts optional elementStyles'
  );
  check(
    BlockUpdateValidator.safeParse({
      elementStyles: { 'socialLinks.0': { fontWeight: 'semibold' } },
    }).success,
    'BlockUpdateValidator accepts optional elementStyles'
  );
  check(
    !BlockUpdateValidator.safeParse({
      elementStyles: { fullName: { color: 'not-a-hex' } },
    }).success,
    'BlockUpdateValidator rejects invalid hex color in elementStyles'
  );

  // 2. Document Engine Helpers
  console.log('\nTest 2: Immutable Document Engine Child Helpers & Style Remapping');
  const reordered = reorderArrayItems(['GitHub', 'LinkedIn', 'X'], 0, 2);
  check(reordered.join(',') === 'LinkedIn,X,GitHub', 'reorderArrayItems moves element cleanly');

  const duplicated = duplicateArrayItem([{ id: '1', name: 'A' }], 0, (c) => ({ ...c, id: '2' }));
  check(duplicated.length === 2 && duplicated[1].id === '2', 'duplicateArrayItem inserts cloned copy at index+1');

  const removed = removeArrayItem(['A', 'B', 'C'], 1);
  check(removed.join(',') === 'A,C', 'removeArrayItem drops target index cleanly');

  const patched = patchElementStyle(undefined, 'fullName', { color: '#777B52', marginTop: 8 });
  check(patched?.fullName?.color === '#777B52' && patched?.fullName?.marginTop === 8, 'patchElementStyle sets override cleanly');
  const cleared = patchElementStyle(patched, 'fullName', null);
  check(cleared === undefined, 'patchElementStyle removes map when last override cleared');

  const stylesMap = {
    'projectsList.0.title': { color: '#191A16' },
    'projectsList.1.title': { color: '#777B52' },
  };
  const remappedReorder = remapElementStylesOnArrayReorder(stylesMap, 'projectsList', 0, 1);
  check(
    remappedReorder?.['projectsList.1.title']?.color === '#191A16' &&
      remappedReorder?.['projectsList.0.title']?.color === '#777B52',
    'remapElementStylesOnArrayReorder preserves per-item styles across reorder'
  );
  const remappedDup = remapElementStylesOnArrayDuplicate(stylesMap, 'projectsList', 0);
  check(
    remappedDup?.['projectsList.1.title']?.color === '#191A16' &&
      remappedDup?.['projectsList.2.title']?.color === '#777B52',
    'remapElementStylesOnArrayDuplicate clones item styles onto copy and shifts later indices'
  );
  const remappedRem = remapElementStylesOnArrayRemove(stylesMap, 'projectsList', 0);
  check(
    remappedRem?.['projectsList.0.title']?.color === '#777B52' &&
      !remappedRem?.['projectsList.1.title'],
    'remapElementStylesOnArrayRemove deletes removed item styles and shifts later indices'
  );
  check(
    remapSelectedElementPathOnArrayReorder('projectsList.0.title', 'projectsList', 0, 1) ===
      'projectsList.1.title',
    'remapSelectedElementPathOnArrayReorder tracks moved selected child path'
  );

  // 3. Interactive vs Published SSR Rendering across ALL 14 official blocks
  console.log('\nTest 3: Interactive & Non-Interactive Rendering across all 14 official blocks');
  const publishedHtml = renderToStaticMarkup(<DynamicBlockRenderer block={heroBlock} />);
  check(!publishedHtml.includes('data-element-path'), 'Non-interactive SSR omits editor data-element-path');
  check(!publishedHtml.includes(heroBlock.content.bioShort), 'Non-interactive SSR hides elements marked hidden=true');

  const editorHtml = renderToStaticMarkup(
    <DynamicBlockRenderer
      block={heroBlock}
      interactive
      selectedElementPath="fullName"
      showHiddenElements
    />
  );
  check(editorHtml.includes('data-element-path="fullName"'), 'Editor mode attaches data-element-path="fullName"');
  check(editorHtml.includes('data-element-selected="true"'), 'Editor mode marks selected element cleanly');
  check(editorHtml.includes('data-element-path="socialLinks.0"'), 'Editor mode attaches data-element-path="socialLinks.0"');
  check(editorHtml.includes('data-element-path="socialLinks.1"'), 'Editor mode attaches data-element-path="socialLinks.1"');
  check(editorHtml.includes(heroBlock.content.bioShort), 'Editor mode keeps hidden element visible at reduced opacity for editing');

  for (const type of OFFICIAL_BLOCK_TYPES) {
    const sample = createRegisteredBlock(type, `block-${type}`, 0) as any;
    const html = renderToStaticMarkup(
      <DynamicBlockRenderer block={sample} interactive selectedElementPath={null} />
    );
    check(
      html.includes('data-element-path="'),
      `Interactive canvas exposes granular element selectors for official block "${type}"`
    );
  }

  console.log(`\n==========================================`);
  console.log(`GRANULAR EDITING TEST RESULTS: ${pass} PASSED, ${fail} FAILED`);
  console.log(`==========================================`);
  if (fail > 0) process.exit(1);
}

runTests();
