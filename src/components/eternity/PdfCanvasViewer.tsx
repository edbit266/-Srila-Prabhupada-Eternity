import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { ChevronLeft, ChevronRight, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { openPdfFromBlob } from '../../lib/pdfClient';

interface PdfCanvasViewerProps {
  blob: Blob | null;
  fileName?: string;
  initialPage?: number; // 1-based
  onPageChange?: (page: number, totalPages: number) => void;
}

export function PdfCanvasViewer({
  blob,
  fileName,
  initialPage = 1,
  onPageChange,
}: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)));
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [renderingPage, setRenderingPage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Measure available width for automatic crisp fit-to-screen rendering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(240, Math.floor(el.clientWidth - 16));
      setContainerWidth(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load PDF document from local Blob (works completely offline on Android WebView!)
  useEffect(() => {
    let active = true;
    let cleanupFn: (() => void) | null = null;

    if (!blob) {
      setPdfDoc(null);
      setNumPages(0);
      setErrorMsg(null);
      return;
    }

    setLoadingDoc(true);
    setErrorMsg(null);

    void openPdfFromBlob(blob)
      .then(({ doc, cleanup }) => {
        if (!active) {
          cleanup();
          return;
        }
        cleanupFn = cleanup;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        const startPage = Math.max(1, Math.min(initialPage, doc.numPages));
        setPageNum(startPage);
        setPageInput(String(startPage));
        setLoadingDoc(false);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg('Не удалось открыть PDF-файл. Возможно, файл повреждён или не хватает памяти устройства.');
        setLoadingDoc(false);
      });

    return () => {
      active = false;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (cleanupFn) cleanupFn();
    };
  }, [blob]); // eslint-disable-line react-hooks/exhaustive-deps

  // Render active page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || containerWidth <= 0) return;
    let active = true;

    const renderPage = async () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }

      setRenderingPage(true);
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (!active || !canvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = containerWidth / baseViewport.width;
        const displayScale = Math.max(0.4, fitScale * zoom);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const cssViewport = page.getViewport({ scale: displayScale });
        const renderViewport = page.getViewport({ scale: displayScale * dpr });

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.ceil(renderViewport.width);
        canvas.height = Math.ceil(renderViewport.height);
        canvas.style.width = `${Math.ceil(cssViewport.width)}px`;
        canvas.style.height = `${Math.ceil(cssViewport.height)}px`;

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport: renderViewport,
        });
        renderTaskRef.current = task;
        await task.promise;
        page.cleanup();
      } catch (err) {
        // Ignore cancelled render tasks when user flips pages quickly
        const name = err instanceof Error ? err.name : '';
        if (name !== 'RenderingCancelledException' && active) {
          setErrorMsg('Не удалось отобразить эту страницу PDF.');
        }
      } finally {
        if (active) setRenderingPage(false);
      }
    };

    void renderPage();

    return () => {
      active = false;
    };
  }, [pdfDoc, pageNum, containerWidth, zoom]);

  const goToPage = useCallback(
    (next: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(next, numPages));
      setPageNum(clamped);
      setPageInput(String(clamped));
      onPageChangeRef.current?.(clamped, numPages);
    },
    [numPages]
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoom > 1.15) return; // Allow panning when zoomed in
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || zoom > 1.15) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const diff = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diff) > 60) {
      goToPage(diff < 0 ? pageNum + 1 : pageNum - 1);
    }
  };

  if (loadingDoc) {
    return (
      <div
        ref={containerRef}
        className="w-full min-h-[300px] rounded-xl border border-rule bg-paper flex flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <Loader2 className="w-7 h-7 text-saffron animate-spin" />
        <p className="text-sm text-ink font-medium">Открытие PDF-книги…</p>
        {fileName && <p className="text-xs text-graphite break-all max-w-sm">{fileName}</p>}
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div
        ref={containerRef}
        className="w-full rounded-xl border border-rule bg-paper p-6 text-center space-y-2"
      >
        <p className="text-sm text-maroon font-medium">{errorMsg}</p>
        <p className="text-xs text-graphite">Вы также можете скачать файл и открыть его во внешнем PDF-приложении.</p>
      </div>
    );
  }

  if (!pdfDoc) return <div ref={containerRef} />;

  return (
    <div ref={containerRef} className="w-full space-y-3">
      {/* Compact Page & Zoom Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-paper border border-rule rounded-lg px-2.5 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageNum <= 1}
            onClick={() => goToPage(pageNum - 1)}
            aria-label="Предыдущая страница PDF"
            className="w-8 h-8 rounded-md bg-sand text-ink inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseInt(pageInput, 10);
              if (!Number.isNaN(parsed)) goToPage(parsed);
            }}
            className="flex items-center gap-1.5 text-xs font-mono-tabular text-graphite"
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Номер страницы PDF"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={() => {
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) goToPage(parsed);
                else setPageInput(String(pageNum));
              }}
              className="w-12 h-8 text-center text-xs bg-sheet border border-rule rounded-md text-ink"
            />
            <span>/ {numPages}</span>
          </form>

          <button
            type="button"
            disabled={pageNum >= numPages}
            onClick={() => goToPage(pageNum + 1)}
            aria-label="Следующая страница PDF"
            className="w-8 h-8 rounded-md bg-sand text-ink inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Уменьшить масштаб"
            onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.2) * 100) / 100))}
            className="w-8 h-8 rounded-md bg-sand text-ink inline-flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2 h-8 rounded-md bg-sand text-ink text-[11px] font-mono-tabular cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Увеличить масштаб"
            onClick={() => setZoom((z) => Math.min(2.4, Math.round((z + 0.2) * 100) / 100))}
            className="w-8 h-8 rounded-md bg-sand text-ink inline-flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Rendered PDF Page Canvas (supports touch swipe!) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full overflow-x-auto rounded-lg border border-rule bg-[#ECE6DA] dark:bg-[#231E18] p-2 flex justify-center min-h-[340px]"
      >
        <canvas ref={canvasRef} className="block rounded shadow-sm bg-white max-w-none" />
        {renderingPage && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-sheet/90 border border-rule text-[11px] text-graphite flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin text-saffron" />
            Стр. {pageNum}…
          </div>
        )}
      </div>

      {/* Bottom Slider & Flip Buttons */}
      {numPages > 1 && (
        <div className="space-y-2 pt-1">
          <input
            type="range"
            min={1}
            max={numPages}
            value={pageNum}
            onChange={(e) => goToPage(Number(e.target.value))}
            aria-label="Перейти на страницу PDF"
            className="w-full accent-saffron cursor-pointer"
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={pageNum <= 1}
              onClick={() => goToPage(pageNum - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-sand text-ink rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Назад
            </button>
            <span className="text-[11px] text-graphite font-mono-tabular">
              Стр. {pageNum} из {numPages}
            </span>
            <button
              type="button"
              disabled={pageNum >= numPages}
              onClick={() => goToPage(pageNum + 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg disabled:opacity-40 cursor-pointer"
            >
              Вперёд
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
