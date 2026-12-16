import crypto from 'node:crypto';
import mammoth from 'mammoth';
import { PNG } from 'pngjs';
import type { ResumeImportExtraction } from '@pagecraft/types';
import { inspectPdfBuffer, loadPdfJsNode } from './pdfValidator.js';
import { callUnifiedAiChat, isAiProviderConfigured } from './ai.js';

export const MAX_RESUME_IMPORT_BYTES = 10 * 1024 * 1024; // 10 MB

export class ResumeImportError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function detectAndValidateFileSignature(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): 'pdf' | 'docx' {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ResumeImportError(400, 'EMPTY_UPLOAD', 'Uploaded file is empty.');
  }
  if (buffer.length > MAX_RESUME_IMPORT_BYTES) {
    throw new ResumeImportError(
      400,
      'FILE_TOO_LARGE',
      `Uploaded file exceeds the 10 MB limit (${Math.round(buffer.length / (1024 * 1024))} MB).`
    );
  }

  const lowerName = fileName.toLowerCase();
  const isPdfHeader = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  const isZipHeader =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04;

  const looksPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
  const looksDocx =
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.docx');

  if (!looksPdf && !looksDocx) {
    throw new ResumeImportError(
      400,
      'UNSUPPORTED_FILE_TYPE',
      'Only PDF (.pdf) and Microsoft Word (.docx) resumes are supported.'
    );
  }

  if (looksPdf) {
    if (!isPdfHeader) {
      throw new ResumeImportError(
        400,
        'INVALID_FILE_SIGNATURE',
        'The uploaded file has a .pdf extension/type but does not contain a valid PDF signature (%PDF-).'
      );
    }
    return 'pdf';
  }

  if (!isZipHeader) {
    throw new ResumeImportError(
      400,
      'INVALID_FILE_SIGNATURE',
      'The uploaded file is not a valid DOCX/OOXML archive.'
    );
  }
  return 'docx';
}

function encodeRawImageToPngBuffer(imgObj: any): Buffer | null {
  if (!imgObj || !imgObj.data || !imgObj.width || !imgObj.height) return null;
  const width = Number(imgObj.width);
  const height = Number(imgObj.height);
  if (width <= 8 || height <= 8 || width > 6000 || height > 6000) return null;

  const data: Uint8Array = imgObj.data;
  const png = new PNG({ width, height });
  const pixelCount = width * height;

  if (data.length === pixelCount * 4) {
    Buffer.from(data).copy(png.data);
  } else if (data.length === pixelCount * 3) {
    for (let i = 0; i < pixelCount; i++) {
      png.data[i * 4] = data[i * 3];
      png.data[i * 4 + 1] = data[i * 3 + 1];
      png.data[i * 4 + 2] = data[i * 3 + 2];
      png.data[i * 4 + 3] = 255;
    }
  } else if (data.length === pixelCount) {
    for (let i = 0; i < pixelCount; i++) {
      const v = data[i];
      png.data[i * 4] = v;
      png.data[i * 4 + 1] = v;
      png.data[i * 4 + 2] = v;
      png.data[i * 4 + 3] = 255;
    }
  } else {
    return null;
  }

  return PNG.sync.write(png);
}

async function runOcrOnScannedPdfPages(
  buffer: Buffer,
  pageNumbers: number[]
): Promise<{ pageTexts: string[]; warnings: string[] }> {
  const warnings: string[] = [];
  const pdfjs = await loadPdfJsNode();
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    verbosity: 0,
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;

  const { createWorker } = await import('tesseract.js');
  let worker: any = null;
  const pageTexts: string[] = [];

  try {
    const pagesToScan = pageNumbers.slice(0, 6);
    if (pageNumbers.length > 6) {
      warnings.push(`Scanned document had ${pageNumbers.length} pages; OCR scanned the first 6 pages.`);
    }

    for (const pNum of pagesToScan) {
      const page = await doc.getPage(pNum);
      const ops = await page.getOperatorList();
      const OPS = pdfjs.OPS || {};
      const extractedImages: Buffer[] = [];

      for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i];
        if (fn === OPS.paintImageXObject || fn === OPS.paintJpegXObject) {
          const objName = ops.argsArray[i]?.[0];
          if (objName && typeof objName === 'string') {
            try {
              const imgObj: any = await new Promise((resolve) => {
                if (page.objs.has(objName)) {
                  resolve(page.objs.get(objName));
                } else {
                  const t = setTimeout(() => resolve(null), 1500);
                  page.objs.get(objName, (resolved: any) => {
                    clearTimeout(t);
                    resolve(resolved);
                  });
                }
              });
              const pngBuf = encodeRawImageToPngBuffer(imgObj);
              if (pngBuf) extractedImages.push(pngBuf);
            } catch {
              // skip unreadable image XObject
            }
          }
        } else if (fn === OPS.paintInlineImageXObject) {
          const inlineImg = ops.argsArray[i]?.[0];
          const pngBuf = encodeRawImageToPngBuffer(inlineImg);
          if (pngBuf) extractedImages.push(pngBuf);
        }
      }

      if (extractedImages.length === 0) {
        warnings.push(`Page ${pNum}: No decodable embedded raster scan image was found.`);
        page.cleanup?.();
        continue;
      }

      if (!worker) {
        worker = await Promise.race([
          createWorker('eng', 1, {
            cachePath: process.env.VERCEL ? '/tmp/.tesseract-cache' : '.tesseract-cache',
            logger: () => {},
          }),
          new Promise((_, rej) =>
            setTimeout(() => rej(new Error('OCR engine initialization timed out.')), 20000)
          ),
        ]);
      }

      for (const imgBuf of extractedImages.slice(0, 3)) {
        const ocrRes: any = await Promise.race([
          worker.recognize(imgBuf),
          new Promise((_, rej) =>
            setTimeout(() => rej(new Error(`OCR timed out on page ${pNum}.`)), 25000)
          ),
        ]);
        const txt = String(ocrRes?.data?.text || '').trim();
        if (txt) pageTexts.push(txt);
      }

      page.cleanup?.();
    }
  } catch (err: any) {
    warnings.push(`OCR fallback warning: ${err?.message || 'Unable to complete OCR.'}`);
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
    await doc.destroy?.();
  }

  return { pageTexts, warnings };
}

