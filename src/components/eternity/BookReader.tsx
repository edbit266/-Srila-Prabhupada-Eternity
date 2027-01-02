import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  List,
  Maximize2,
  Minimize2,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { splitChapters } from '../../lib/eternityFileParser';
import { blobGet, formatBytes } from '../../lib/eternityStore';
import { extractPdfOutline, extractPdfPageText, extractPdfTextLocally } from '../../lib/pdfClient';
import {
  buildBookSearchIndex,
  buildHighlightRegex,
  extractOutlineChapterNumbers,
  normalizeSearchText,
  searchIndexedBook,
  searchPdfPages,
  type BookSearchMatch,
  type BookSearchMatchKind,
  type CachedPdfPage,
  type PdfOutlineEntry,
} from '../../lib/bookSearch';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import type { EternityBookVolume, ReadingPosition } from '../../types/eternity';

interface BookReaderProps {
  book: EternityBookVolume;
  isBookmarked: boolean;
  initialPosition?: ReadingPosition;
  jumpRequest?: { chapterNumber?: number; pageNumber?: number; nonce?: number } | null;
  onClearJump?: () => void;
  onBack: () => void;
  onToggleBookmark: () => void;
  onSavePosition: (pos: ReadingPosition) => void;
  onMarkFinished: () => void;
  onDeleteBook?: () => void;
  onUpdateBook: (updated: EternityBookVolume) => Promise<void>;
  onUploadFullBook: () => void;
  onNotify: (msg: string) => void;
}

const MATCH_KIND_LABELS: Record<BookSearchMatchKind, string> = {
  page: 'Страница',
  chapter: 'Глава',
  verse: 'Стих',
  text: 'Текст',
};

const CHARS_PER_PAGE = 1750;

