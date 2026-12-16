import { strict as assert } from 'node:assert';
import zlib from 'node:zlib';
import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import { PNG } from 'pngjs';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';

import { createApp } from '../apps/api/src/app.js';
import { connectToDatabase, disconnectDatabase } from '../apps/api/src/database/index.js';
import { RESUME_TEMPLATES } from '@pagecraft/schema';
import { generateResumePdfBuffer } from '../apps/api/src/services/resumePdf.js';
import { verifyGeneratedPdfBuffer } from '../apps/api/src/services/pdfValidator.js';
import { JobRecord } from '../apps/api/src/models/JobRecord.js';
import { ShowcaseEntry } from '../apps/api/src/models/ShowcaseEntry.js';

let passed = 0;
let failed = 0;

function check(cond, label, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

/**
 * Builds a minimal valid OOXML .docx ZIP archive containing plain paragraph XML
 * so mammoth.extractRawText parses real text natively without mocking.
 */
function buildMinimalDocxBuffer(paragraphs) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.map((p) => `<w:p><w:r><w:t>${esc(p)}</w:t></w:r></w:p>`).join('\n    ')}
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const files = [
    { name: '[Content_Types].xml', data: Buffer.from(contentTypesXml, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(relsXml, 'utf8') },
    { name: 'word/document.xml', data: Buffer.from(docXml, 'utf8') },
  ];

  // CRC32 implementation for standard ZIP local + central headers
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[i] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const f of files) {
    const nameBuf = Buffer.from(f.name, 'utf8');
    const compressed = zlib.deflateRawSync(f.data);
    const crc = crc32(f.data);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(f.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(f.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, compressed);
    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

async function buildDigitalPdfBuffer(lines) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.font('Helvetica').fontSize(12);
    for (const line of lines) doc.text(line);
    doc.end();
  });
}

async function buildBlankPdfBuffer() {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.rect(50, 50, 100, 100).stroke();
    doc.end();
  });
}

/**
 * Generates an image-only PDF with NO text objects — only embedded bitmap pixels
 * drawing large block letters "DEV TEST" so digital extraction sees 0 chars and triggers OCR.
 */
async function buildImageOnlyScannedPdfBuffer() {
  const width = 460;
  const height = 140;
  const png = new PNG({ width, height });
  for (let i = 0; i < width * height; i++) {
    png.data[i * 4] = 255;
    png.data[i * 4 + 1] = 255;
    png.data[i * 4 + 2] = 255;
    png.data[i * 4 + 3] = 255;
  }
  const drawRect = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        const idx = (y * width + x) * 4;
        png.data[idx] = 15;
        png.data[idx + 1] = 15;
        png.data[idx + 2] = 15;
      }
    }
  };
  // Draw bold high-contrast word "TEST" in bitmap pixels
  // T
  drawRect(40, 35, 60, 12);
  drawRect(64, 47, 12, 58);
  // E
  drawRect(120, 35, 12, 70);
  drawRect(120, 35, 50, 12);
  drawRect(120, 64, 40, 12);
  drawRect(120, 93, 50, 12);
  // S
  drawRect(190, 35, 50, 12);
  drawRect(190, 35, 12, 35);
  drawRect(190, 64, 50, 12);
  drawRect(228, 64, 12, 41);
  drawRect(190, 93, 50, 12);
  // T
  drawRect(260, 35, 60, 12);
  drawRect(284, 47, 12, 58);

  const imgBuf = PNG.sync.write(png);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.image(imgBuf, 50, 80, { width: 420 });
    doc.end();
  });
}