export function extractResumeFieldsHeuristic(rawText: string): ResumeImportExtraction['extractedData'] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4,5}/);
  const urls = Array.from(new Set(rawText.match(/https?:\/\/[^\s)>,;]+/gi) || []));

  const socialLinks: Array<{ platform: string; url: string }> = [];
  let website = '';
  for (const url of urls) {
    const cleanUrl = url.replace(/[.,;)]+$/, '');
    if (/github\.com/i.test(cleanUrl)) {
      socialLinks.push({ platform: 'GitHub', url: cleanUrl });
    } else if (/linkedin\.com/i.test(cleanUrl)) {
      socialLinks.push({ platform: 'LinkedIn', url: cleanUrl });
    } else if (!website) {
      website = cleanUrl;
    }
  }

  const firstMeaningful = lines.slice(0, 5).filter((l) => !/@|http|\+?\d{7,}/i.test(l));
  const fullName = firstMeaningful[0] ? firstMeaningful[0].slice(0, 80) : '';
  const headline = firstMeaningful[1] && firstMeaningful[1].length <= 120 ? firstMeaningful[1] : '';

  const sectionBuckets: Record<string, string[]> = {
    summary: [],
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
  };

  let activeSection: keyof typeof sectionBuckets | null = null;
  for (const line of lines.slice(2)) {
    const cleanHeading = line.toLowerCase().replace(/[:|_-]/g, '').trim();
    if (/^(professional )?(summary|profile|objective|about( me)?)$/.test(cleanHeading)) {
      activeSection = 'summary';
      continue;
    }
    if (/^(work )?(experience|employment|career history)$/.test(cleanHeading)) {
      activeSection = 'experience';
      continue;
    }
    if (/^education( & credentials)?$/.test(cleanHeading)) {
      activeSection = 'education';
      continue;
    }
    if (/^(technical )?skills?( & tools)?$/.test(cleanHeading)) {
      activeSection = 'skills';
      continue;
    }
    if (/^(selected )?projects?$/.test(cleanHeading)) {
      activeSection = 'projects';
      continue;
    }
    if (/^certifications?( & licenses)?$/.test(cleanHeading)) {
      activeSection = 'certifications';
      continue;
    }
    if (/^(achievements|honors|awards)$/.test(cleanHeading)) {
      activeSection = 'achievements';
      continue;
    }
    if (/^languages?$/.test(cleanHeading)) {
      activeSection = 'languages';
      continue;
    }
    if (activeSection) {
      sectionBuckets[activeSection].push(line);
    }
  }

  const summary = sectionBuckets.summary.join(' ').slice(0, 1500);

  const skillTokens = sectionBuckets.skills
    .join(',')
    .split(/[,|•·/]/)
    .map((s) => s.replace(/^[-*]\s*/, '').trim())
    .filter((s) => s.length >= 2 && s.length <= 45);
  const skills = Array.from(new Set(skillTokens)).slice(0, 40).map((name) => ({ name }));

  const workExperience: ResumeImportExtraction['extractedData']['workExperience'] = [];
  for (const line of sectionBuckets.experience) {
    if (/^[•*-]\s*/.test(line) && workExperience.length > 0) {
      workExperience[workExperience.length - 1].bullets.push(line.replace(/^[•*-]\s*/, ''));
    } else if (line.includes('—') || line.includes(' - ') || line.includes(' at ') || workExperience.length === 0) {
      const parts = line.split(/—|\s+-\s+|\s+at\s+/);
      if (parts.length >= 2) {
        workExperience.push({
          role: parts[0].trim().slice(0, 120),
          company: parts[1].trim().slice(0, 120),
          startDate: '',
          bullets: [],
        });
      }
    }
  }

  const education: ResumeImportExtraction['extractedData']['education'] = [];
  for (const line of sectionBuckets.education) {
    if (line.length < 4) continue;
    const parts = line.split(/—|\s+-\s+|,\s*/);
    education.push({
      degree: (parts[0] || line).trim().slice(0, 140),
      institution: (parts[1] || '').trim().slice(0, 140),
    });
  }

  const projects: ResumeImportExtraction['extractedData']['projects'] = [];
  for (const line of sectionBuckets.projects) {
    if (line.length < 4) continue;
    const parts = line.split(/:|—|\s+-\s+/);
    projects.push({
      name: parts[0].trim().slice(0, 120),
      description: parts.slice(1).join(': ').trim().slice(0, 600),
      technologies: [],
      highlights: [],
    });
  }

  const certifications = sectionBuckets.certifications.slice(0, 15).map((line) => {
    const parts = line.split(/—|\s+-\s+/);
    return {
      name: parts[0].replace(/^[•*-]\s*/, '').trim(),
      issuer: (parts[1] || '').trim() || 'Verified Issuer',
    };
  });

  const achievements = sectionBuckets.achievements.slice(0, 15).map((line) => ({
    title: line.replace(/^[•*-]\s*/, '').trim(),
  }));

  const languages = sectionBuckets.languages
    .join(',')
    .split(/[,|•]/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 10)
    .map((name) => ({ name: name.replace(/\(.*\)/, '').trim(), proficiency: 'professional' }));

  return {
    personalInfo: {
      fullName,
      email: emailMatch ? emailMatch[0] : '',
      phone: phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 7 ? phoneMatch[0].trim() : '',
      location: '',
      website,
    },
    headline,
    summary,
    workExperience,
    education,
    skills,
    projects,
    certifications,
    achievements,
    languages,
    socialLinks,
  };
}

