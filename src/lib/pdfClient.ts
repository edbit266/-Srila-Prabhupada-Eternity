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
