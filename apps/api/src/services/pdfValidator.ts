import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

let cachedPdfjsPromise: Promise<any> | null = null;

export async function loadPdfJsNode(): Promise<any> {
  if (!cachedPdfjsPromise) {
    cachedPdfjsPromise = (async () => {
      const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
      try {
        const workerPath = require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
        if (pdfjs.GlobalWorkerOptions) {
          pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
        }
      } catch {
        // Fallback when bundled without standalone worker file
      }
      return pdfjs;
    })();
  }
  return cachedPdfjsPromise;
}

export interface PdfInspectionResult {
  validHeader: boolean;
  byteLength: number;
  pageCount: number;
  extractedText: string;
  pageTexts: string[];
  perPageHasText: boolean[];
}

export async function inspectPdfBuffer(buffer: Buffer): Promise<PdfInspectionResult> {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
    return {
      validHeader: false,
      byteLength: buffer?.length ?? 0,
      pageCount: 0,
      extractedText: '',
      pageTexts: [],
      perPageHasText: [],
    };
  }

  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    return {
      validHeader: false,
      byteLength: buffer.length,
      pageCount: 0,
      extractedText: '',
      pageTexts: [],
      perPageHasText: [],
    };
  }

  const pdfjs = await loadPdfJsNode();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    verbosity: 0,
    isEvalSupported: false,
    useSystemFonts: true,
  });
  const doc = await loadingTask.promise;

  try {
    const pageTexts: string[] = [];
    const perPageHasText: boolean[] = [];

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const lines = new Map<number, Array<{ x: number; text: string }>>();

      for (const item of textContent.items as any[]) {
        const str = typeof item?.str === 'string' ? item.str : '';
        if (!str.trim()) continue;
        const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
        const x = Math.round(Number(transform[4] || 0));
        const y = Math.round(Number(transform[5] || 0) / 3) * 3;
        if (!lines.has(y)) lines.set(y, []);
        lines.get(y)!.push({ x, text: str });
      }

      const sortedY = [...lines.keys()].sort((a, b) => b - a);
      const pageLines = sortedY.map((y) =>
        lines
          .get(y)!
          .sort((a, b) => a.x - b.x)
          .map((t) => t.text)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
      const pageText = pageLines.filter(Boolean).join('\n');
      pageTexts.push(pageText);
      perPageHasText.push(pageText.replace(/\s+/g, '').length >= 25);
      page.cleanup?.();
    }

    return {
      validHeader: true,
      byteLength: buffer.length,
      pageCount: doc.numPages,
      extractedText: pageTexts.join('\n\n'),
      pageTexts,
      perPageHasText,
    };
  } finally {
    await doc.destroy?.();
  }
}

export async function verifyGeneratedPdfBuffer(
  buffer: Buffer,
  options: { minBytes?: number; expectedTerms?: string[] } = {}
): Promise<PdfInspectionResult> {
  const minBytes = options.minBytes ?? 900;
  const inspection = await inspectPdfBuffer(buffer);

  if (!inspection.validHeader) {
    throw new Error('PDF_VALIDATION_FAILED: Generated file does not start with %PDF- signature.');
  }
  if (inspection.byteLength < minBytes) {
    throw new Error(`PDF_VALIDATION_FAILED: Generated PDF is unexpectedly small (${inspection.byteLength} bytes).`);
  }
  if (inspection.pageCount < 1) {
    throw new Error('PDF_VALIDATION_FAILED: Generated PDF contains 0 pages.');
  }

  const normalizedExtracted = inspection.extractedText.toLowerCase().replace(/\s+/g, ' ').trim();
  if (normalizedExtracted.length < 15) {
    throw new Error('PDF_VALIDATION_FAILED: Generated PDF appears blank or lacks selectable text.');
  }

  const terms = (options.expectedTerms || [])
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 2);
  if (terms.length > 0) {
    const anyMatch = terms.some((term) => normalizedExtracted.includes(term));
    if (!anyMatch) {
      throw new Error(
        `PDF_VALIDATION_FAILED: Generated PDF text is missing expected document content (${terms.slice(0, 3).join(', ')}).`
      );
    }
  }

  return inspection;
}
