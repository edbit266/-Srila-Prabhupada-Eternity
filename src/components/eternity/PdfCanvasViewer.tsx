import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { ChevronLeft, ChevronRight, Loader2, Maximize2, Minimize2, Search, X, ZoomIn, ZoomOut } from 'lucide-react';
import { openPdfFromBlob } from '../../lib/pdfClient';

interface PdfCanvasViewerProps {
  blob: Blob | null;
  title?: string;
  fileName?: string;
  initialPage?: number; // 1-based
  targetPage?: { page: number; nonce: number } | null;
  fullscreen?: boolean;
  onFullscreenChange?: (open: boolean) => void;
  onPageChange?: (page: number, totalPages: number) => void;
  onDocumentReady?: (doc: PDFDocumentProxy | null) => void;
  onOpenSearch?: () => void;
}

export function PdfCanvasViewer({
  blob,
  title,
  fileName,
  initialPage = 1,
  targetPage,
  fullscreen,
  onFullscreenChange,
  onPageChange,
  onDocumentReady,
  onOpenSearch,
}: PdfCanvasViewerProps) {
  const inlineContainerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const pinchPendingZoomRef = useRef<number | null>(null);
  const pinchCooldownRef = useRef<number>(0);
  const zoomRef = useRef<number>(1);
  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;
  const onDocumentReadyRef = useRef(onDocumentReady);
  onDocumentReadyRef.current = onDocumentReady;

  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const isFullscreen = fullscreen !== undefined ? fullscreen : internalFullscreen;

  const setFullscreen = useCallback(
    (next: boolean) => {
      if (fullscreen === undefined) setInternalFullscreen(next);
      onFullscreenChange?.(next);
      // Optionally request browser fullscreen on desktop/Android Chrome; safely ignore rejections in WebView
      try {
        if (next && !document.fullscreenElement && document.documentElement.requestFullscreen) {
          void document.documentElement.requestFullscreen().catch(() => {});
        } else if (!next && document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => {});
        }
      } catch {
        // ignore
      }
    },
    [fullscreen, onFullscreenChange]
  );

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)));
  const [flipDir, setFlipDir] = useState<'none' | 'next' | 'prev'>('none');
  const [flipKey, setFlipKey] = useState(0);
  const [zoom, setZoom] = useState(1);
  zoomRef.current = zoom;
  const [pinchBadge, setPinchBadge] = useState<number | null>(null);
  const pinchBadgeTimerRef = useRef<number | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [renderingPage, setRenderingPage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showPinchBadge = useCallback((val: number) => {
    setPinchBadge(Math.round(val * 100));
    if (pinchBadgeTimerRef.current) window.clearTimeout(pinchBadgeTimerRef.current);
    pinchBadgeTimerRef.current = window.setTimeout(() => setPinchBadge(null), 900);
  }, []);

  useEffect(() => {
    return () => {
      if (pinchBadgeTimerRef.current) window.clearTimeout(pinchBadgeTimerRef.current);
    };
  }, []);

  // Show controls whenever entering fullscreen
  useEffect(() => {
    if (isFullscreen) {
      setControlsVisible(true);
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
    return undefined;
  }, [isFullscreen]);

  // Measure available stage size (works smoothly both inline & fullscreen!)
  useEffect(() => {
    const measure = () => {
      if (isFullscreen) {
        setStageSize({
          width: Math.max(240, window.innerWidth - 16),
          height: Math.max(240, window.innerHeight - 24),
        });
      } else {
        const el = inlineContainerRef.current || stageRef.current;
        if (!el) return;
        setStageSize({
          width: Math.max(240, Math.floor(el.clientWidth - 16)),
          height: 0,
        });
      }
    };
    measure();
    window.addEventListener('resize', measure);
    const el = inlineContainerRef.current;
    const ro = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && el) ro.observe(el);
    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [isFullscreen]);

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
        onDocumentReadyRef.current?.(doc);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg('Не удалось открыть PDF-файл. Возможно, файл повреждён или не хватает памяти устройства.');
        setLoadingDoc(false);
        onDocumentReadyRef.current?.(null);
      });

    return () => {
      active = false;
      onDocumentReadyRef.current?.(null);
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
    if (!pdfDoc || !canvasRef.current || stageSize.width <= 0) return;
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
        const fitWidthScale = stageSize.width / baseViewport.width;
        const fitScale =
          isFullscreen && stageSize.height > 0
            ? Math.min(fitWidthScale, stageSize.height / baseViewport.height)
            : fitWidthScale;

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
  }, [pdfDoc, pageNum, stageSize.width, stageSize.height, zoom, isFullscreen]);

  const goToPage = useCallback(
    (next: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(next, numPages));
      if (clamped !== pageNum) {
        setFlipDir(clamped > pageNum ? 'next' : 'prev');
        setFlipKey((k) => k + 1);
      }
      setPageNum(clamped);
      setPageInput(String(clamped));
      onPageChangeRef.current?.(clamped, numPages);
    },
    [numPages, pageNum]
  );

  // External page jump (used by in-book search)
  useEffect(() => {
    if (!targetPage || numPages <= 0) return;
    goToPage(targetPage.page);
  }, [targetPage?.page, targetPage?.nonce, numPages]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard navigation & Escape exit inside fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setFullscreen(false);
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goToPage(pageNum + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(pageNum - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, pageNum, goToPage, setFullscreen]);

  // Smooth two-finger pinch-to-zoom (works both inline and fullscreen on Android/iOS!)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !pdfDoc) return;

    const getDistance = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStartDistRef.current = getDistance(e.touches[0], e.touches[1]);
        pinchStartZoomRef.current = zoomRef.current;
        pinchPendingZoomRef.current = zoomRef.current;
        touchStartXRef.current = null;
        touchStartYRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current && pinchStartDistRef.current > 10) {
        e.preventDefault();
        const dist = getDistance(e.touches[0], e.touches[1]);
        const ratio = dist / pinchStartDistRef.current;
        const clamped = Math.max(0.75, Math.min(4, pinchStartZoomRef.current * ratio));
        pinchPendingZoomRef.current = clamped;

        // Instant GPU CSS scale while fingers move; PDF.js re-renders sharp when released
        const wrap = canvasWrapRef.current;
        if (wrap) {
          const visualRatio = clamped / Math.max(0.1, pinchStartZoomRef.current);
          wrap.style.transform = `scale(${visualRatio})`;
          wrap.style.transformOrigin = 'center center';
          wrap.style.willChange = 'transform';
        }
        showPinchBadge(clamped);
      }
    };

    const finishPinch = (e: TouchEvent) => {
      if (pinchStartDistRef.current !== null && e.touches.length < 2) {
        const finalZoom = pinchPendingZoomRef.current;
        pinchStartDistRef.current = null;
        pinchPendingZoomRef.current = null;
        pinchCooldownRef.current = Date.now() + 280;

        const wrap = canvasWrapRef.current;
        if (wrap) {
          wrap.style.transform = '';
          wrap.style.willChange = '';
        }

        if (finalZoom !== null) {
          const rounded = Math.round(finalZoom * 100) / 100;
          setZoom(rounded);
          showPinchBadge(rounded);
        }
      }
    };

    stage.addEventListener('touchstart', onTouchStart, { passive: true });
    stage.addEventListener('touchmove', onTouchMove, { passive: false });
    stage.addEventListener('touchend', finishPinch, { passive: true });
    stage.addEventListener('touchcancel', finishPinch, { passive: true });

    return () => {
      stage.removeEventListener('touchstart', onTouchStart);
      stage.removeEventListener('touchmove', onTouchMove);
      stage.removeEventListener('touchend', finishPinch);
      stage.removeEventListener('touchcancel', finishPinch);
    };
  }, [pdfDoc, isFullscreen, showPinchBadge]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || pinchStartDistRef.current !== null || Date.now() < pinchCooldownRef.current) {
      touchStartXRef.current = null;
      return;
    }
    if (zoom > 1.05) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (
      touchStartXRef.current === null ||
      pinchStartDistRef.current !== null ||
      Date.now() < pinchCooldownRef.current ||
      zoom > 1.05
    ) {
      touchStartXRef.current = null;
      touchStartYRef.current = null;
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const endY = e.changedTouches[0]?.clientY ?? (touchStartYRef.current ?? 0);
    const diffX = endX - touchStartXRef.current;
    const diffY = endY - (touchStartYRef.current ?? endY);
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY) * 1.2) {
      goToPage(diffX < 0 ? pageNum + 1 : pageNum - 1);
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Ignore clicks on buttons/inputs or immediately after pinch
    if ((e.target as HTMLElement).closest('button, input, form, a')) return;
    if (Date.now() < pinchCooldownRef.current) return;
    if (zoom > 1.05) {
      if (isFullscreen) {
        const now = Date.now();
        if (now - lastTapRef.current < 270) {
          lastTapRef.current = 0;
          setZoom(1);
          showPinchBadge(1);
          return;
        }
        lastTapRef.current = now;
        setControlsVisible((v) => !v);
      }
      return;
    }

    const now = Date.now();
    if (now - lastTapRef.current < 270) {
      lastTapRef.current = 0;
      setFullscreen(!isFullscreen);
      return;
    }
    lastTapRef.current = now;

    if (!isFullscreen) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (xRatio < 0.25) {
      goToPage(pageNum - 1);
    } else if (xRatio > 0.75) {
      goToPage(pageNum + 1);
    } else {
      setControlsVisible((v) => !v);
    }
  };

  if (loadingDoc) {
    return (
      <div
        ref={inlineContainerRef}
        className={`w-full rounded-xl border border-rule bg-paper flex flex-col items-center justify-center gap-3 p-6 text-center ${
          isFullscreen ? 'fixed inset-0 z-[120] rounded-none border-0 bg-[#14110E] text-white' : 'min-h-[300px]'
        }`}
      >
        <Loader2 className="w-7 h-7 text-saffron animate-spin" />
        <p className="text-sm font-medium">Открытие PDF-книги…</p>
        {fileName && <p className="text-xs opacity-75 break-all max-w-sm">{fileName}</p>}
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div
        ref={inlineContainerRef}
        className={`w-full rounded-xl border border-rule bg-paper p-6 text-center space-y-3 ${
          isFullscreen ? 'fixed inset-0 z-[120] rounded-none border-0 flex flex-col items-center justify-center' : ''
        }`}
      >
        <p className="text-sm text-maroon font-medium">{errorMsg}</p>
        <p className="text-xs text-graphite">Вы также можете скачать файл и открыть его во внешнем PDF-приложении.</p>
        {isFullscreen && (
          <button
            type="button"
            onClick={() => setFullscreen(false)}
            className="px-4 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg cursor-pointer"
          >
            Закрыть
          </button>
        )}
      </div>
    );
  }

  if (!pdfDoc) return <div ref={inlineContainerRef} />;

  const pageAnimClass =
    flipDir === 'next' ? 'animate-page-next' : flipDir === 'prev' ? 'animate-page-prev' : '';

  // FULL-SCREEN BOOK MODE
  if (isFullscreen) {
    return (
      <div
        className="fixed inset-0 z-[120] bg-[#14110E] text-[#F5EFE6] flex flex-col select-none"
        role="dialog"
        aria-modal="true"
        aria-label={title || fileName || 'Чтение PDF на весь экран'}
      >
        {/* Top Floating Controls Bar */}
        <div
          className={`absolute top-0 left-0 right-0 z-20 transition-all duration-200 bg-gradient-to-b from-black/85 via-black/65 to-transparent pt-[max(0.6rem,env(safe-area-inset-top))] px-3 pb-4 ${
            controlsVisible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-4 pointer-events-none'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-medium backdrop-blur-sm cursor-pointer shrink-0"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Свернуть
            </button>

            <p className="text-xs font-medium text-white/90 truncate min-w-0 text-center">
              {title || fileName || 'Книга PDF'}
            </p>

            <div className="flex items-center gap-1 shrink-0">
              {onOpenSearch && (
                <button
                  type="button"
                  aria-label="Поиск по книге"
                  onClick={onOpenSearch}
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center backdrop-blur-sm cursor-pointer mr-0.5"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label="Уменьшить масштаб"
                onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center backdrop-blur-sm cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Сбросить масштаб"
                onClick={() => setZoom(1)}
                className="px-2 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-mono-tabular backdrop-blur-sm cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="Увеличить масштаб"
                onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center backdrop-blur-sm cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Закрыть полноэкранный режим"
                onClick={() => setFullscreen(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center backdrop-blur-sm cursor-pointer ml-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Full-Screen Book Canvas Stage */}
        <div
          ref={stageRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={handleStageClick}
          className={`flex-1 w-full h-full overflow-auto flex p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] touch-pan-x touch-pan-y ${
            zoom > 1.05 ? 'items-start justify-start' : 'items-center justify-center'
          }`}
        >
          <div
            ref={canvasWrapRef}
            key={flipKey}
            className={`inline-flex items-center justify-center ${pageAnimClass}`}
          >
            <canvas ref={canvasRef} className="block rounded-sm shadow-2xl bg-white max-w-none" />
          </div>
        </div>

        {pinchBadge !== null && (
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 px-4 py-2 rounded-full bg-black/80 text-white text-sm font-mono-tabular font-semibold backdrop-blur-md pointer-events-none shadow-lg">
            {pinchBadge}%
          </div>
        )}

        {renderingPage && (
          <div className="absolute top-[max(3.6rem,calc(env(safe-area-inset-top)+3.2rem))] right-3 z-20 px-2.5 py-1 rounded-full bg-black/75 text-white/90 text-[11px] flex items-center gap-1.5 backdrop-blur-sm">
            <Loader2 className="w-3 h-3 animate-spin text-saffron" />
            Стр. {pageNum}
          </div>
        )}

        {/* Discrete floating page counter when controls are hidden */}
        {!controlsVisible && numPages > 0 && (
          <div className="absolute bottom-[max(0.6rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-black/55 text-white/80 text-[11px] font-mono-tabular backdrop-blur-sm pointer-events-none">
            {pageNum} / {numPages}
          </div>
        )}

        {/* Bottom Floating Page Flip Controls */}
        <div
          className={`absolute bottom-0 left-0 right-0 z-20 transition-all duration-200 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-3 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] space-y-2.5 ${
            controlsVisible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
          }`}
        >
          {numPages > 1 && (
            <input
              type="range"
              min={1}
              max={numPages}
              value={pageNum}
              onChange={(e) => goToPage(Number(e.target.value))}
              aria-label="Перейти на страницу книги"
              className="w-full accent-saffron cursor-pointer"
            />
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={pageNum <= 1}
              onClick={() => goToPage(pageNum - 1)}
              className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium rounded-full bg-white/15 hover:bg-white/25 text-white disabled:opacity-35 backdrop-blur-sm cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Назад
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) goToPage(parsed);
              }}
              className="flex items-center gap-1.5 text-xs font-mono-tabular text-white/90"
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
                className="w-12 h-8 text-center text-xs bg-white/15 border border-white/25 rounded-lg text-white"
              />
              <span>/ {numPages}</span>
            </form>

            <button
              type="button"
              disabled={pageNum >= numPages}
              onClick={() => goToPage(pageNum + 1)}
              className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium rounded-full bg-saffron-solid hover:bg-saffron-hover text-on-accent disabled:opacity-35 cursor-pointer"
            >
              Вперёд
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[10px] text-center text-white/55">
            Два пальца — масштаб · свайп или края — листать · центр — скрыть панель
          </p>
        </div>
      </div>
    );
  }

  // INLINE EMBEDDED VIEW
  return (
    <div ref={inlineContainerRef} className="w-full space-y-3">
      {/* Compact Page, Zoom & Fullscreen Bar */}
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
            onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.2) * 100) / 100))}
            className="w-8 h-8 rounded-md bg-sand text-ink inline-flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Открыть на весь экран"
            onClick={() => setFullscreen(true)}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md bg-saffron-solid text-on-accent text-[11px] font-medium hover:bg-saffron-hover cursor-pointer ml-1"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden min-[390px]:inline">Весь экран</span>
          </button>
        </div>
      </div>

      {/* Rendered PDF Page Canvas (supports pinch-to-zoom, swipe & double-tap fullscreen!) */}
      <div
        ref={stageRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={handleStageClick}
        className={`relative w-full overflow-auto rounded-lg border border-rule bg-[#ECE6DA] dark:bg-[#231E18] p-2 flex min-h-[340px] touch-pan-x touch-pan-y ${
          zoom > 1.05 ? 'justify-start' : 'justify-center'
        }`}
      >
        <div ref={canvasWrapRef} key={flipKey} className={`inline-flex ${pageAnimClass}`}>
          <canvas ref={canvasRef} className="block rounded shadow-sm bg-white max-w-none" />
        </div>
        {pinchBadge !== null && (
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 px-4 py-2 rounded-full bg-black/80 text-white text-sm font-mono-tabular font-semibold backdrop-blur-md pointer-events-none shadow-lg">
            {pinchBadge}%
          </div>
        )}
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