async function refineExtractionWithAi(
  rawText: string,
  heuristic: ResumeImportExtraction['extractedData']
): Promise<ResumeImportExtraction['extractedData']> {
  if (!isAiProviderConfigured() || rawText.trim().length < 40) {
    return heuristic;
  }

  try {
    const systemPrompt = [
      'You are an accurate document-extraction parser for Pagecraft.',
      'Return ONLY valid JSON matching the requested schema.',
      'CRITICAL ANTI-HALLUCINATION RULE: Extract ONLY facts explicitly present in the provided resume text.',
      'If a field, date, company, degree, skill, email, or project is NOT in the text, return empty string "" or empty array []. NEVER invent or guess values.',
    ].join('\n');

    const userPrompt = `Extract structured resume fields from this text into JSON with keys:
{
  "personalInfo": { "fullName": "", "email": "", "phone": "", "location": "", "website": "" },
  "headline": "",
  "summary": "",
  "workExperience": [{ "role": "", "company": "", "location": "", "startDate": "", "endDate": "", "current": false, "bullets": [] }],
  "education": [{ "degree": "", "institution": "", "fieldOfStudy": "", "startDate": "", "endDate": "", "gpa": "" }],
  "skills": [{ "name": "", "category": "" }],
  "projects": [{ "name": "", "description": "", "technologies": [], "highlights": [] }],
  "certifications": [{ "name": "", "issuer": "", "issueDate": "" }],
  "achievements": [{ "title": "", "issuer": "", "date": "" }],
  "languages": [{ "name": "", "proficiency": "professional" }],
  "socialLinks": [{ "platform": "", "url": "" }]
}

RESUME TEXT:
${rawText.slice(0, 12000)}`;

    const { text } = await callUnifiedAiChat(
      {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        expectJson: true,
        temperature: 0.1,
      },
      { timeoutMs: 14000 }
    );

    const parsed = JSON.parse(text);
    return {
      personalInfo: {
        fullName: String(parsed?.personalInfo?.fullName ?? heuristic.personalInfo.fullName ?? ''),
        email: String(parsed?.personalInfo?.email ?? heuristic.personalInfo.email ?? ''),
        phone: String(parsed?.personalInfo?.phone ?? heuristic.personalInfo.phone ?? ''),
        location: String(parsed?.personalInfo?.location ?? heuristic.personalInfo.location ?? ''),
        website: String(parsed?.personalInfo?.website ?? heuristic.personalInfo.website ?? ''),
      },
      headline: String(parsed?.headline ?? heuristic.headline ?? ''),
      summary: String(parsed?.summary ?? heuristic.summary ?? ''),
      workExperience: Array.isArray(parsed?.workExperience) ? parsed.workExperience : heuristic.workExperience,
      education: Array.isArray(parsed?.education) ? parsed.education : heuristic.education,
      skills: Array.isArray(parsed?.skills) ? parsed.skills : heuristic.skills,
      projects: Array.isArray(parsed?.projects) ? parsed.projects : heuristic.projects,
      certifications: Array.isArray(parsed?.certifications) ? parsed.certifications : heuristic.certifications,
      achievements: Array.isArray(parsed?.achievements) ? parsed.achievements : heuristic.achievements,
      languages: Array.isArray(parsed?.languages) ? parsed.languages : heuristic.languages,
      socialLinks: Array.isArray(parsed?.socialLinks) ? parsed.socialLinks : heuristic.socialLinks,
    };
  } catch {
    return heuristic;
  }
}