function splitChapterIntoPages(content: string): string[] {
  const cleaned = content.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [''];
  if (cleaned.length <= CHARS_PER_PAGE + 300) return [cleaned];

  const paragraphs = cleaned.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const pages: string[] = [];
  let buf = '';

  const pushLongParagraph = (p: string) => {
    const lines = p.split('\n');
    for (const line of lines) {
      if (buf.length + line.length + 1 > CHARS_PER_PAGE && buf.trim().length > 0) {
        pages.push(buf.trim());
        buf = line;
      } else {
        buf = buf ? `${buf}\n${line}` : line;
      }
    }
    // If a single line is still huge, split gracefully by sentences/spaces
    while (buf.length > CHARS_PER_PAGE + 600) {
      let cut = buf.lastIndexOf('. ', CHARS_PER_PAGE);
      if (cut < 700) cut = buf.lastIndexOf(' ', CHARS_PER_PAGE);
      if (cut < 500) cut = CHARS_PER_PAGE;
      pages.push(buf.slice(0, cut + 1).trim());
      buf = buf.slice(cut + 1).trim();
    }
  };

  for (const para of paragraphs) {
    if (para.length > CHARS_PER_PAGE) {
      if (buf.trim()) {
        pages.push(buf.trim());
        buf = '';
      }
      pushLongParagraph(para);
    } else if (buf.length + para.length + 2 > CHARS_PER_PAGE && buf.trim().length > 0) {
      pages.push(buf.trim());
      buf = para;
    } else {
      buf = buf ? `${buf}\n\n${para}` : para;
    }
  }
  if (buf.trim()) pages.push(buf.trim());
  return pages.length > 0 ? pages : [cleaned];
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  const re = buildHighlightRegex(query);
  if (!re) return text;
  const parts = text.split(re);
  if (parts.length <= 1) return text;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="bg-saffron/30 text-ink rounded-[2px] px-0.5 font-medium">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function BookReader({
  book,
  isBookmarked,
  initialPosition,
  jumpRequest,
  onClearJump,
  onBack,
  onToggleBookmark,
  onSavePosition,
  onMarkFinished,
  onDeleteBook,
  onUpdateBook,
  onUploadFullBook,
  onNotify,
}: BookReaderProps) {
  const safeInitChapter = Math.max(0, Math.min(initialPosition?.chapterIdx ?? 0, book.chapters.length - 1));
  const [chapterIdx, setChapterIdx] = useState(safeInitChapter);
  const [pageIdx, setPageIdx] = useState(initialPosition?.pageIdx ?? 0);
  const [viewMode, setViewMode] = useState<'pages' | 'scroll'>('pages');
  const [fontSize, setFontSize] = useState(18);
  const [useSerif, setUseSerif] = useState(true);

  const [tocOpenMobile, setTocOpenMobile] = useState(false);
  const [tocQuery, setTocQuery] = useState('');

  // In-book search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilterKind, setSearchFilterKind] = useState<string>('all');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // PDF state (rendered locally via PDF.js — works offline on Android APK with no 10 MB limit!)
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfDocInstance, setPdfDocInstance] = useState<PDFDocumentProxy | null>(null);
  const [pdfTargetPage, setPdfTargetPage] = useState<{ page: number; nonce: number } | null>(null);
  const [pdfCachedPages, setPdfCachedPages] = useState<CachedPdfPage[]>([]);
  const [pdfOutline, setPdfOutline] = useState<PdfOutlineEntry[]>([]);
  const [pdfIndexing, setPdfIndexing] = useState(false);
  const [pdfIndexDone, setPdfIndexDone] = useState(false);
  const [pdfIndexProgress, setPdfIndexProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [pdfHasAnyText, setPdfHasAnyText] = useState(true);
  const pdfIndexStartedRef = useRef<string | null>(null);
  const pdfIndexDoneRef = useRef(false);
  pdfIndexDoneRef.current = pdfIndexDone;
  const searchOpenRef = useRef(false);
  searchOpenRef.current = searchOpen;
  const [extracting, setExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState('');

  // Fullscreen book reading mode (both PDF & text books)
  const [pdfFullscreen, setPdfFullscreen] = useState(false);
  const [textFullscreen, setTextFullscreen] = useState(false);
  const [fsControlsVisible, setFsControlsVisible] = useState(true);
  const [flipDir, setFlipDir] = useState<'none' | 'next' | 'prev'>('none');
  const [flipKey, setFlipKey] = useState(0);

  // Touch swipe & two-finger pinch-to-zoom tracking
  const touchStartXRef = useRef<number | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);
  const fsTextScrollRef = useRef<HTMLDivElement | null>(null);
  const fontSizeRef = useRef<number>(18);
  fontSizeRef.current = fontSize;
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartSizeRef = useRef<number>(18);
  const pinchCooldownRef = useRef<number>(0);
  const [fontZoomBadge, setFontZoomBadge] = useState<number | null>(null);
  const fontZoomTimerRef = useRef<number | null>(null);

  const showFontBadge = useCallback((size: number) => {
    setFontZoomBadge(size);
    if (fontZoomTimerRef.current) window.clearTimeout(fontZoomTimerRef.current);
    fontZoomTimerRef.current = window.setTimeout(() => setFontZoomBadge(null), 900);
  }, []);

  useEffect(() => {
    return () => {
      if (fontZoomTimerRef.current) window.clearTimeout(fontZoomTimerRef.current);
    };
  }, []);

  // Reset position & search caches when switching books
  useEffect(() => {
    const c = Math.max(0, Math.min(initialPosition?.chapterIdx ?? 0, book.chapters.length - 1));
    setChapterIdx(c);
    setPageIdx(initialPosition?.pageIdx ?? 0);
    setSearchQuery('');
    setSearchFilterKind('all');
    setActiveMatchIdx(0);
    setTocQuery('');
    setPdfTargetPage(null);
    setPdfCachedPages([]);
    setPdfOutline([]);
    setPdfIndexing(false);
    setPdfIndexDone(false);
    setPdfIndexProgress({ done: 0, total: 0 });
    setPdfHasAnyText(true);
    pdfIndexStartedRef.current = null;
  }, [book.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Precompute paginated structure for the whole book
  const paginatedChapters = useMemo(
    () => book.chapters.map((ch) => splitChapterIntoPages(ch.content)),
    [book.chapters]
  );

  const totalBookPages = useMemo(
    () => paginatedChapters.reduce((sum, p) => sum + p.length, 0),
    [paginatedChapters]
  );

  const currentChapterPages = paginatedChapters[chapterIdx] || [''];
  const clampedPageIdx = Math.max(0, Math.min(pageIdx, currentChapterPages.length - 1));

  // Global page index (1-based)
  const globalPageNumber = useMemo(() => {
    let n = 0;
    for (let i = 0; i < chapterIdx; i++) n += paginatedChapters[i]?.length ?? 0;
    return n + clampedPageIdx + 1;
  }, [paginatedChapters, chapterIdx, clampedPageIdx]);

  // Persist reading position on real change (avoid re-render loops & avoid clobbering PDF page numbers)
  const isRawPdfView = book.fileFormat === 'pdf' && book.chapters.length <= 1;
  const savePositionRef = useRef(onSavePosition);
  savePositionRef.current = onSavePosition;
  useEffect(() => {
    if (isRawPdfView) return;
    savePositionRef.current({ chapterIdx, pageIdx: clampedPageIdx });
  }, [book.id, chapterIdx, clampedPageIdx, isRawPdfView]);

  // Jump directly to chapter/page when requested by Voice Assistant
  const lastJumpNonceRef = useRef<number | null>(null);
  useEffect(() => {
    if (!jumpRequest) return;
    if (jumpRequest.nonce && lastJumpNonceRef.current === jumpRequest.nonce) return;
    if (!jumpRequest.chapterNumber && !jumpRequest.pageNumber) return;

    lastJumpNonceRef.current = jumpRequest.nonce ?? Date.now();

    if (jumpRequest.pageNumber && book.fileFormat === 'pdf' && book.hasLocalBlob && isRawPdfView) {
      const targetPdfPage = Math.max(1, jumpRequest.pageNumber);
      setPdfTargetPage({ page: targetPdfPage, nonce: Date.now() });
      onNotify(`Переход на страницу ${targetPdfPage}.`);
      onClearJump?.();
      return;
    }

    if (jumpRequest.chapterNumber) {
      const num = jumpRequest.chapterNumber;
      const chapRe = new RegExp(`(?:глава|песнь|раздел|часть)?\\s*\\b${num}\\b`, 'i');
      const byTitle = book.chapters.findIndex((ch) => chapRe.test(ch.title));
      const targetChap = byTitle >= 0 ? byTitle : Math.max(0, Math.min(num - 1, book.chapters.length - 1));
      const chapPages = paginatedChapters[targetChap]?.length ?? 1;
      const targetPage = jumpRequest.pageNumber
        ? Math.max(0, Math.min(jumpRequest.pageNumber - 1, chapPages - 1))
        : 0;
      setChapterIdx(targetChap);
      setPageIdx(targetPage);
      if (book.fileFormat === 'pdf' && book.hasLocalBlob && jumpRequest.pageNumber) {
        setPdfTargetPage({ page: Math.max(1, jumpRequest.pageNumber), nonce: Date.now() });
      }
      onNotify(
        jumpRequest.pageNumber
          ? `Открыто: ${book.chapters[targetChap]?.title || `раздел ${targetChap + 1}`}, стр. ${targetPage + 1}.`
          : `Открыта глава: ${book.chapters[targetChap]?.title || `раздел ${targetChap + 1}`}.`
      );
      onClearJump?.();
      return;
    }

    if (jumpRequest.pageNumber) {
      const requestedGlobal = Math.max(1, jumpRequest.pageNumber);
      let acc = 0;
      let targetChap = paginatedChapters.length - 1;
      let targetPage = Math.max(0, (paginatedChapters[targetChap]?.length ?? 1) - 1);
      for (let i = 0; i < paginatedChapters.length; i += 1) {
        const len = paginatedChapters[i]?.length ?? 0;
        if (requestedGlobal <= acc + len) {
          targetChap = i;
          targetPage = Math.max(0, requestedGlobal - acc - 1);
          break;
        }
        acc += len;
      }
      setChapterIdx(targetChap);
      setPageIdx(targetPage);
      if (book.fileFormat === 'pdf' && book.hasLocalBlob) {
        setPdfTargetPage({ page: requestedGlobal, nonce: Date.now() });
      }
      onNotify(`Открыта страница ${Math.min(requestedGlobal, Math.max(1, totalBookPages))}.`);
      onClearJump?.();
    }
  }, [jumpRequest, book.id, book.fileFormat, book.hasLocalBlob, book.chapters, isRawPdfView, paginatedChapters, totalBookPages, onClearJump, onNotify]);

  // Load PDF blob if applicable
  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (book.fileFormat === 'pdf' && book.hasLocalBlob) {
      void blobGet(`book:${book.id}`).then((blob) => {
        if (!active || !blob) return;
        objUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setPdfUrl(objUrl);
      });
    } else {
      setPdfBlob(null);
      setPdfUrl(null);
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [book.id, book.fileFormat, book.hasLocalBlob]);

  // Build fast pre-normalized index once per book so every query executes in < 2 ms
  const bookSearchIndex = useMemo(
    () => buildBookSearchIndex(book, paginatedChapters),
    [book, paginatedChapters]
  );

  // Lazily index open PDF document in the background when the user opens Search (or starts typing)
  useEffect(() => {
    if (!isRawPdfView || !pdfDocInstance || !searchOpen) return;
    if (pdfIndexStartedRef.current === book.id) return;
    pdfIndexStartedRef.current = book.id;

    let cancelled = false;
    const doc = pdfDocInstance;
    const total = doc.numPages;

    const runIndex = async () => {
      setPdfIndexing(true);
      setPdfIndexDone(false);
      setPdfIndexProgress({ done: 0, total });

      // 1) Read PDF bookmarks/outline immediately for instant chapter jumps
      const rawOutline = await extractPdfOutline(doc);
      if (cancelled) return;
      if (rawOutline.length > 0) {
        setPdfOutline(
          rawOutline.map((o) => ({
            title: o.title,
            normTitle: normalizeSearchText(o.title),
            page: o.page,
            chapterNumbers: extractOutlineChapterNumbers(o.title),
          }))
        );
      }

      // 2) Scan pages progressively in small batches so hits appear live without freezing UI
      const collected: CachedPdfPage[] = [];
      let totalChars = 0;
      const FLUSH_EVERY = 10;

      for (let p = 1; p <= total; p += 1) {
        if (cancelled) return;
        try {
          const rawText = await extractPdfPageText(doc, p);
          if (rawText) totalChars += rawText.length;
          collected.push({
            page: p,
            rawText,
            normText: normalizeSearchText(rawText),
          });
        } catch {
          collected.push({ page: p, rawText: '', normText: '' });
        }

        if (p === 1 || p % FLUSH_EVERY === 0 || p === total) {
          setPdfCachedPages([...collected]);
          setPdfIndexProgress({ done: p, total });
          // Yield to browser paint/input loop
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
      }

      if (!cancelled) {
        setPdfHasAnyText(totalChars > 20);
        setPdfIndexing(false);
        setPdfIndexDone(true);
      }
    };

    void runIndex();

    return () => {
      cancelled = true;
      if (pdfIndexStartedRef.current === book.id && !pdfIndexDoneRef.current) {
        pdfIndexStartedRef.current = null;
      }
    };
  }, [isRawPdfView, pdfDocInstance, searchOpen, book.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Unified instant search matches (text/FB2/TXT/built-in OR live PDF pages + outline)
  const rawSearchMatches = useMemo<BookSearchMatch[]>(() => {
    if (!searchQuery.trim()) return [];
    if (isRawPdfView && pdfDocInstance) {
      return searchPdfPages(
        pdfCachedPages,
        pdfOutline,
        pdfDocInstance.numPages,
        searchQuery,
        150
      );
    }
    return searchIndexedBook(bookSearchIndex, searchQuery, 150);
  }, [
    searchQuery,
    isRawPdfView,
    pdfDocInstance,
    pdfCachedPages,
    pdfOutline,
    bookSearchIndex,
  ]);

  const searchMatches = useMemo(() => {
    if (searchFilterKind === 'all') return rawSearchMatches;
    return rawSearchMatches.filter((m) => m.kind === searchFilterKind);
  }, [rawSearchMatches, searchFilterKind]);

  const jumpTo = useCallback(
    (nextChapterIdx: number, nextPageIdx = 0) => {
      const c = Math.max(0, Math.min(nextChapterIdx, book.chapters.length - 1));
      const maxP = Math.max(0, (paginatedChapters[c]?.length ?? 1) - 1);
      const p = Math.max(0, Math.min(nextPageIdx, maxP));
      setChapterIdx(c);
      setPageIdx(p);
      setTocOpenMobile(false);
      if (sheetRef.current) {
        sheetRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [book.chapters.length, paginatedChapters]
  );

  const flipPage = useCallback(
    (delta: -1 | 1) => {
      setFlipDir(delta > 0 ? 'next' : 'prev');
      setFlipKey((k) => k + 1);
      if (viewMode === 'scroll') {
        if (delta > 0 && chapterIdx < book.chapters.length - 1) jumpTo(chapterIdx + 1, 0);
        if (delta < 0 && chapterIdx > 0) jumpTo(chapterIdx - 1, 0);
        return;
      }
      const nextP = clampedPageIdx + delta;
      if (nextP >= 0 && nextP < currentChapterPages.length) {
        setPageIdx(nextP);
        if (sheetRef.current) sheetRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (delta > 0 && chapterIdx < book.chapters.length - 1) {
        jumpTo(chapterIdx + 1, 0);
      } else if (delta < 0 && chapterIdx > 0) {
        const prevPages = paginatedChapters[chapterIdx - 1]?.length ?? 1;
        jumpTo(chapterIdx - 1, Math.max(0, prevPages - 1));
      }
    },
    [viewMode, clampedPageIdx, currentChapterPages.length, chapterIdx, book.chapters.length, paginatedChapters, jumpTo]
  );

  // Lock body scroll & Escape handler in text fullscreen mode
  useEffect(() => {
    if (!textFullscreen) return;
    setFsControlsVisible(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpenRef.current) setSearchOpen(false);
        else setTextFullscreen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onEsc);
    };
  }, [textFullscreen]);

  // Jump across global page slider
  const jumpToGlobalPage = (targetGlobalPage: number) => {
    let remaining = Math.max(1, Math.min(targetGlobalPage, totalBookPages));
    for (let c = 0; c < paginatedChapters.length; c++) {
      const len = paginatedChapters[c].length;
      if (remaining <= len) {
        jumpTo(c, remaining - 1);
        return;
      }
      remaining -= len;
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        flipPage(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        flipPage(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipPage]);

  // Two-finger pinch-to-zoom font scaling for text books (inline & fullscreen)
  useEffect(() => {
    if (isRawPdfView && pdfBlob && !textFullscreen) return;
    const targets = [sheetRef.current, fsTextScrollRef.current].filter(Boolean) as HTMLElement[];
    if (targets.length === 0) return;

    const getDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStartDistRef.current = getDist(e.touches[0], e.touches[1]);
        pinchStartSizeRef.current = fontSizeRef.current;
        touchStartXRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current && pinchStartDistRef.current > 10) {
        e.preventDefault();
        const ratio = getDist(e.touches[0], e.touches[1]) / pinchStartDistRef.current;
        const nextSize = Math.max(12, Math.min(42, Math.round(pinchStartSizeRef.current * ratio)));
        if (nextSize !== fontSizeRef.current) {
          setFontSize(nextSize);
        }
        showFontBadge(nextSize);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (pinchStartDistRef.current !== null && e.touches.length < 2) {
        pinchStartDistRef.current = null;
        pinchCooldownRef.current = Date.now() + 280;
      }
    };

    for (const el of targets) {
      el.addEventListener('touchstart', onTouchStart, { passive: true });
      el.addEventListener('touchmove', onTouchMove, { passive: false });
      el.addEventListener('touchend', onTouchEnd, { passive: true });
      el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    }
    return () => {
      for (const el of targets) {
        el.removeEventListener('touchstart', onTouchStart);
        el.removeEventListener('touchmove', onTouchMove);
        el.removeEventListener('touchend', onTouchEnd);
        el.removeEventListener('touchcancel', onTouchEnd);
      }
    };
  }, [isRawPdfView, pdfBlob, textFullscreen, showFontBadge]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || pinchStartDistRef.current !== null || Date.now() < pinchCooldownRef.current) {
      touchStartXRef.current = null;
      return;
    }
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (
      touchStartXRef.current === null ||
      viewMode !== 'pages' ||
      pinchStartDistRef.current !== null ||
      Date.now() < pinchCooldownRef.current
    ) {
      touchStartXRef.current = null;
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const diff = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diff) > 65) {
      flipPage(diff < 0 ? 1 : -1);
    }
  };

  const handleSelectMatch = useCallback(
    (idx: number) => {
      if (searchMatches.length === 0) return;
      const wrapped = (idx + searchMatches.length) % searchMatches.length;
      setActiveMatchIdx(wrapped);
      const m = searchMatches[wrapped];

      if (isRawPdfView && pdfDocInstance) {
        setPdfTargetPage({ page: m.globalPage, nonce: Date.now() });
        return;
      }

      jumpTo(m.chapterIdx, m.pageIdx);

      // Scroll straight to the highlighted word/verse (works in both inline & fullscreen modes!)
      window.setTimeout(() => {
        const container = textFullscreen ? fsTextScrollRef.current : sheetRef.current;
        const firstMark = container?.querySelector('mark');
        if (firstMark) {
          firstMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (textFullscreen && fsTextScrollRef.current) {
          fsTextScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 90);
    },
    [searchMatches, isRawPdfView, pdfDocInstance, jumpTo, textFullscreen]
  );

  const openSearchPanel = useCallback(() => {
    setSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 60);
  }, []);

  const handleExtractPdf = async () => {
    if (book.fileFormat !== 'pdf') return;
    setExtracting(true);
    setExtractProgress('Открытие PDF…');
    try {
      const blob = pdfBlob || (await blobGet(`book:${book.id}`));
      if (!blob) {
        onNotify('PDF-файл не найден в локальном хранилище.');
        return;
      }
      const { text, numPages } = await extractPdfTextLocally(blob, (p, total) => {
        setExtractProgress(`Стр. ${p} из ${total}…`);
      });
      if (!text.trim()) {
        onNotify(
          `В этом PDF (${numPages} стр.) нет текстового слоя (это скан страниц). Читайте его прямо в постраничном просмотрщике выше.`
        );
        return;
      }
      const chapters = splitChapters(text, book.title);
      const updated: EternityBookVolume = {
        ...book,
        summary: text.replace(/\s+/g, ' ').slice(0, 220),
        chapters,
      };
      await onUpdateBook(updated);
      setChapterIdx(0);
      setPageIdx(0);
      onNotify(`Текст извлечён (${numPages} стр., ${chapters.length} разд.) — теперь работают поиск и текстовые страницы!`);
    } catch {
      onNotify('Не удалось извлечь текст из PDF. Читайте книгу напрямую в постраничном просмотрщике выше.');
    } finally {
      setExtracting(false);
      setExtractProgress('');
    }
  };

  const chapter = book.chapters[chapterIdx] || book.chapters[0];
  const visibleContent =
    viewMode === 'pages' ? currentChapterPages[clampedPageIdx] || '' : chapter?.content || '';
  const paragraphs = visibleContent.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  const filteredToc = useMemo(() => {
    const q = tocQuery.trim().toLowerCase();
    return book.chapters
      .map((ch, idx) => ({ ch, idx, pagesCount: paginatedChapters[idx]?.length ?? 1 }))
      .filter(({ ch }) => (!q ? true : ch.title.toLowerCase().includes(q)));
  }, [book.chapters, paginatedChapters, tocQuery]);

  const activeExternalUrl = chapter?.sourceUrl || book.externalUrl;

  const isFirstOfBook = chapterIdx === 0 && (viewMode === 'scroll' || clampedPageIdx === 0);
  const isLastOfBook =
    chapterIdx >= book.chapters.length - 1 &&
    (viewMode === 'scroll' || clampedPageIdx >= currentChapterPages.length - 1);

  return (
    <div className="space-y-5">
      {/* Top Reader Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-rule pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-ink hover:text-saffron hover:bg-sand rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Ко всем книгам</span>
          </button>

          <button
            type="button"
            onClick={() => setTocOpenMobile(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sand text-ink hover:bg-rule rounded-lg whitespace-nowrap cursor-pointer"
          >
            <List className="w-3.5 h-3.5 text-saffron" />
            Оглавление ({book.chapters.length})
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              if (searchOpen) setSearchOpen(false);
              else openSearchPanel();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              searchOpen || searchQuery
                ? 'bg-saffron-solid text-on-accent'
                : 'bg-sand text-ink hover:bg-rule'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Поиск по книге
          </button>

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'pages' ? 'scroll' : 'pages'))}
            className="px-3 py-2 text-xs font-medium bg-sand hover:bg-rule rounded-lg text-ink whitespace-nowrap cursor-pointer"
          >
            {viewMode === 'pages' ? 'Режим: страницы' : 'Режим: вся глава'}
          </button>

          <button
            type="button"
            onClick={() => setUseSerif((v) => !v)}
            className="hidden sm:inline-flex px-3 py-2 text-xs font-medium bg-sand hover:bg-rule rounded-lg text-ink whitespace-nowrap cursor-pointer"
          >
            {useSerif ? 'С засечками' : 'Без засечек'}
          </button>

          <div className="inline-flex items-center rounded-lg bg-sand overflow-hidden">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(12, s - 2))}
              aria-label="Уменьшить шрифт"
              className="px-2.5 py-2 text-xs font-mono-tabular hover:bg-rule cursor-pointer"
            >
              A−
            </button>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(42, s + 2))}
              aria-label="Увеличить шрифт"
              className="px-2.5 py-2 text-xs font-mono-tabular hover:bg-rule cursor-pointer"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isRawPdfView && pdfBlob) {
                setPdfFullscreen(true);
              } else {
                setTextFullscreen(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-saffron-solid text-on-accent hover:bg-saffron-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            На весь экран
          </button>

          <button
            type="button"
            onClick={onToggleBookmark}
            aria-label={isBookmarked ? 'Убрать из закладок' : 'Добавить в закладки'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              isBookmarked ? 'bg-saffron-solid text-on-accent' : 'bg-sand text-ink hover:bg-rule'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
            <span className="hidden md:inline">{isBookmarked ? 'В закладках' : 'Закладка'}</span>
          </button>

          {book.isUserAdded && onDeleteBook && (
            <button
              type="button"
              onClick={onDeleteBook}
              aria-label="Удалить книгу"
              className="p-2 text-graphite hover:text-maroon hover:bg-sand rounded-lg cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dedicated In-Book Search Panel (works inline AND floats above fullscreen text/PDF!) */}
      {searchOpen && (
        <section
          aria-label="Поиск внутри книги"
          className={
            pdfFullscreen || textFullscreen
              ? 'fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-2xl z-[140] rounded-xl border border-rule bg-sheet/95 backdrop-blur-md p-3.5 space-y-2.5 shadow-2xl'
              : 'rounded-xl border border-rule bg-sheet p-4 space-y-3 shadow-sm'
          }
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-graphite absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveMatchIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchMatches.length > 0) {
                    e.preventDefault();
                    handleSelectMatch(e.shiftKey ? activeMatchIdx - 1 : activeMatchIdx);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setSearchOpen(false);
                  }
                }}
                placeholder="Страница (42), глава (глава 2), стих (18.66) или слово…"
                className="w-full h-10 pl-9 pr-9 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/75 focus:border-saffron"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Очистить поиск по книге"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveMatchIdx(0);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-graphite hover:text-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchMatches.length > 0 && (
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-xs font-mono-tabular text-graphite px-1">
                  {activeMatchIdx + 1}/{searchMatches.length}
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectMatch(activeMatchIdx - 1)}
                  aria-label="Предыдущее совпадение"
                  className="w-9 h-9 rounded-lg bg-sand hover:bg-rule inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMatch(activeMatchIdx + 1)}
                  aria-label="Следующее совпадение"
                  className="w-9 h-9 rounded-lg bg-sand hover:bg-rule inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Скрыть поиск"
              className="w-9 h-9 rounded-lg hover:bg-sand inline-flex items-center justify-center text-graphite cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Filter Pills & Indexing status */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-graphite pt-1">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'all', label: 'Всё' },
                { id: 'chapter', label: 'Главы' },
                { id: 'page', label: 'Страницы' },
                { id: 'verse', label: 'Стихи' },
                { id: 'text', label: 'Текст' },
              ].map((f) => {
                const active = searchFilterKind === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSearchFilterKind(f.id);
                      setActiveMatchIdx(0);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                      active ? 'bg-saffron-solid text-on-accent' : 'bg-sand text-ink hover:bg-rule'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {isRawPdfView && pdfIndexing && (
              <span className="font-mono-tabular text-saffron">
                PDF: {pdfIndexProgress.done} / {pdfIndexProgress.total} стр.
              </span>
            )}
          </div>

          {searchQuery.trim().length >= 1 && (
            <div className="max-h-60 overflow-y-auto divide-y divide-rule border border-rule rounded-lg bg-paper">
              {searchMatches.length === 0 ? (
                <p className="p-4 text-xs text-graphite text-center">
                  {isRawPdfView && pdfIndexing
                    ? `Ищем «${searchQuery}» по страницам PDF (${pdfIndexProgress.done} / ${pdfIndexProgress.total})…`
                    : isRawPdfView && pdfIndexDone && !pdfHasAnyText
                    ? `В этом PDF-скане нет текстового слоя для поиска слов. Введите номер страницы (например «15» или «стр 15») для быстрого перехода.`
                    : `В этой книге совпадений по «${searchQuery}» не найдено.`}
                  {!isRawPdfView &&
                    book.isSummaryOnly &&
                    ' Встроенные книги содержат обзор глав и ключевые стихи — для поиска по полному тексту загрузите FB2/PDF/TXT или откройте издание на Vedabase.io.'}
                </p>
              ) : (
                searchMatches.map((m, idx) => (
                  <button
                    key={`${m.kind}-${m.chapterIdx}-${m.globalPage}-${idx}`}
                    type="button"
                    onClick={() => handleSelectMatch(idx)}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors space-y-0.5 cursor-pointer ${
                      idx === activeMatchIdx ? 'bg-sand' : 'hover:bg-sheet'
                    }`}
                  >
                    <p className="text-xs text-graphite flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                            m.kind === 'page'
                              ? 'bg-teal/15 text-teal'
                              : m.kind === 'chapter'
                              ? 'bg-saffron/15 text-saffron'
                              : m.kind === 'verse'
                              ? 'bg-maroon/15 text-maroon'
                              : 'bg-rule text-graphite'
                          }`}
                        >
                          {MATCH_KIND_LABELS[m.kind]}
                        </span>
                        <span className="font-medium text-ink truncate">{m.chapterTitle}</span>
                      </span>
                      <span className="font-mono-tabular shrink-0">Стр. {m.globalPage}</span>
                    </p>
                    <p className="text-xs text-ink/90 line-clamp-2">
                      {renderHighlighted(m.snippet, searchQuery)}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {/* Honest Full-Text Notice for Summary Built-in Editions */}
      {book.isSummaryOnly && (
        <div className="rounded-xl border border-rule bg-sand/65 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-graphite leading-relaxed max-w-2xl">
            <strong className="text-ink">Встроенный путеводитель по книге:</strong> здесь собрано оглавление,
            краткое содержание глав и ключевые стихи. Чтобы читать <strong>всю книгу целиком</strong> (все стихи
            и комментарии), откройте официальное бесплатное издание на Vedabase.io или загрузите свой полный файл
            FB2 / PDF / TXT для чтения офлайн прямо в этом окне.
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeExternalUrl && (
              <a
                href={activeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {chapter?.sourceUrl ? 'Эта глава на Vedabase.io' : book.externalLabel || 'Полный текст'}
              </a>
            )}
            <button
              type="button"
              onClick={onUploadFullBook}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sheet text-ink border border-rule rounded-lg hover:bg-paper whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-saffron" />
              Загрузить полный файл
            </button>
          </div>
        </div>
      )}

      {/* Desktop TOC + Main Reading Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sticky TOC */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4 lg:sticky lg:top-20">
          <div className="space-y-1">
            <p className="text-xs font-mono-tabular uppercase tracking-[0.12em] text-saffron">
              {book.volumeBadge} · {book.categoryLabel}
            </p>
            <h1 className="font-display text-2xl font-semibold text-ink leading-snug">{book.title}</h1>
            <p className="text-xs text-graphite">{book.author}</p>
          </div>

          <div className="space-y-2 border-t border-rule pt-3">
            <p className="text-xs uppercase tracking-[0.12em] text-graphite">
              Оглавление ({book.chapters.length} {book.chapters.length === 1 ? 'раздел' : 'разд.'})
            </p>
            {book.chapters.length > 5 && (
              <input
                type="search"
                value={tocQuery}
                onChange={(e) => setTocQuery(e.target.value)}
                placeholder="Фильтр глав…"
                className="w-full h-9 px-3 text-xs bg-sheet border border-rule rounded-lg text-ink placeholder:text-graphite/75"
              />
            )}
            <nav aria-label="Оглавление" className="space-y-1 max-h-[55vh] overflow-y-auto pr-1">
              {filteredToc.map(({ ch, idx, pagesCount }) => (
                <button
                  key={`${book.id}-ch-${idx}`}
                  type="button"
                  onClick={() => jumpTo(idx, 0)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs leading-snug transition-colors cursor-pointer flex items-baseline justify-between gap-2 ${
                    idx === chapterIdx
                      ? 'bg-sand text-saffron font-semibold'
                      : 'text-graphite hover:bg-sand/50 hover:text-ink'
                  }`}
                >
                  <span className="min-w-0">{ch.title}</span>
                  <span className="font-mono-tabular text-[10px] opacity-75 shrink-0">{pagesCount}с</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="pt-2 border-t border-rule space-y-2">
            <p className="text-xs font-mono-tabular text-graphite">
              Позиция: стр. {globalPageNumber} из {totalBookPages}
            </p>
            <button
              type="button"
              onClick={onMarkFinished}
              className="w-full py-2 text-xs font-medium text-teal bg-sand hover:bg-rule rounded-lg transition-colors cursor-pointer"
            >
              Отметить прочитанным ({book.progressPercent || 0}%)
            </button>
          </div>
        </aside>

        {/* Main Reading Sheet */}
        <article
          ref={sheetRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="lg:col-span-9 bg-sheet border border-rule rounded-xl p-3 sm:p-8 lg:p-10 space-y-6 scroll-mt-20 min-w-0 overflow-hidden"
        >
          {/* PDF Direct Viewer (Offline PDF.js Canvas — works in Android APK for any file size!) */}
          {book.fileFormat === 'pdf' && pdfBlob && (
            <div className="space-y-3 border-b border-rule pb-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
                <p className="text-xs text-graphite truncate min-w-0">
                  {book.fileName} · <span className="font-mono-tabular">{formatBytes(pdfBlob.size)}</span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() => void handleExtractPdf()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sand text-saffron hover:bg-rule rounded-lg disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{extracting ? extractProgress || 'Извлечение…' : 'Извлечь текст (офлайн)'}</span>
                  </button>
                  {pdfUrl && (
                    <a
                      href={pdfUrl}
                      download={book.fileName || `${book.title}.pdf`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-saffron-solid text-on-accent hover:bg-saffron-hover rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Скачать PDF</span>
                    </a>
                  )}
                </div>
              </div>
              <PdfCanvasViewer
                blob={pdfBlob}
                title={book.title}
                fileName={book.fileName}
                initialPage={(initialPosition?.pageIdx ?? 0) + 1}
                targetPage={pdfTargetPage}
                fullscreen={pdfFullscreen}
                onFullscreenChange={setPdfFullscreen}
                onDocumentReady={setPdfDocInstance}
                onOpenSearch={openSearchPanel}
                onPageChange={(nextPdfPage) => {
                  if (book.chapters.length <= 1) {
                    savePositionRef.current({ chapterIdx: 0, pageIdx: nextPdfPage - 1 });
                  }
                }}
              />
            </div>
          )}

          {/* Chapter Heading & Meta (hidden when displaying raw un-extracted PDF pages) */}
          {!(isRawPdfView && pdfBlob) && (
            <>
              <header className="space-y-2 border-b border-rule pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-graphite font-mono-tabular">
              <span>
                Раздел {chapterIdx + 1} из {book.chapters.length}
                {viewMode === 'pages' && currentChapterPages.length > 1
                  ? ` · Стр. главы ${clampedPageIdx + 1} / ${currentChapterPages.length}`
                  : ''}
              </span>
              <span>Всего стр. {globalPageNumber} / {totalBookPages}</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
              {renderHighlighted(chapter?.title || '', searchQuery)}
            </h2>
          </header>

          {/* Page Content */}
          <div
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.76 }}
            className={`space-y-5 text-ink prose-measure min-h-[260px] ${
              useSerif ? 'font-display' : 'font-sans'
            }`}
          >
            {paragraphs.map((p, i) => (
              <p
                key={`${chapterIdx}-${clampedPageIdx}-${i}`}
                className={
                  i === 0 && clampedPageIdx === 0
                    ? 'drop-cap whitespace-pre-line'
                    : 'whitespace-pre-line'
                }
              >
                {renderHighlighted(p, searchQuery)}
              </p>
            ))}
          </div>

          {/* Page Flip Controls & Book Slider */}
          <footer className="space-y-4 pt-6 border-t border-rule">
            {totalBookPages > 1 && (
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono-tabular text-graphite shrink-0">1</span>
                <input
                  type="range"
                  min={1}
                  max={totalBookPages}
                  value={globalPageNumber}
                  onChange={(e) => jumpToGlobalPage(Number(e.target.value))}
                  aria-label="Перейти на страницу книги"
                  className="w-full accent-saffron cursor-pointer"
                />
                <span className="text-[11px] font-mono-tabular text-graphite shrink-0">
                  {totalBookPages}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <button
                type="button"
                disabled={isFirstOfBook}
                onClick={() => flipPage(-1)}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                {viewMode === 'pages' ? 'Назад' : 'Пред.'}
              </button>

              <span className="text-xs font-mono-tabular text-graphite text-center shrink-0">
                {globalPageNumber} / {totalBookPages}
              </span>

              <button
                type="button"
                disabled={isLastOfBook}
                onClick={() => flipPage(1)}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {viewMode === 'pages' ? 'Вперёд' : 'След.'}
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

                {chapter?.sourceUrl && (
                  <div className="pt-2 flex justify-center">
                    <a
                      href={chapter.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-saffron hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Открыть полный текст этой главы с санскритом и комментариями (Vedabase.io)
                    </a>
                  </div>
                )}
              </footer>
            </>
          )}
        </article>
      </div>

      {/* Mobile Slide-Over TOC Drawer */}
      {tocOpenMobile && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex justify-start lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Оглавление книги"
          onClick={() => setTocOpenMobile(false)}
        >
          <div
            className="w-full max-w-xs h-full bg-sheet border-r border-rule p-5 flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-rule pb-3">
              <div className="min-w-0">
                <p className="text-xs text-saffron font-medium">Оглавление</p>
                <h2 className="font-display text-2xl font-semibold text-ink truncate">{book.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Закрыть оглавление"
                onClick={() => setTocOpenMobile(false)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {book.chapters.length > 5 && (
              <input
                type="search"
                value={tocQuery}
                onChange={(e) => setTocQuery(e.target.value)}
                placeholder="Поиск главы в оглавлении…"
                className="w-full h-10 px-3 text-sm bg-paper border border-rule rounded-lg text-ink"
              />
            )}

            <nav className="flex-1 overflow-y-auto space-y-1">
              {filteredToc.map(({ ch, idx, pagesCount }) => (
                <button
                  key={`mob-${book.id}-ch-${idx}`}
                  type="button"
                  onClick={() => jumpTo(idx, 0)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm flex items-baseline justify-between gap-2 cursor-pointer ${
                    idx === chapterIdx
                      ? 'bg-sand text-saffron font-semibold'
                      : 'text-graphite hover:bg-sand/50 hover:text-ink'
                  }`}
                >
                  <span className="min-w-0">{ch.title}</span>
                  <span className="font-mono-tabular text-[11px] opacity-75 shrink-0">{pagesCount}с</span>
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => {
                onMarkFinished();
                setTocOpenMobile(false);
              }}
              className="w-full py-2.5 text-xs font-medium text-teal bg-sand hover:bg-rule rounded-lg cursor-pointer"
            >
              Отметить прочитанным ({book.progressPercent || 0}%)
            </button>
          </div>
        </div>
      )}
      {/* Full-Screen Text Book Reader Overlay */}
      {textFullscreen && (
        <div
          className="fixed inset-0 z-[120] bg-sheet text-ink flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={`Чтение на весь экран: ${book.title}`}
        >
          {/* Top Floating Bar */}
          <div
            className={`absolute top-0 left-0 right-0 z-20 transition-all duration-200 bg-sheet/95 backdrop-blur-md border-b border-rule pt-[max(0.6rem,env(safe-area-inset-top))] px-3 pb-2.5 ${
              fsControlsVisible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-4 pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setTextFullscreen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sand hover:bg-rule text-ink text-xs font-medium cursor-pointer shrink-0"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Свернуть
              </button>

              <p className="text-xs font-medium text-graphite truncate min-w-0 text-center">
                {chapter?.title || book.title}
              </p>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={openSearchPanel}
                  aria-label="Поиск по книге"
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer ${
                    searchOpen || searchQuery ? 'bg-saffron-solid text-on-accent' : 'bg-sand text-ink'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(12, s - 2))}
                  aria-label="Уменьшить шрифт"
                  className="px-2 h-8 rounded-full bg-sand text-ink text-xs font-mono-tabular cursor-pointer"
                >
                  A−
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(42, s + 2))}
                  aria-label="Увеличить шрифт"
                  className="px-2 h-8 rounded-full bg-sand text-ink text-xs font-mono-tabular cursor-pointer"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={onToggleBookmark}
                  aria-label={isBookmarked ? 'Убрать из закладок' : 'Добавить в закладки'}
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer ${
                    isBookmarked ? 'bg-saffron-solid text-on-accent' : 'bg-sand text-ink'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>
          </div>

          {/* Full-Screen Scrollable Book Page (supports two-finger pinch-to-zoom!) */}
          <div
            ref={fsTextScrollRef}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button, input, a')) return;
              if (Date.now() < pinchCooldownRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
              if (ratio < 0.22) flipPage(-1);
              else if (ratio > 0.78) flipPage(1);
              else setFsControlsVisible((v) => !v);
            }}
            className="flex-1 overflow-y-auto px-5 sm:px-10 pt-[max(4.5rem,calc(env(safe-area-inset-top)+4rem))] pb-[max(6.5rem,calc(env(safe-area-inset-bottom)+6rem))] max-w-3xl mx-auto w-full"
          >
            <div
              key={flipKey}
              style={{ fontSize: `${fontSize}px`, lineHeight: 1.78 }}
              className={`space-y-5 text-ink ${useSerif ? 'font-display' : 'font-sans'} ${
                flipDir === 'next' ? 'animate-page-next' : flipDir === 'prev' ? 'animate-page-prev' : ''
              }`}
            >
              {clampedPageIdx === 0 && (
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight border-b border-rule pb-3">
                  {chapter?.title}
                </h2>
              )}
              {paragraphs.map((p, i) => (
                <p
                  key={`fs-${chapterIdx}-${clampedPageIdx}-${i}`}
                  className={
                    i === 0 && clampedPageIdx === 0
                      ? 'drop-cap whitespace-pre-line'
                      : 'whitespace-pre-line'
                  }
                >
                  {renderHighlighted(p, searchQuery)}
                </p>
              ))}
            </div>
          </div>

          {!fsControlsVisible && (
            <div className="absolute bottom-[max(0.6rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-sand/85 text-graphite text-[11px] font-mono-tabular backdrop-blur-sm pointer-events-none">
              {globalPageNumber} / {totalBookPages}
            </div>
          )}

          {/* Bottom Floating Page Flip Bar */}
          <div
            className={`absolute bottom-0 left-0 right-0 z-20 transition-all duration-200 bg-sheet/95 backdrop-blur-md border-t border-rule px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] space-y-2 ${
              fsControlsVisible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
          >
            {totalBookPages > 1 && (
              <input
                type="range"
                min={1}
                max={totalBookPages}
                value={globalPageNumber}
                onChange={(e) => jumpToGlobalPage(Number(e.target.value))}
                aria-label="Перейти на страницу книги"
                className="w-full accent-saffron cursor-pointer"
              />
            )}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isFirstOfBook}
                onClick={() => flipPage(-1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-full disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Назад
              </button>
              <span className="text-xs font-mono-tabular text-graphite">
                {globalPageNumber} / {totalBookPages}
              </span>
              <button
                type="button"
                disabled={isLastOfBook}
                onClick={() => flipPage(1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-full disabled:opacity-40 cursor-pointer"
              >
                Вперёд
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {fontZoomBadge !== null && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[130] px-4 py-2 rounded-full bg-black/80 text-white text-sm font-mono-tabular font-semibold backdrop-blur-md pointer-events-none shadow-lg">
          Шрифт {fontZoomBadge} px
        </div>
      )}
    </div>
  );
}
