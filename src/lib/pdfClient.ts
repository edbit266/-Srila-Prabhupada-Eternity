import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Opens a PDF Blob locally via PDF.js (works 100% offline in PWA and Android WebView).
 * Prefers Object URL streaming to keep RAM low on large books (20-100+ MB),
 * with an automatic ArrayBuffer fallback for restricted WebViews.
 */
export async function openPdfFromBlob(blob: Blob): Promise<{
  doc: PDFDocumentProxy;
  cleanup: () => void;
}> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const task = pdfjsLib.getDocument({
      url: objUrl,
      disableAutoFetch: true,
      disableStream: false,
    });
    const doc = await task.promise;
    return {
      doc,
      cleanup: () => {
        void task.destroy().catch(() => {});
        URL.revokeObjectURL(objUrl);
      },
    };
  } catch {
    URL.revokeObjectURL(objUrl);
    const data = new Uint8Array(await blob.arrayBuffer());
    const task = pdfjsLib.getDocument({
      data,
    });
    const doc = await task.promise;
    return {
      doc,
      cleanup: () => {
        void task.destroy().catch(() => {});
      },
    };
  }
}

/**
 * Extracts text from a PDF of ANY size completely offline on-device using PDF.js.
 * No 10 MB limit and no backend/network required.
 */
export async function extractPdfTextLocally(
  blob: Blob,
  onProgress?: (page: number, total: number) => void
): Promise<{ text: string; numPages: number }> {
  const { doc, cleanup } = await openPdfFromBlob(blob);
  try {
    const total = doc.numPages;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= total; pageNum += 1) {
      if (pageNum === 1 || pageNum % 5 === 0 || pageNum === total) {
        onProgress?.(pageNum, total);
      }
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();

      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;

      for (const item of content.items) {
        if (!('str' in item)) continue;
        const str = item.str;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = str;
        } else {
          currentLine += currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ') ? ` ${str}` : str;
        }
        if (y !== null) lastY = y;
        if ('hasEOL' in item && item.hasEOL && currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = '';
          lastY = null;
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());

      const cleaned = lines.join('\n').trim();
      if (cleaned) {
        pageTexts.push(cleaned);
      }
      // Release page resources promptly on large books (800+ pages)
      page.cleanup();
    }

    return {
      text: pageTexts.join('\n\n'),
      numPages: total,
    };
  } finally {
    cleanup();
  }
}

/**
 * Extracts normalized single-page text from an already-opened PDFDocumentProxy
 * for progressive, non-blocking in-book search.
 */
export async function extractPdfPageText(
  doc: PDFDocumentProxy,
  pageNum: number
): Promise<string> {
  const page = await doc.getPage(pageNum);
  try {
    const content = await page.getTextContent();
    const parts: string[] = [];
    for (const item of content.items) {
      if ('str' in item && item.str) {
        parts.push(item.str);
      }
    }
    return parts.join(' ').replace(/\s{2,}/g, ' ').trim();
  } finally {
    page.cleanup();
  }
}

export interface RawPdfOutlineItem {
  title: string;
  page: number; // 1-based
}

/**
 * Reads nested PDF bookmarks/outline into a flat list of (title, 1-based page)
 * entries so chapter search works immediately even on huge PDFs or scans with TOC.
 */
export async function extractPdfOutline(
  doc: PDFDocumentProxy
): Promise<RawPdfOutlineItem[]> {
  const result: RawPdfOutlineItem[] = [];
  try {
    const outline = await doc.getOutline();
    if (!outline || outline.length === 0) return result;

    const visit = async (items: typeof outline) => {
      for (const item of items) {
        if (result.length >= 600) return;
        let pageNum: number | null = null;
        try {
          let dest = item.dest;
          if (typeof dest === 'string') {
            dest = await doc.getDestination(dest);
          }
          if (Array.isArray(dest) && dest[0]) {
            const ref = dest[0];
            if (typeof ref === 'number') {
              pageNum = ref + 1;
            } else if (typeof ref === 'object') {
              const idx = await doc.getPageIndex(ref);
              pageNum = idx + 1;
            }
          }
        } catch {
          // ignore broken bookmark destination
        }
        if (item.title && pageNum !== null && pageNum >= 1 && pageNum <= doc.numPages) {
          result.push({ title: item.title.trim(), page: pageNum });
        }
        if (item.items && item.items.length > 0) {
          await visit(item.items);
        }
      }
    };

    await visit(outline);
  } catch {
    // PDF has no outline or unsupported structure
  }
  return result;
}