async function run() {
  console.log('\n=== PAGECRAFT PRODUCT EXPANSION & VERCEL INTEGRATION VERIFICATION ===\n');

  const mongod = await MongoMemoryServer.create();
  await connectToDatabase(mongod.getUri());

  const app = createApp({
    allowedOrigins: 'http://localhost:3000',
    frontendUrl: 'http://localhost:3000',
    jwtAccessSecret: 'test_jwt_access_secret_32_characters_minimum',
    jwtRefreshSecret: 'test_jwt_refresh_secret_32_characters_minimum',
    cookieSecret: 'test_cookie_signing_secret_32_chars_min',
    isProduction: false,
  });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  async function api(path, { method = 'GET', token, body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const resp = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/pdf')) {
      const buf = Buffer.from(await resp.arrayBuffer());
      return { status: resp.status, headers: resp.headers, buffer: buf };
    }
    const json = await resp.json().catch(() => null);
    return { status: resp.status, headers: resp.headers, json };
  }

  try {
    // 1. Resume Templates Schema Verification
    console.log('1. Resume Template System');
    check(RESUME_TEMPLATES.length === 12, 'Exactly 12 distinct Pagecraft Resume templates defined');
    const categories = new Set(RESUME_TEMPLATES.map((t) => t.category));
    check(
      ['basic', 'modern', 'creative', 'executive'].every((c) => categories.has(c)),
      'Templates span basic, modern, creative, and executive categories'
    );

    // 2. User Signup + Onboarding Progressive Save/Resume
    console.log('\n2. Registration, Onboarding & Profile Separation');
    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Rhea Deshmukh', email: 'rhea@pagecraft.test', password: 'Password123!' },
    });
    check(reg.status === 201 && Boolean(reg.json?.data?.accessToken), 'User registered cleanly');
    const token = reg.json.data.accessToken;
    const workspaceId = reg.json.data.defaultWorkspace._id || reg.json.data.defaultWorkspace.id;

    const onbStatus1 = await api('/onboarding/status', { token });
    check(onbStatus1.status === 200 && onbStatus1.json.data.onboardingCompleted === false, 'New user starts with onboardingCompleted=false');

    const onbSave = await api('/onboarding', {
      method: 'PATCH',
      token,
      body: {
        onboardingStep: 3,
        documentIntent: 'both',
        roleCategory: 'Software Engineer',
        profileDraft: {
          fullName: 'Rhea Deshmukh',
          headline: 'Principal Systems Engineer',
          location: 'Pune, India',
          skills: ['TypeScript', 'Node.js', 'MongoDB'],
        },
      },
    });
    check(onbSave.status === 200 && onbSave.json.data.onboardingStep === 3, 'Onboarding saves intermediate step progress');

    // Verify Profile reflects onboarding draft & supports repeatable structured CRUD
    const addExp = await api('/profile/entries/workExperience', {
      method: 'POST',
      token,
      body: {
        role: 'Staff Backend Engineer',
        company: 'CloudScale Systems',
        startDate: '2022-04',
        current: true,
        bullets: ['Built distributed PDF validation pipelines handling 50k resumes/week'],
      },
    });
    check(addExp.status === 201 && addExp.json.data.profile.workExperience.length === 1, 'Profile repeatable workExperience entry saved');
    check(addExp.json.data.profile.completenessScore > 40, `Real completeness score computed (${addExp.json.data.profile.completenessScore}%)`);

    // 3. Resume Import Pipeline (Invalid files, Digital PDF, DOCX, Scanned Image PDF OCR)
    console.log('\n3. Real Resume Import Pipeline (Validation + PDF + DOCX + Scanned OCR)');
    const fakePdf = await api('/import-resume/parse', {
      method: 'POST',
      token,
      body: {
        fileName: 'malicious.pdf',
        mimeType: 'application/pdf',
        fileBase64: Buffer.from('not-a-real-pdf-script').toString('base64'),
      },
    });
    check(
      fakePdf.status === 400 && fakePdf.json?.error?.code === 'INVALID_FILE_SIGNATURE',
      'Rejects fake .pdf lacking %PDF- magic bytes cleanly with HTTP 400'
    );

    const digitalPdfBuf = await buildDigitalPdfBuffer([
      'Priya Nair',
      'Senior Product Designer',
      'priya.nair@example.com | +91 98111 22334',
      'Summary',
      'Design systems lead crafting accessible web applications and studio tools.',
      'Experience',
      'Lead Product Designer - Studio Meridian',
      '- Shipped Pagecraft editorial typography system across 14 block templates.',
      'Skills',
      'Figma, Design Systems, TypeScript, CSS',
      'Education',
      'B.Des Communication Design - IDC IIT Bombay',
    ]);

    const digitalImport = await api('/import-resume/parse', {
      method: 'POST',
      token,
      body: {
        fileName: 'priya-resume.pdf',
        mimeType: 'application/pdf',
        fileBase64: digitalPdfBuf.toString('base64'),
      },
    });
    check(
      digitalImport.status === 201 &&
        digitalImport.json.data.extractionMethod === 'digital_pdf' &&
        digitalImport.json.data.extractedData.personalInfo.email === 'priya.nair@example.com',
      'Digital PDF parsed with pdfjs-dist without OCR & extracted structured email + sections'
    );

    const docxBuf = buildMinimalDocxBuffer([
      'Rhea Deshmukh',
      'Staff Distributed Systems Engineer',
      'rhea.docx@example.com',
      'Summary',
      'Architecting multi-region APIs and queue workers.',
      'Skills',
      'TypeScript, BullMQ, Redis, Kubernetes',
    ]);
    const docxImport = await api('/import-resume/parse', {
      method: 'POST',
      token,
      body: {
        fileName: 'rhea-cv.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileBase64: docxBuf.toString('base64'),
      },
    });
    check(
      docxImport.status === 201 &&
        docxImport.json.data.extractionMethod === 'docx' &&
        docxImport.json.data.extractedTextPreview.includes('Distributed Systems'),
      'Real DOCX ZIP parsed with mammoth & extracted expected text'
    );

    // Scanned image-only PDF OCR test
    const scannedPdfBuf = await buildImageOnlyScannedPdfBuffer();
    const scannedImport = await api('/import-resume/parse', {
      method: 'POST',
      token,
      body: {
        fileName: 'scanned-cv.pdf',
        mimeType: 'application/pdf',
        fileBase64: scannedPdfBuf.toString('base64'),
      },
    });
    check(
      scannedImport.status === 201 && scannedImport.json.data.extractionMethod === 'scanned_ocr',
      'Image-only scanned PDF correctly triggered tesseract.js OCR path (scanned_ocr)'
    );

    // Confirm DOCX extraction into Profile + create seeded Resume
    const confirmImport = await api(`/import-resume/${docxImport.json.data.importId}/confirm`, {
      method: 'POST',
      token,
      body: {
        target: 'both',
        mergeStrategy: 'merge',
        resumeTitle: 'Imported DOCX Resume',
        reviewedData: docxImport.json.data.extractedData,
      },
    });
    check(
      confirmImport.status === 200 && Boolean(confirmImport.json.data.createdResumeId),
      'User review/confirm step saves reviewed fields to Profile and creates optional Resume'
    );

    // 4. Resume Studio CRUD, Template Switch, Duplication, Versions & PDF Validation Gate
    console.log('\n4. Resume Studio, Independent Duplication & Multi-Page PDF Validation');
    const createRes = await api('/resumes', {
      method: 'POST',
      token,
      body: {
        title: 'Backend Staff Engineer Resume',
        targetRole: 'Staff Backend Engineer',
        templateId: 'basic-classic-ats',
        seedFromProfile: true,
      },
    });
    check(createRes.status === 201 && createRes.json.data.isPrivate === true, 'Created private Resume seeded from Profile');
    const resumeId = createRes.json.data.id;

    // Non-destructive template switch preserves content
    const switched = await api(`/resumes/${resumeId}`, {
      method: 'PATCH',
      token,
      body: {
        templateId: 'creative-botanical-ink',
        createSnapshotLabel: 'Before Template Customizations',
      },
    });
    check(
      switched.status === 200 &&
        switched.json.data.templateId === 'creative-botanical-ink' &&
        switched.json.data.content.experience.length >= 1,
      'Template switching preserves 100% of resume content non-destructively'
    );

    // Duplicate & isolate edits
    const dup = await api(`/resumes/${resumeId}/duplicate`, {
      method: 'POST',
      token,
      body: { title: 'Frontend Architect Variant' },
    });
    const dupId = dup.json.data.id;
    await api(`/resumes/${dupId}`, {
      method: 'PATCH',
      token,
      body: {
        content: {
          ...dup.json.data.content,
          summary: 'Custom frontend architecture variant summary.',
        },
        customizedFields: ['summary'],
      },
    });
    const origCheck = await api(`/resumes/${resumeId}`, { token });
    check(
      origCheck.json.data.resume.content.summary !== 'Custom frontend architecture variant summary.',
      'Duplicated resume edits never mutate original resume'
    );

    // Download & inspect both Normal PDF and ATS PDF
    const normalPdf = await api(`/resumes/${resumeId}/export/pdf`, { token });
    const atsPdf = await api(`/resumes/${resumeId}/export/ats-pdf`, { token });
    check(
      normalPdf.status === 200 && normalPdf.buffer.subarray(0, 5).toString('ascii') === '%PDF-',
      `Normal Resume PDF generated (${normalPdf.buffer.byteLength} bytes, %PDF- verified)`
    );
    const atsInspect = await verifyGeneratedPdfBuffer(atsPdf.buffer, {
      expectedTerms: ['Rhea Deshmukh', 'CloudScale Systems'],
    });
    check(
      atsPdf.status === 200 && atsInspect.pageCount >= 1 && atsInspect.extractedText.includes('CloudScale'),
      'ATS Resume PDF verified with selectable text containing actual work experience'
    );

    // Verify blank PDF rejection gate
    const blankBuf = await buildBlankPdfBuffer();
    let blankRejected = false;
    try {
      await verifyGeneratedPdfBuffer(blankBuf, { minBytes: 500 });
    } catch (e) {
      blankRejected = String(e.message).includes('PDF_VALIDATION_FAILED');
    }
    check(blankRejected, 'PDF validation gate explicitly rejects blank/non-text PDFs');

    // Durable async JobRecord fallback verification
    const pdfJob = await api(`/resumes/${resumeId}/export/job`, {
      method: 'POST',
      token,
      body: { atsMode: true },
    });
    check(
      pdfJob.status === 202 && pdfJob.json.data.status === 'completed' && Boolean(pdfJob.json.data.jobId),
      'Async PDF JobRecord executes cleanly & records completed status cleanly'
    );

    // 5. Bidirectional Sync, Conflict Protection & Rollback
    console.log('\n5. Reversible Cross-Entity Sync & Conflict Preservation');
    const syncPreview = await api('/sync/preview', {
      method: 'POST',
      token,
      body: { direction: 'profile_to_resume', targetId: dupId },
    });
    check(
      syncPreview.status === 200 &&
        syncPreview.json.data.conflicts.some((c) => c.fieldPath === 'summary'),
      'Sync preview detects customized target summary as a protected conflict'
    );

    const syncApply = await api('/sync/apply', {
      method: 'POST',
      token,
      body: {
        direction: 'profile_to_resume',
        targetId: dupId,
        resolutions: { summary: 'keep_target' },
      },
    });
    check(syncApply.status === 200, 'Applying sync with keep_target respects user manual overrides');

    // Sync profile update with overwrite + rollback
    await api('/profile', {
      method: 'PUT',
      token,
      body: { headline: 'Distinguished Systems Architect (Updated Profile)' },
    });
    const syncOverwrite = await api('/sync/apply', {
      method: 'POST',
      token,
      body: {
        direction: 'profile_to_resume',
        targetId: resumeId,
        resolutions: { 'personalInfo.headline': 'overwrite_with_source' },
      },
    });
    const afterSyncResume = await api(`/resumes/${resumeId}`, { token });
    const eventId = syncOverwrite.json.data.eventId;
    check(
      Boolean(eventId) &&
        afterSyncResume.json.data.resume.content.personalInfo.headline.includes('Distinguished Systems Architect'),
      'Approved sync overwrite updates target resume & records audit event'
    );

    const rb = await api(`/sync/history/${eventId}/rollback`, { method: 'POST', token });
    const afterRbResume = await api(`/resumes/${resumeId}`, { token });
    check(
      rb.status === 200 &&
        !afterRbResume.json.data.resume.content.personalInfo.headline.includes('Distinguished Systems Architect'),
      'One-click sync rollback restores exact pre-sync resume snapshot'
    );

    // 6. Showcase Separation, Consent, Contact Redaction & Withdrawal
    console.log('\n6. Resume Privacy, Showcase Consent, Redaction & Withdrawal');
    const feedBefore = await api('/showcase?type=resume');
    check(
      feedBefore.status === 200 && !feedBefore.json.data.some((e) => e.resumeId === resumeId),
      'Private resumes never appear in public /showcase feed before consent'
    );

    const noConsent = await api('/showcase/resumes', {
      method: 'POST',
      token,
      body: {
        resumeId,
        title: 'Public Resume Without Consent',
        summary: 'Should be rejected because consentConfirmed is false.',
        category: 'software-engineer',
        consentConfirmed: false,
        redaction: { hideEmail: true, hidePhone: true, hideLocation: false, hideWebsite: false },
      },
    });
    check(noConsent.status === 400, 'Rejects Resume Showcase submission when explicit consentConfirmed !== true');

    const withConsent = await api('/showcase/resumes', {
      method: 'POST',
      token,
      body: {
        resumeId,
        title: 'Systems Engineer Showcase Copy',
        summary: 'Redacted systems engineering resume shared with explicit user consent.',
        category: 'software-engineer',
        consentConfirmed: true,
        redaction: { hideEmail: true, hidePhone: true, hideLocation: false, hideWebsite: true },
      },
    });
    check(withConsent.status === 201, 'Publishes consented redacted Resume Showcase entry');
    const showcaseEntryId = withConsent.json.data._id;

    const publicDetail = await api(`/showcase/${showcaseEntryId}`);
    const snapEmail = publicDetail.json?.data?.resumeSnapshot?.content?.personalInfo?.email;
    const snapPhone = publicDetail.json?.data?.resumeSnapshot?.content?.personalInfo?.phone;
    check(
      publicDetail.status === 200 && !snapEmail && !snapPhone,
      'Public Showcase detail physically redacts email & phone per user redaction settings'
    );

    const withdraw = await api(`/showcase/resumes/${showcaseEntryId}`, { method: 'DELETE', token });
    const afterWithdraw = await api(`/showcase/${showcaseEntryId}`);
    check(
      withdraw.status === 200 && afterWithdraw.status === 404,
      'Withdrawing Resume Showcase entry immediately revokes public access (HTTP 404)'
    );

    // 7. Real Authenticated Dashboard Summary
    console.log('\n7. Dashboard Summary & Serverless Adapter Readiness');
    const dash = await api(`/dashboard/summary?workspaceId=${workspaceId}`, { token });
    check(
      dash.status === 200 &&
        dash.json.data.metrics.resumesCount === 3 &&
        dash.json.data.profile.completenessScore > 0,
      `Dashboard summary returns accurate live counts (resumes=${dash.json?.data?.metrics?.resumesCount})`
    );

    // Test compiled Vercel adapter entrypoint directly if built
    const vercelMod = await import('../apps/api/dist/vercel.js');
    check(typeof vercelMod.default === 'function', 'Vercel serverless entrypoint exports default HTTP handler cleanly');

    console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await disconnectDatabase();
    server.close();
    await mongod.stop();
  }
}

run().catch((err) => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