export async function parseAndExtractResumeBuffer(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<{
  fileType: 'pdf' | 'docx';
  sha256Hash: string;
  extractionMethod: 'digital_pdf' | 'scanned_ocr' | 'docx';
  pageCount: number;
  warnings: string[];
  extractedText: string;
  confidenceBySection: Record<string, 'high' | 'medium' | 'low' | 'empty'>;
  extractedData: ResumeImportExtraction['extractedData'];
}> {
  const fileType = detectAndValidateFileSignature(params.buffer, params.fileName, params.mimeType);
  const sha256Hash = crypto.createHash('sha256').update(params.buffer).digest('hex');
  const warnings: string[] = [];

  let extractionMethod: 'digital_pdf' | 'scanned_ocr' | 'docx' = 'docx';
  let pageCount = 1;
  let extractedText = '';

  if (fileType === 'docx') {
    try {
      const result = await mammoth.extractRawText({ buffer: params.buffer });
      extractedText = (result.value || '').trim();
      extractionMethod = 'docx';
      if (result.messages?.length) {
        warnings.push(...result.messages.slice(0, 3).map((m) => m.message));
      }
    } catch {
      throw new ResumeImportError(
        400,
        'CORRUPT_DOCX',
        'Could not parse the uploaded DOCX document. Please verify the file is not password-protected or corrupted.'
      );
    }
  } else {
    let inspection;
    try {
      inspection = await inspectPdfBuffer(params.buffer);
    } catch {
      throw new ResumeImportError(
        400,
        'CORRUPT_PDF',
        'Could not open the uploaded PDF document. Ensure it is not encrypted or corrupted.'
      );
    }

    pageCount = Math.max(1, inspection.pageCount);
    const scannedPages: number[] = [];
    inspection.perPageHasText.forEach((hasText, idx) => {
      if (!hasText) scannedPages.push(idx + 1);
    });

    if (scannedPages.length === 0 || (inspection.extractedText.trim().length >= 250 && scannedPages.length < pageCount)) {
      extractionMethod = 'digital_pdf';
      extractedText = inspection.extractedText.trim();
      if (scannedPages.length > 0) {
        const ocrPartial = await runOcrOnScannedPdfPages(params.buffer, scannedPages);
        if (ocrPartial.pageTexts.length > 0) {
          extractedText = `${extractedText}\n\n${ocrPartial.pageTexts.join('\n\n')}`.trim();
          extractionMethod = 'scanned_ocr';
        }
        warnings.push(...ocrPartial.warnings);
      }
    } else {
      extractionMethod = 'scanned_ocr';
      const ocr = await runOcrOnScannedPdfPages(
        params.buffer,
        Array.from({ length: pageCount }, (_, i) => i + 1)
      );
      extractedText = ocr.pageTexts.join('\n\n').trim();
      warnings.push(...ocr.warnings);
    }
  }

  if (extractedText.length < 15) {
    warnings.push('Very little readable text was detected. Please review and fill empty fields manually.');
  }

  const heuristic = extractResumeFieldsHeuristic(extractedText);
  const extractedData = await refineExtractionWithAi(extractedText, heuristic);

  const confidenceBySection: Record<string, 'high' | 'medium' | 'low' | 'empty'> = {
    personalInfo: extractedData.personalInfo.fullName || extractedData.personalInfo.email ? 'high' : 'empty',
    summary: extractedData.summary ? 'medium' : 'empty',
    experience: extractedData.workExperience.length > 0 ? (extractionMethod === 'scanned_ocr' ? 'medium' : 'high') : 'empty',
    education: extractedData.education.length > 0 ? 'medium' : 'empty',
    skills: extractedData.skills.length > 0 ? 'high' : 'empty',
    projects: extractedData.projects.length > 0 ? 'medium' : 'empty',
  };

  return {
    fileType,
    sha256Hash,
    extractionMethod,
    pageCount,
    warnings,
    extractedText,
    confidenceBySection,
    extractedData,
  };
}
