import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, testConnection } from '../lib/firebase';
import { blobDelete, blobGet, blobKeys, blobSet, kvGet, kvSet } from '../lib/eternityStore';
import { BUILTIN_BOOKS } from '../data/eternityBooks';
import { BUILTIN_AUDIO_ITEMS } from '../data/eternityAudio';
import { BUILTIN_LAKSHMI_TEXTS } from '../data/lakshmiNarayana';
import { BUILTIN_HISTORY_ARTICLES } from '../data/prabhupadaHistory';
import { DuplicatePromptModal } from '../components/eternity/DuplicatePromptModal';
import {
  DUPLICATE_KIND_LABELS,
  findDuplicateMatch,
  type DuplicateDecision,
  type DuplicateFileKind,
  type DuplicatePromptState,
} from '../lib/duplicateCheck';
import { formatBytes } from '../lib/eternityStore';
import {
  getVedicThemeMeta,
  isVedicThemeId,
  VEDIC_THEME_STORAGE_KEY,
  type VedicThemeId,
} from '../lib/vedicThemes';
import type {
  AudioSection,
  DocumentItem,
  EternityAudioItem,
  EternityBackupBlobEntry,
  EternityBackupPayload,
  EternityBookVolume,
  EternityVideoItem,
  GalleryImageItem,
  HistoryArticle,
  LakshmiTextItem,
  ReadingPosition,
  SavedSearchEntry,
} from '../types/eternity';

const DEFAULT_GALLERY_IMAGES: GalleryImageItem[] = [
  {
    id: 'builtin-img-meadow',
    title: 'Шрила Прабхупада на утренней поляне',
    caption: 'Безмятежное размышление под сенью деревьев у лотосового пруда.',
    category: 'prabhupada',
    categoryLabel: 'Шрила Прабхупада',
    srcUrl: '/src/assets/images/prabhupada_meadow_welcome_1798741499233.jpg',
    hasLocalBlob: false,
    addedAtMs: 0,
  },
  {
    id: 'builtin-img-hero',
    title: 'Светильник и священное писание на рассвете',
    caption: 'Утреннее чтение «Бхагавад-гиты» и «Шримад-Бхагаватам» с туласи и цветами жасмина.',
    category: 'prabhupada',
    categoryLabel: 'Шрила Прабхупада',
    srcUrl: '/src/assets/images/hero_prabhupada_eternity_1798739827310.jpg',
    hasLocalBlob: false,
    addedAtMs: 1,
  },
  {
    id: 'builtin-img-books',
    title: 'Собрание томов ББТ',
    caption: 'Классические тома ведической литературы: от «Бхагавад-гиты» до всех песен «Шримад-Бхагаватам».',
    category: 'iskcon',
    categoryLabel: 'ИСККОН и книги',
    srcUrl: '/src/assets/images/books_bhagavatam_shelf_1798739828651.jpg',
    hasLocalBlob: false,
    addedAtMs: 2,
  },
  {
    id: 'builtin-img-audio',
    title: 'Фисгармония и караталы для киртана',
    caption: 'Традиционное звучание вечернего и утреннего бхаджана.',
    category: 'prabhupada',
    categoryLabel: 'Шрила Прабхупада',
    srcUrl: '/src/assets/images/audio_harmonium_tanpura_1798739826675.jpg',
    hasLocalBlob: false,
    addedAtMs: 3,
  },
  {
    id: 'builtin-img-lotus',
    title: 'Священный лотос Шри Лакшми-Нараяны',
    caption: 'Символ духовной чистоты, безмятежности и милости Вайкунтхи.',
    category: 'lakshmi',
    categoryLabel: 'Лакшми-Нараяна',
    srcUrl: '/src/assets/images/lakshmi_narayana_lotus_1798739827555.jpg',
    hasLocalBlob: false,
    addedAtMs: 4,
  },
  {
    id: 'builtin-img-courtyard',
    title: 'Двор храма на рассвете',
    caption: 'Тихая утренняя атмосфера дхамы и преемственности духовной культуры.',
    category: 'iskcon',
    categoryLabel: 'ИСККОН и храмы',
    srcUrl: '/src/assets/images/history_heritage_courtyard_1798739827985.jpg',
    hasLocalBlob: false,
    addedAtMs: 5,
  },
];

interface EternityContextValue {
  ready: boolean;
  user: User | null;
  isSigningIn: boolean;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;

  theme: 'light' | 'dark';
  toggleTheme: () => void;
  vedicTheme: VedicThemeId;
  setVedicTheme: (next: VedicThemeId) => void;

  books: EternityBookVolume[];
  audioItems: EternityAudioItem[];
  lakshmiTexts: LakshmiTextItem[];
  documents: DocumentItem[];
  images: GalleryImageItem[];
  videos: EternityVideoItem[];
  historyArticles: HistoryArticle[];
  searchHistory: SavedSearchEntry[];
  bookmarks: string[];
  readingProgress: Record<string, number>;
  readingPositions: Record<string, ReadingPosition>;

  // Audio player state & queue
  currentAudio: EternityAudioItem | null;
  audioQueue: EternityAudioItem[];
  audioQueueIdx: number;
  isPlaying: boolean;
  audioTime: number;
  audioDuration: number;
  playbackRate: number;
  playAudioItem: (item: EternityAudioItem, queue?: EternityAudioItem[]) => Promise<void>;
  playNextAudio: () => void;
  playPrevAudio: () => void;
  togglePlayPause: () => void;
  seekAudio: (sec: number) => void;
  setPlaybackRate: (rate: number) => void;
  closeAudioPlayer: () => void;

  // Batch import duplicate resolution helpers
  beginImportBatch: (totalFiles: number) => void;
  updateImportBatchRemaining: (remaining: number) => void;
  endImportBatch: () => { added: number; replaced: number; skipped: number };

  // Mutations
  addUserBook: (
    book: EternityBookVolume,
    pdfBlob?: Blob,
    options?: { skipDuplicateCheck?: boolean }
  ) => Promise<EternityBookVolume | null>;
  deleteUserBook: (bookId: string) => Promise<void>;
  setBookProgress: (bookId: string, pct: number) => Promise<void>;
  setBookPosition: (bookId: string, pos: ReadingPosition, totalChapters: number) => Promise<void>;
  toggleBookmark: (id: string) => Promise<void>;

  addUserAudioFile: (
    file: File,
    meta: { title: string; artistOrSpeaker: string; series: string; section: AudioSection; description: string }
  ) => Promise<EternityAudioItem | null>;
  addUserAudioUrl: (
    meta: { title: string; artistOrSpeaker: string; series: string; section: AudioSection; description: string; audioUrl: string }
  ) => Promise<EternityAudioItem>;
  deleteUserAudio: (audioId: string) => Promise<void>;

  addLakshmiText: (item: Omit<LakshmiTextItem, 'id' | 'isUserAdded' | 'addedAtMs'>) => Promise<void>;
  deleteLakshmiText: (id: string) => Promise<void>;

  addDocumentFile: (file: File, title: string, category: string, description: string) => Promise<DocumentItem | null>;
  updateDocumentText: (docId: string, extractedText: string) => Promise<void>;
  deleteDocument: (docId: string) => Promise<void>;

  addImageFile: (file: File, title: string, caption: string, category: GalleryImageItem['category']) => Promise<GalleryImageItem | null>;
  deleteImage: (imageId: string) => Promise<void>;

  addVideoFile: (file: File, meta?: { title?: string; category?: string; description?: string }) => Promise<EternityVideoItem | null>;
  addVideoUrl: (meta: { title: string; category?: string; description?: string; videoUrl: string; youtubeId?: string }) => Promise<EternityVideoItem>;
  deleteVideo: (videoId: string) => Promise<void>;

  addHistoryArticle: (item: Omit<HistoryArticle, 'id' | 'isUserAdded' | 'addedAtMs'>) => Promise<void>;
  deleteHistoryArticle: (id: string) => Promise<void>;

  recordSearchQuery: (query: string, hitsCount: number) => Promise<void>;
  togglePinSearch: (id: string) => Promise<void>;
  deleteSearchEntry: (id: string) => Promise<void>;
  clearSearchHistory: () => Promise<void>;

  // Updates (OTA, JSON & Full Offline ZIP Archive)
  buildBackupPayload: () => EternityBackupPayload;
  exportJsonBackup: () => void;
  importJsonBackup: (
    payload: EternityBackupPayload,
    restoredBlobKeys?: Set<string>
  ) => Promise<{ added: number }>;
  exportFullArchive: (onProgress?: (label: string) => void) => Promise<{ filesCount: number; totalBytes: number }>;
  importFullArchive: (
    file: File,
    onProgress?: (label: string) => void
  ) => Promise<{ added: number; filesRestored: number }>;
  checkForOtaUpdate: () => Promise<'updated' | 'up-to-date' | 'unavailable'>;
  syncCloudSnapshot: () => Promise<boolean>;
}

const EternityContext = createContext<EternityContextValue | null>(null);

const K_USER_BOOKS = 'et_user_books';
const K_USER_AUDIO = 'et_user_audio';
const K_USER_LAKSHMI = 'et_user_lakshmi';
const K_DOCS = 'et_documents';
const K_USER_IMAGES = 'et_user_images';
const K_USER_VIDEOS = 'et_user_videos';
const K_USER_HISTORY = 'et_user_history';
const K_SEARCH_HISTORY = 'et_search_history';
const K_BOOKMARKS = 'et_bookmarks';
const K_PROGRESS = 'et_progress';
const K_POSITIONS = 'et_reading_positions';

const SECTION_LABELS: Record<AudioSection, string> = {
  music: 'Киртан',
  kirtan: 'Киртан',
  lectures: 'Лекции',
  lndas: 'Лекции · Л.Н. Дас',
  lakshmi: 'Мантры',
  user: 'Моя музыка',
};

const IMG_CAT_LABELS: Record<GalleryImageItem['category'], string> = {
  prabhupada: 'Шрила Прабхупада',
  lakshmi: 'Лакшми-Нараяна',
  iskcon: 'ИСККОН и храмы',
  personal: 'Личные',
};

export function EternityProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [vedicTheme, setVedicThemeState] = useState<VedicThemeId>(() => {
    try {
      const saved = localStorage.getItem(VEDIC_THEME_STORAGE_KEY);
      if (isVedicThemeId(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'prabhupada';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const savedVt = localStorage.getItem(VEDIC_THEME_STORAGE_KEY);
      if (savedVt === 'vrindavan') return 'dark';
      const saved = localStorage.getItem('et_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  useEffect(() => {
    const isDark = vedicTheme === 'vrindavan' || theme === 'dark';
    document.documentElement.setAttribute('data-vedic-theme', vedicTheme);
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(VEDIC_THEME_STORAGE_KEY, vedicTheme);
      localStorage.setItem('et_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const tm = getVedicThemeMeta(vedicTheme);
      meta.setAttribute('content', isDark ? tm.metaColorDark : tm.metaColorLight);
    }
  }, [theme, vedicTheme]);

  const setVedicTheme = useCallback((next: VedicThemeId) => {
    setVedicThemeState(next);
    const meta = getVedicThemeMeta(next);
    setTheme(meta.defaultMode);
  }, []);

  const toggleTheme = useCallback(() => {
    if (vedicTheme === 'vrindavan') {
      // Switching out of night-only Vrindavan restores warm Prabhupada light mode
      setVedicThemeState('prabhupada');
      setTheme('light');
      return;
    }
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, [vedicTheme]);

  const [userBooks, setUserBooks] = useState<EternityBookVolume[]>([]);
  const [userAudio, setUserAudio] = useState<EternityAudioItem[]>([]);
  const [userLakshmiTexts, setUserLakshmiTexts] = useState<LakshmiTextItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [userImages, setUserImages] = useState<GalleryImageItem[]>([]);
  const [videos, setVideos] = useState<EternityVideoItem[]>([]);
  const [userHistory, setUserHistory] = useState<HistoryArticle[]>([]);
  const [searchHistory, setSearchHistory] = useState<SavedSearchEntry[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [readingProgress, setReadingProgress] = useState<Record<string, number>>({});
  const [readingPositions, setReadingPositions] = useState<Record<string, ReadingPosition>>({});

  // Live refs so sequential batch/folder uploads always detect newly added duplicates immediately
  const userBooksRef = useRef<EternityBookVolume[]>([]);
  const userAudioRef = useRef<EternityAudioItem[]>([]);
  const documentsRef = useRef<DocumentItem[]>([]);
  const userImagesRef = useRef<GalleryImageItem[]>([]);
  const videosRef = useRef<EternityVideoItem[]>([]);
  userBooksRef.current = userBooks;
  userAudioRef.current = userAudio;
  documentsRef.current = documents;
  userImagesRef.current = userImages;
  videosRef.current = videos;

  // Global duplicate prompt modal & batch import tracking
  const [duplicatePrompt, setDuplicatePrompt] = useState<DuplicatePromptState | null>(null);
  const duplicateResolverRef = useRef<((decision: DuplicateDecision) => void) | null>(null);
  const batchModeRef = useRef<'none' | 'ask' | 'replace_all' | 'skip_all'>('none');
  const batchRemainingRef = useRef<number>(0);
  const batchStatsRef = useRef<{ added: number; replaced: number; skipped: number }>({
    added: 0,
    replaced: 0,
    skipped: 0,
  });

  const beginImportBatch = useCallback((totalFiles: number) => {
    batchModeRef.current = totalFiles > 1 ? 'ask' : 'none';
    batchRemainingRef.current = Math.max(0, totalFiles - 1);
    batchStatsRef.current = { added: 0, replaced: 0, skipped: 0 };
  }, []);

  const updateImportBatchRemaining = useCallback((remaining: number) => {
    batchRemainingRef.current = Math.max(0, remaining);
  }, []);

  const endImportBatch = useCallback(() => {
    batchModeRef.current = 'none';
    batchRemainingRef.current = 0;
    const stats = { ...batchStatsRef.current };
    batchStatsRef.current = { added: 0, replaced: 0, skipped: 0 };
    return stats;
  }, []);

  const handleResolveDuplicate = useCallback((decision: DuplicateDecision) => {
    setDuplicatePrompt(null);
    if (decision === 'replace_all') batchModeRef.current = 'replace_all';
    if (decision === 'skip_all') batchModeRef.current = 'skip_all';
    const resolver = duplicateResolverRef.current;
    duplicateResolverRef.current = null;
    resolver?.(decision);
  }, []);

  const askDuplicateAction = useCallback(
    async (info: {
      kind: DuplicateFileKind;
      existingId: string;
      existingTitle: string;
      existingFileName?: string;
      existingMeta: string;
      incomingTitle: string;
      incomingFileName?: string;
      incomingSizeBytes?: number;
    }): Promise<'replace' | 'skip'> => {
      if (batchModeRef.current === 'replace_all') return 'replace';
      if (batchModeRef.current === 'skip_all') return 'skip';

      return await new Promise<'replace' | 'skip'>((resolve) => {
        duplicateResolverRef.current = (decision) => {
          resolve(decision === 'replace' || decision === 'replace_all' ? 'replace' : 'skip');
        };
        setDuplicatePrompt({
          ...info,
          kindLabel: DUPLICATE_KIND_LABELS[info.kind],
          isBatch: batchModeRef.current === 'ask',
          remainingInBatch: batchRemainingRef.current,
        });
      });
    },
    []
  );

  // Audio playback state & playlist queue
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentBlobUrlRef = useRef<string | null>(null);
  const audioQueueRef = useRef<EternityAudioItem[]>([]);
  const audioQueueIdxRef = useRef<number>(-1);
  const playAudioItemRef = useRef<((item: EternityAudioItem, queue?: EternityAudioItem[]) => Promise<void>) | null>(null);
  const [currentAudio, setCurrentAudio] = useState<EternityAudioItem | null>(null);
  const [audioQueue, setAudioQueue] = useState<EternityAudioItem[]>([]);
  const [audioQueueIdx, setAudioQueueIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return unsub;
  }, []);

  // Load offline state from IndexedDB
  useEffect(() => {
    const loadAll = async () => {
      const [ub, ua, ul, docs, ui, uv, uh, sh, bm, prog, pos] = await Promise.all([
        kvGet<EternityBookVolume[]>(K_USER_BOOKS),
        kvGet<EternityAudioItem[]>(K_USER_AUDIO),
        kvGet<LakshmiTextItem[]>(K_USER_LAKSHMI),
        kvGet<DocumentItem[]>(K_DOCS),
        kvGet<GalleryImageItem[]>(K_USER_IMAGES),
        kvGet<EternityVideoItem[]>(K_USER_VIDEOS),
        kvGet<HistoryArticle[]>(K_USER_HISTORY),
        kvGet<SavedSearchEntry[]>(K_SEARCH_HISTORY),
        kvGet<string[]>(K_BOOKMARKS),
        kvGet<Record<string, number>>(K_PROGRESS),
        kvGet<Record<string, ReadingPosition>>(K_POSITIONS),
      ]);

      if (Array.isArray(ub)) setUserBooks(ub);
      if (Array.isArray(ua)) setUserAudio(ua);
      if (Array.isArray(ul)) setUserLakshmiTexts(ul);
      if (Array.isArray(docs)) setDocuments(docs);
      if (Array.isArray(ui)) setUserImages(ui);
      if (Array.isArray(uv)) setVideos(uv);
      if (Array.isArray(uh)) setUserHistory(uh);
      if (Array.isArray(sh)) setSearchHistory(sh);
      if (Array.isArray(bm)) setBookmarks(bm);
      if (prog && typeof prog === 'object') setReadingProgress(prog);
      if (pos && typeof pos === 'object') setReadingPositions(pos);
      setReady(true);
    };
    void loadAll();
  }, []);

  // Create persistent audio element once
  useEffect(() => {
    const el = new Audio();
    el.preload = 'metadata';
    audioRef.current = el;

    const onTime = () => setAudioTime(el.currentTime || 0);
    const onDur = () => setAudioDuration(el.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      const q = audioQueueRef.current;
      const idx = audioQueueIdxRef.current;
      if (q.length > 1 && idx >= 0 && idx + 1 < q.length) {
        const nextItem = q[idx + 1];
        if (playAudioItemRef.current) {
          void playAudioItemRef.current(nextItem, q);
          return;
        }
      }
      setIsPlaying(false);
    };

    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onDur);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);

    return () => {
      el.pause();
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onDur);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      if (currentBlobUrlRef.current) URL.revokeObjectURL(currentBlobUrlRef.current);
    };
  }, []);

  const books = useMemo(
    () =>
      [...BUILTIN_BOOKS, ...userBooks].map((b) => ({
        ...b,
        progressPercent: readingProgress[b.id] ?? b.progressPercent ?? 0,
      })),
    [userBooks, readingProgress]
  );

  const audioItems = useMemo(
    () => [...userAudio, ...BUILTIN_AUDIO_ITEMS],
    [userAudio]
  );

  const lakshmiTexts = useMemo(
    () => [...userLakshmiTexts, ...BUILTIN_LAKSHMI_TEXTS],
    [userLakshmiTexts]
  );

  const images = useMemo(
    () => [...userImages, ...DEFAULT_GALLERY_IMAGES],
    [userImages]
  );

  const historyArticles = useMemo(
    () => [...BUILTIN_HISTORY_ARTICLES, ...userHistory],
    [userHistory]
  );

  const signIn = useCallback(async () => {
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  // Audio controls with continuous column queue playback
  const playAudioItem = useCallback(async (item: EternityAudioItem, queue?: EternityAudioItem[]) => {
    const el = audioRef.current;
    if (!el) return;

    if (currentBlobUrlRef.current) {
      URL.revokeObjectURL(currentBlobUrlRef.current);
      currentBlobUrlRef.current = null;
    }

    let src = item.audioUrl || '';
    if (item.hasLocalBlob) {
      const blob = await blobGet(`audio:${item.id}`);
      if (blob) {
        src = URL.createObjectURL(blob);
        currentBlobUrlRef.current = src;
      }
    }

    if (!src) return;

    if (queue && queue.length > 0) {
      const playableQueue = queue.filter((q) => Boolean(q.hasLocalBlob || q.audioUrl));
      const nextIdx = playableQueue.findIndex((q) => q.id === item.id);
      audioQueueRef.current = playableQueue;
      audioQueueIdxRef.current = nextIdx;
      setAudioQueue(playableQueue);
      setAudioQueueIdx(nextIdx);
    } else {
      const existingIdx = audioQueueRef.current.findIndex((q) => q.id === item.id);
      if (existingIdx >= 0) {
        audioQueueIdxRef.current = existingIdx;
        setAudioQueueIdx(existingIdx);
      } else {
        audioQueueRef.current = [item];
        audioQueueIdxRef.current = 0;
        setAudioQueue([item]);
        setAudioQueueIdx(0);
      }
    }

    setCurrentAudio(item);
    el.src = src;
    el.playbackRate = playbackRate;
    setAudioTime(0);
    try {
      await el.play();
    } catch {
      setIsPlaying(false);
    }
  }, [playbackRate]);

  useEffect(() => {
    playAudioItemRef.current = playAudioItem;
  }, [playAudioItem]);

  const playNextAudio = useCallback(() => {
    const q = audioQueueRef.current;
    const idx = audioQueueIdxRef.current;
    if (q.length <= 1 || idx < 0) return;
    const nextIdx = (idx + 1) % q.length;
    void playAudioItem(q[nextIdx], q);
  }, [playAudioItem]);

  const playPrevAudio = useCallback(() => {
    const q = audioQueueRef.current;
    const idx = audioQueueIdxRef.current;
    if (q.length <= 1 || idx < 0) return;
    const prevIdx = (idx - 1 + q.length) % q.length;
    void playAudioItem(q[prevIdx], q);
  }, [playAudioItem]);

  const togglePlayPause = useCallback(() => {
    const el = audioRef.current;
    if (!el || !currentAudio) return;
    if (el.paused) {
      void el.play();
    } else {
      el.pause();
    }
  }, [currentAudio]);

  const seekAudio = useCallback((sec: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(sec, el.duration || sec));
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, []);

  const closeAudioPlayer = useCallback(() => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    if (currentBlobUrlRef.current) {
      URL.revokeObjectURL(currentBlobUrlRef.current);
      currentBlobUrlRef.current = null;
    }
    setCurrentAudio(null);
    setIsPlaying(false);
    setAudioTime(0);
    setAudioDuration(0);
  }, []);

  // Books
  const addUserBook = useCallback(
    async (
      book: EternityBookVolume,
      pdfBlob?: Blob,
      options?: { skipDuplicateCheck?: boolean }
    ): Promise<EternityBookVolume | null> => {
      const existingById = userBooksRef.current.find((b) => b.id === book.id);
      let targetId = book.id;
      let isReplace = false;

      if (!options?.skipDuplicateCheck && !existingById) {
        const dup = findDuplicateMatch(
          userBooksRef.current.map((b) => ({
            id: b.id,
            title: b.title,
            fileName: b.fileName,
            meta: `${b.categoryLabel} · ${b.volumeBadge}`,
          })),
          book.fileName,
          book.title
        );
        if (dup) {
          const action = await askDuplicateAction({
            kind: 'book',
            existingId: dup.id,
            existingTitle: dup.title,
            existingFileName: dup.fileName,
            existingMeta: dup.meta,
            incomingTitle: book.title,
            incomingFileName: book.fileName,
            incomingSizeBytes: pdfBlob?.size,
          });
          if (action === 'skip') {
            batchStatsRef.current.skipped += 1;
            return null;
          }
          targetId = dup.id;
          isReplace = true;
        }
      }

      const finalBook: EternityBookVolume = { ...book, id: targetId };
      if (pdfBlob) await blobSet(`book:${targetId}`, pdfBlob);

      const nextList = [finalBook, ...userBooksRef.current.filter((b) => b.id !== targetId)];
      userBooksRef.current = nextList;
      setUserBooks(nextList);
      void kvSet(K_USER_BOOKS, nextList);

      if (!existingById && !options?.skipDuplicateCheck) {
        if (isReplace) batchStatsRef.current.replaced += 1;
        else batchStatsRef.current.added += 1;
      }
      return finalBook;
    },
    [askDuplicateAction]
  );

  const deleteUserBook = useCallback(async (bookId: string) => {
    await blobDelete(`book:${bookId}`);
    setUserBooks((prev) => {
      const next = prev.filter((b) => b.id !== bookId);
      void kvSet(K_USER_BOOKS, next);
      return next;
    });
  }, []);

  const setBookProgress = useCallback(async (bookId: string, pct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    setReadingProgress((prev) => {
      const next = { ...prev, [bookId]: clamped };
      void kvSet(K_PROGRESS, next);
      return next;
    });
  }, []);

  const setBookPosition = useCallback(
    async (bookId: string, pos: ReadingPosition, totalChapters: number) => {
      setReadingPositions((prev) => {
        const cur = prev[bookId];
        if (cur && cur.chapterIdx === pos.chapterIdx && cur.pageIdx === pos.pageIdx) {
          return prev;
        }
        const next = { ...prev, [bookId]: pos };
        void kvSet(K_POSITIONS, next);
        return next;
      });
      const pct = Math.max(1, Math.min(100, Math.round(((pos.chapterIdx + 1) / Math.max(1, totalChapters)) * 100)));
      setReadingProgress((prev) => {
        if (prev[bookId] === pct) return prev;
        const next = { ...prev, [bookId]: pct };
        void kvSet(K_PROGRESS, next);
        return next;
      });
    },
    []
  );

  const toggleBookmark = useCallback(async (id: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      void kvSet(K_BOOKMARKS, next);
      return next;
    });
  }, []);

  // Audio uploads
  const addUserAudioFile = useCallback(
    async (
      file: File,
      meta: { title: string; artistOrSpeaker: string; series: string; section: AudioSection; description: string }
    ): Promise<EternityAudioItem | null> => {
      const incomingTitle = meta.title.trim() || file.name.replace(/\.[^.]+$/, '');
      const dup = findDuplicateMatch(
        userAudioRef.current.map((a) => ({
          id: a.id,
          title: a.title,
          fileName: a.fileName,
          meta: `${a.sectionLabel} · ${a.series} · ${a.durationLabel}`,
        })),
        file.name,
        incomingTitle
      );

      let targetId = `uaudio-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let isReplace = false;

      if (dup) {
        const action = await askDuplicateAction({
          kind: 'audio',
          existingId: dup.id,
          existingTitle: dup.title,
          existingFileName: dup.fileName,
          existingMeta: dup.meta,
          incomingTitle,
          incomingFileName: file.name,
          incomingSizeBytes: file.size,
        });
        if (action === 'skip') {
          batchStatsRef.current.skipped += 1;
          return null;
        }
        targetId = dup.id;
        isReplace = true;
      }

      if (isReplace && currentAudio?.id === targetId) {
        closeAudioPlayer();
      }

      await blobSet(`audio:${targetId}`, file);
      const item: EternityAudioItem = {
        id: targetId,
        section: meta.section,
        sectionLabel: SECTION_LABELS[meta.section],
        title: incomingTitle,
        artistOrSpeaker: meta.artistOrSpeaker.trim() || 'Шрила Прабхупада',
        series: meta.series.trim() || 'Личный архив MP3',
        durationLabel: `${(file.size / (1024 * 1024)).toFixed(1)} МБ`,
        description: meta.description.trim() || 'Аудиофайл сохранён офлайн на устройстве.',
        hasLocalBlob: true,
        fileName: file.name,
        isUserAdded: true,
        addedAtMs: Date.now(),
      };
      const nextList = [item, ...userAudioRef.current.filter((a) => a.id !== targetId)];
      userAudioRef.current = nextList;
      setUserAudio(nextList);
      void kvSet(K_USER_AUDIO, nextList);

      if (isReplace) batchStatsRef.current.replaced += 1;
      else batchStatsRef.current.added += 1;
      return item;
    },
    [askDuplicateAction, currentAudio, closeAudioPlayer]
  );

  const addUserAudioUrl = useCallback(
    async (meta: {
      title: string;
      artistOrSpeaker: string;
      series: string;
      section: AudioSection;
      description: string;
      audioUrl: string;
    }): Promise<EternityAudioItem> => {
      const id = `uaudio-url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: EternityAudioItem = {
        id,
        section: meta.section,
        sectionLabel: SECTION_LABELS[meta.section],
        title: meta.title.trim(),
        artistOrSpeaker: meta.artistOrSpeaker.trim() || 'Шрила Прабхупада',
        series: meta.series.trim() || 'Прямая ссылка',
        durationLabel: 'MP3-ссылка',
        description: meta.description.trim() || 'Добавлено вручную по прямой аудио-ссылке.',
        audioUrl: meta.audioUrl.trim(),
        hasLocalBlob: false,
        isUserAdded: true,
        addedAtMs: Date.now(),
      };
      setUserAudio((prev) => {
        const next = [item, ...prev];
        void kvSet(K_USER_AUDIO, next);
        return next;
      });
      return item;
    },
    []
  );

  const deleteUserAudio = useCallback(
    async (audioId: string) => {
      await blobDelete(`audio:${audioId}`);
      if (currentAudio?.id === audioId) closeAudioPlayer();
      setUserAudio((prev) => {
        const next = prev.filter((a) => a.id !== audioId);
        void kvSet(K_USER_AUDIO, next);
        return next;
      });
    },
    [currentAudio, closeAudioPlayer]
  );

  // Lakshmi-Narayana texts
  const addLakshmiText = useCallback(
    async (item: Omit<LakshmiTextItem, 'id' | 'isUserAdded' | 'addedAtMs'>) => {
      const full: LakshmiTextItem = {
        ...item,
        id: `uln-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isUserAdded: true,
        addedAtMs: Date.now(),
      };
      setUserLakshmiTexts((prev) => {
        const next = [full, ...prev];
        void kvSet(K_USER_LAKSHMI, next);
        return next;
      });
    },
    []
  );

  const deleteLakshmiText = useCallback(async (id: string) => {
    setUserLakshmiTexts((prev) => {
      const next = prev.filter((x) => x.id !== id);
      void kvSet(K_USER_LAKSHMI, next);
      return next;
    });
  }, []);

  // Documents
  const addDocumentFile = useCallback(
    async (file: File, title: string, category: string, description: string): Promise<DocumentItem | null> => {
      const incomingTitle = title.trim() || file.name;
      const dup = findDuplicateMatch(
        documentsRef.current.map((d) => ({
          id: d.id,
          title: d.title,
          fileName: d.fileName,
          meta: `${d.fileFormat} · ${formatBytes(d.fileSizeBytes)} · ${d.category}`,
        })),
        file.name,
        incomingTitle
      );

      let targetId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let isReplace = false;

      if (dup) {
        const action = await askDuplicateAction({
          kind: 'doc',
          existingId: dup.id,
          existingTitle: dup.title,
          existingFileName: dup.fileName,
          existingMeta: dup.meta,
          incomingTitle,
          incomingFileName: file.name,
          incomingSizeBytes: file.size,
        });
        if (action === 'skip') {
          batchStatsRef.current.skipped += 1;
          return null;
        }
        targetId = dup.id;
        isReplace = true;
      }

      await blobSet(`doc:${targetId}`, file);
      const ext = file.name.includes('.') ? file.name.split('.').pop()?.toUpperCase() || 'FILE' : 'FILE';
      let extractedText = '';
      if (file.type.startsWith('text/') || /\.(txt|md|json|csv|html?)$/i.test(file.name)) {
        try {
          extractedText = (await file.text()).slice(0, 60000);
        } catch {
          extractedText = '';
        }
      }
      const item: DocumentItem = {
        id: targetId,
        title: incomingTitle,
        category: category.trim() || 'Общие документы',
        description: description.trim() || 'Документ сохранён офлайн на устройстве.',
        fileName: file.name,
        fileFormat: ext,
        mimeType: file.type || 'application/octet-stream',
        fileSizeBytes: file.size,
        extractedText,
        hasLocalBlob: true,
        addedAtLabel: new Date().toLocaleDateString('ru-RU', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
        addedAtMs: Date.now(),
      };
      const nextList = [item, ...documentsRef.current.filter((d) => d.id !== targetId)];
      documentsRef.current = nextList;
      setDocuments(nextList);
      void kvSet(K_DOCS, nextList);

      if (isReplace) batchStatsRef.current.replaced += 1;
      else batchStatsRef.current.added += 1;
      return item;
    },
    [askDuplicateAction]
  );

  const updateDocumentText = useCallback(async (docId: string, extractedText: string) => {
    setDocuments((prev) => {
      const next = prev.map((d) =>
        d.id === docId ? { ...d, extractedText: extractedText.slice(0, 60000) } : d
      );
      void kvSet(K_DOCS, next);
      return next;
    });
  }, []);

  const deleteDocument = useCallback(async (docId: string) => {
    await blobDelete(`doc:${docId}`);
    setDocuments((prev) => {
      const next = prev.filter((d) => d.id !== docId);
      void kvSet(K_DOCS, next);
      return next;
    });
  }, []);

  // Images
  const addImageFile = useCallback(
    async (
      file: File,
      title: string,
      caption: string,
      category: GalleryImageItem['category']
    ): Promise<GalleryImageItem | null> => {
      const incomingTitle = title.trim() || file.name.replace(/\.[^.]+$/, '');
      const dup = findDuplicateMatch(
        userImagesRef.current.map((im) => ({
          id: im.id,
          title: im.title,
          fileName: im.fileName,
          meta: im.categoryLabel,
        })),
        file.name,
        incomingTitle
      );

      let targetId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let isReplace = false;

      if (dup) {
        const action = await askDuplicateAction({
          kind: 'image',
          existingId: dup.id,
          existingTitle: dup.title,
          existingFileName: dup.fileName,
          existingMeta: dup.meta,
          incomingTitle,
          incomingFileName: file.name,
          incomingSizeBytes: file.size,
        });
        if (action === 'skip') {
          batchStatsRef.current.skipped += 1;
          return null;
        }
        targetId = dup.id;
        isReplace = true;
      }

      await blobSet(`img:${targetId}`, file);
      const item: GalleryImageItem = {
        id: targetId,
        title: incomingTitle,
        caption: caption.trim(),
        category,
        categoryLabel: IMG_CAT_LABELS[category],
        hasLocalBlob: true,
        fileName: file.name,
        isUserAdded: true,
        addedAtMs: Date.now(),
      };
      const nextList = [item, ...userImagesRef.current.filter((im) => im.id !== targetId)];
      userImagesRef.current = nextList;
      setUserImages(nextList);
      void kvSet(K_USER_IMAGES, nextList);

      if (isReplace) batchStatsRef.current.replaced += 1;
      else batchStatsRef.current.added += 1;
      return item;
    },
    [askDuplicateAction]
  );

  const deleteImage = useCallback(async (imageId: string) => {
    await blobDelete(`img:${imageId}`);
    setUserImages((prev) => {
      const next = prev.filter((x) => x.id !== imageId);
      void kvSet(K_USER_IMAGES, next);
      return next;
    });
  }, []);

  // Videos (offline blobs or YouTube / direct video links)
  const addVideoFile = useCallback(
    async (
      file: File,
      meta?: { title?: string; category?: string; description?: string }
    ): Promise<EternityVideoItem | null> => {
      const incomingTitle = meta?.title?.trim() || file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
      const dup = findDuplicateMatch(
        videosRef.current.map((v) => ({
          id: v.id,
          title: v.title,
          fileName: v.fileName,
          meta: `${v.category}${v.fileSizeBytes ? ` · ${formatBytes(v.fileSizeBytes)}` : ''}`,
        })),
        file.name,
        incomingTitle
      );

      let targetId = `uvideo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let isReplace = false;

      if (dup) {
        const action = await askDuplicateAction({
          kind: 'video',
          existingId: dup.id,
          existingTitle: dup.title,
          existingFileName: dup.fileName,
          existingMeta: dup.meta,
          incomingTitle,
          incomingFileName: file.name,
          incomingSizeBytes: file.size,
        });
        if (action === 'skip') {
          batchStatsRef.current.skipped += 1;
          return null;
        }
        targetId = dup.id;
        isReplace = true;
      }

      await blobSet(`video:${targetId}`, file);
      const item: EternityVideoItem = {
        id: targetId,
        title: incomingTitle,
        category: meta?.category?.trim() || 'Мои видео',
        description: meta?.description?.trim() || 'Видеофайл сохранён офлайн на устройстве.',
        fileName: file.name,
        fileSizeBytes: file.size,
        mimeType: file.type || 'video/mp4',
        hasLocalBlob: true,
        addedAtMs: Date.now(),
      };
      const nextList = [item, ...videosRef.current.filter((v) => v.id !== targetId)];
      videosRef.current = nextList;
      setVideos(nextList);
      void kvSet(K_USER_VIDEOS, nextList);

      if (isReplace) batchStatsRef.current.replaced += 1;
      else batchStatsRef.current.added += 1;
      return item;
    },
    [askDuplicateAction]
  );

  const addVideoUrl = useCallback(
    async (meta: {
      title: string;
      category?: string;
      description?: string;
      videoUrl: string;
      youtubeId?: string;
    }): Promise<EternityVideoItem> => {
      const id = `uvideo-url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: EternityVideoItem = {
        id,
        title: meta.title.trim() || 'Видео',
        category: meta.category?.trim() || 'Видеоссылка',
        description: meta.description?.trim() || 'Добавлено по ссылке в раздел «Видео».',
        hasLocalBlob: false,
        videoUrl: meta.videoUrl.trim(),
        youtubeId: meta.youtubeId,
        addedAtMs: Date.now(),
      };
      setVideos((prev) => {
        const next = [item, ...prev];
        void kvSet(K_USER_VIDEOS, next);
        return next;
      });
      return item;
    },
    []
  );

  const deleteVideo = useCallback(async (videoId: string) => {
    await blobDelete(`video:${videoId}`);
    setVideos((prev) => {
      const next = prev.filter((v) => v.id !== videoId);
      void kvSet(K_USER_VIDEOS, next);
      return next;
    });
  }, []);

  // History articles
  const addHistoryArticle = useCallback(
    async (item: Omit<HistoryArticle, 'id' | 'isUserAdded' | 'addedAtMs'>) => {
      const full: HistoryArticle = {
        ...item,
        id: `uhist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isUserAdded: true,
        addedAtMs: Date.now(),
      };
      setUserHistory((prev) => {
        const next = [...prev, full];
        void kvSet(K_USER_HISTORY, next);
        return next;
      });
    },
    []
  );

  const deleteHistoryArticle = useCallback(async (id: string) => {
    setUserHistory((prev) => {
      const next = prev.filter((x) => x.id !== id);
      void kvSet(K_USER_HISTORY, next);
      return next;
    });
  }, []);

  // Search history (every search saved!)
  const recordSearchQuery = useCallback(async (rawQuery: string, hitsCount: number) => {
    const q = rawQuery.trim();
    if (!q || q.length < 2) return;
    setSearchHistory((prev) => {
      const existing = prev.find((e) => e.query.toLowerCase() === q.toLowerCase());
      const entry: SavedSearchEntry = {
        id: existing?.id || `srch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        query: q,
        hitsCount,
        timestampMs: Date.now(),
        dateLabel: new Date().toLocaleString('ru-RU', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        pinned: existing?.pinned || false,
      };
      const rest = prev.filter((e) => e.query.toLowerCase() !== q.toLowerCase());
      const next = [entry, ...rest].slice(0, 120);
      void kvSet(K_SEARCH_HISTORY, next);
      return next;
    });
  }, []);

  const togglePinSearch = useCallback(async (id: string) => {
    setSearchHistory((prev) => {
      const next = prev
        .map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e))
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.timestampMs - a.timestampMs);
      void kvSet(K_SEARCH_HISTORY, next);
      return next;
    });
  }, []);

  const deleteSearchEntry = useCallback(async (id: string) => {
    setSearchHistory((prev) => {
      const next = prev.filter((e) => e.id !== id);
      void kvSet(K_SEARCH_HISTORY, next);
      return next;
    });
  }, []);

  const clearSearchHistory = useCallback(async () => {
    setSearchHistory((prev) => {
      const kept = prev.filter((e) => e.pinned);
      void kvSet(K_SEARCH_HISTORY, kept);
      return kept;
    });
  }, []);

  // Backup / JSON Update & Full Offline ZIP Archive
  const buildBackupPayload = useCallback((): EternityBackupPayload => {
    return {
      app: 'srila-prabhupada-eternity',
      version: 2,
      exportedAt: new Date().toISOString(),
      userBooks,
      userAudioMeta: userAudio.map((a) => ({ ...a, hasLocalBlob: false })),
      userLakshmiTexts,
      userDocumentsMeta: documents.map((d) => ({ ...d, hasLocalBlob: false })),
      userImagesMeta: userImages.map((im) => ({ ...im, hasLocalBlob: false })),
      userVideosMeta: videos.map((v) => ({ ...v, hasLocalBlob: false })),
      userHistoryArticles: userHistory,
      searchHistory,
      bookmarks,
      readingProgress,
      readingPositions,
    };
  }, [
    userBooks,
    userAudio,
    userLakshmiTexts,
    documents,
    userImages,
    videos,
    userHistory,
    searchHistory,
    bookmarks,
    readingProgress,
    readingPositions,
  ]);

  const shareOrDownloadBlob = async (blob: Blob, filename: string, title: string, text: string) => {
    const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title,
          text,
        });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const exportJsonBackup = useCallback(async () => {
    const payload = buildBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    await shareOrDownloadBlob(
      blob,
      `prabhupada-eternity-update-${new Date().toISOString().slice(0, 10)}.json`,
      'Резервная копия (JSON)',
      'Шрила Прабхупада Вечность: закладки, история и настройки'
    );
  }, [buildBackupPayload]);

  const importJsonBackup = useCallback(
    async (
      payload: EternityBackupPayload,
      restoredBlobKeys?: Set<string>
    ): Promise<{ added: number }> => {
      let added = 0;
      const hasBlob = (key: string) => Boolean(restoredBlobKeys && restoredBlobKeys.has(key));

      const mergeById = <T extends { id: string }>(current: T[], incoming?: T[]): T[] => {
        if (!Array.isArray(incoming) || incoming.length === 0) return current;
        const map = new Map<string, T>();
        for (const item of current) map.set(item.id, item);
        for (const item of incoming) {
          if (item && typeof item.id === 'string') {
            if (!map.has(item.id)) added += 1;
            map.set(item.id, item);
          }
        }
        return Array.from(map.values());
      };

      if (Array.isArray(payload.userBooks)) {
        setUserBooks((prev) => {
          const normalized = payload.userBooks.map((b) => {
            const existing = prev.find((p) => p.id === b.id);
            const hasLocal = hasBlob(`book:${b.id}`) || Boolean(existing?.hasLocalBlob);
            return b.fileFormat === 'pdf' ? { ...b, hasLocalBlob: hasLocal } : b;
          });
          const next = mergeById(prev, normalized);
          void kvSet(K_USER_BOOKS, next);
          return next;
        });
      }

      if (Array.isArray(payload.userAudioMeta)) {
        setUserAudio((prev) => {
          const incomingFiltered = payload.userAudioMeta
            .map((a) => {
              const existing = prev.find((p) => p.id === a.id);
              const localAvailable = hasBlob(`audio:${a.id}`) || Boolean(existing?.hasLocalBlob);
              return { ...a, hasLocalBlob: localAvailable };
            })
            .filter((a) => Boolean(a.hasLocalBlob || a.audioUrl || a.sourcePageUrl));
          const next = mergeById(prev, incomingFiltered);
          void kvSet(K_USER_AUDIO, next);
          return next;
        });
      }

      if (Array.isArray(payload.userDocumentsMeta)) {
        setDocuments((prev) => {
          const incomingFiltered = payload.userDocumentsMeta
            .map((d) => {
              const existing = prev.find((p) => p.id === d.id);
              const localAvailable = hasBlob(`doc:${d.id}`) || Boolean(existing?.hasLocalBlob);
              return { ...d, hasLocalBlob: localAvailable };
            })
            .filter((d) => Boolean(d.hasLocalBlob || d.extractedText));
          const next = mergeById(prev, incomingFiltered);
          void kvSet(K_DOCS, next);
          return next;
        });
      }

      if (Array.isArray(payload.userImagesMeta)) {
        setUserImages((prev) => {
          const incomingFiltered = payload.userImagesMeta
            .map((im) => {
              const existing = prev.find((p) => p.id === im.id);
              const localAvailable = hasBlob(`img:${im.id}`) || Boolean(existing?.hasLocalBlob);
              return { ...im, hasLocalBlob: localAvailable };
            })
            .filter((im) => Boolean(im.hasLocalBlob || im.srcUrl));
          const next = mergeById(prev, incomingFiltered);
          void kvSet(K_USER_IMAGES, next);
          return next;
        });
      }

      if (Array.isArray(payload.userVideosMeta)) {
        setVideos((prev) => {
          const incomingFiltered = payload.userVideosMeta!
            .map((v) => {
              const existing = prev.find((p) => p.id === v.id);
              const localAvailable = hasBlob(`video:${v.id}`) || Boolean(existing?.hasLocalBlob);
              return { ...v, hasLocalBlob: localAvailable };
            })
            .filter((v) => Boolean(v.hasLocalBlob || v.videoUrl || v.youtubeId));
          const next = mergeById(prev, incomingFiltered);
          void kvSet(K_USER_VIDEOS, next);
          return next;
        });
      }

      if (Array.isArray(payload.userLakshmiTexts)) {
        setUserLakshmiTexts((prev) => {
          const next = mergeById(prev, payload.userLakshmiTexts);
          void kvSet(K_USER_LAKSHMI, next);
          return next;
        });
      }

      if (Array.isArray(payload.userHistoryArticles)) {
        setUserHistory((prev) => {
          const next = mergeById(prev, payload.userHistoryArticles);
          void kvSet(K_USER_HISTORY, next);
          return next;
        });
      }

      if (Array.isArray(payload.searchHistory)) {
        setSearchHistory((prev) => {
          const next = mergeById(prev, payload.searchHistory)
            .sort((a, b) => b.timestampMs - a.timestampMs)
            .slice(0, 120);
          void kvSet(K_SEARCH_HISTORY, next);
          return next;
        });
      }

      if (Array.isArray(payload.bookmarks)) {
        setBookmarks((prev) => {
          const next = Array.from(new Set([...prev, ...payload.bookmarks]));
          void kvSet(K_BOOKMARKS, next);
          return next;
        });
      }

      if (payload.readingProgress && typeof payload.readingProgress === 'object') {
        setReadingProgress((prev) => {
          const next = { ...prev, ...payload.readingProgress };
          void kvSet(K_PROGRESS, next);
          return next;
        });
      }

      if (payload.readingPositions && typeof payload.readingPositions === 'object') {
        setReadingPositions((prev) => {
          const next = { ...prev, ...payload.readingPositions };
          void kvSet(K_POSITIONS, next);
          return next;
        });
      }

      return { added };
    },
    []
  );

  const exportFullArchive = useCallback(
    async (onProgress?: (label: string) => void): Promise<{ filesCount: number; totalBytes: number }> => {
      onProgress?.('Подготовка архива…');
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();

      const allKeys = await blobKeys();
      const relevantKeys = allKeys.filter((k) => /^(audio|doc|book|img|video|greeting):/.test(k));

      // Quick pre-check for total size to prevent mobile browser OOM crash for >450MB libraries
      let preflightBytes = 0;
      for (const k of relevantKeys) {
        const b = await blobGet(k);
        if (b) preflightBytes += b.size;
      }

      if (preflightBytes > 450 * 1024 * 1024) {
        throw new Error('ARCHIVE_TOO_LARGE');
      }

      const blobManifest: EternityBackupBlobEntry[] = [];
      let totalBytes = 0;

      for (let i = 0; i < relevantKeys.length; i += 1) {
        const key = relevantKeys[i];
        onProgress?.(`Упаковка файлов: ${i + 1} из ${relevantKeys.length}…`);
        const blob = await blobGet(key);
        if (!blob) continue;

        const safeName = key.replace(/[^a-zA-Z0-9._-]/g, '_');
        const entryPath = `files/${safeName}`;
        // Store binary media without re-compression so export is fast & light on Android
        zip.file(entryPath, blob, { compression: 'STORE' });
        blobManifest.push({
          key,
          entryPath,
          mimeType: blob.type || 'application/octet-stream',
          sizeBytes: blob.size,
        });
        totalBytes += blob.size;
      }

      const exportedKeySet = new Set(blobManifest.map((b) => b.key));
      const payload: EternityBackupPayload = {
        app: 'srila-prabhupada-eternity',
        version: 2,
        exportedAt: new Date().toISOString(),
        userBooks: userBooks.map((b) => ({
          ...b,
          hasLocalBlob: b.fileFormat === 'pdf' ? exportedKeySet.has(`book:${b.id}`) : b.hasLocalBlob,
        })),
        userAudioMeta: userAudio.map((a) => ({
          ...a,
          hasLocalBlob: exportedKeySet.has(`audio:${a.id}`),
        })),
        userLakshmiTexts,
        userDocumentsMeta: documents.map((d) => ({
          ...d,
          hasLocalBlob: exportedKeySet.has(`doc:${d.id}`),
        })),
        userImagesMeta: userImages.map((im) => ({
          ...im,
          hasLocalBlob: exportedKeySet.has(`img:${im.id}`),
        })),
        userVideosMeta: videos.map((v) => ({
          ...v,
          hasLocalBlob: exportedKeySet.has(`video:${v.id}`),
        })),
        userHistoryArticles: userHistory,
        searchHistory,
        bookmarks,
        readingProgress,
        readingPositions,
        blobManifest,
      };

      zip.file('eternity-backup.json', JSON.stringify(payload, null, 2), { compression: 'DEFLATE' });

      onProgress?.('Сохранение ZIP-файла…');
      const archiveBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'STORE',
      });

      onProgress?.('Открытие меню отправки…');
      const filename = `srila-prabhupada-eternity-full-${new Date().toISOString().slice(0, 10)}.zip`;
      await shareOrDownloadBlob(
        archiveBlob,
        filename,
        'Полная резервная копия ZIP',
        'Шрила Прабхупада Вечность: все аудио, книги, фото и данные'
      );

      return { filesCount: blobManifest.length, totalBytes };
    },
    [
      userBooks,
      userAudio,
      userLakshmiTexts,
      documents,
      userImages,
      userHistory,
      searchHistory,
      bookmarks,
      readingProgress,
      readingPositions,
    ]
  );

  const importFullArchive = useCallback(
    async (
      file: File,
      onProgress?: (label: string) => void
    ): Promise<{ added: number; filesRestored: number }> => {
      const lower = file.name.toLowerCase();

      // Support legacy JSON backups seamlessly
      if (lower.endsWith('.json') || file.type === 'application/json') {
        onProgress?.('Чтение JSON-файла…');
        const raw = await file.text();
        const parsed = JSON.parse(raw) as EternityBackupPayload;
        if (!parsed || typeof parsed !== 'object' || parsed.app !== 'srila-prabhupada-eternity') {
          throw new Error('Неверный формат файла резервной копии.');
        }
        const { added } = await importJsonBackup(parsed);
        return { added, filesRestored: 0 };
      }

      // Full ZIP archive with all MP3, PDF, DOC, books, and images
      onProgress?.('Открытие ZIP-архива…');
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(file);
      const metaEntry = zip.file('eternity-backup.json');
      if (!metaEntry) {
        throw new Error('В архиве не найден файл данных eternity-backup.json.');
      }

      const rawMeta = await metaEntry.async('text');
      const parsed = JSON.parse(rawMeta) as EternityBackupPayload;
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'srila-prabhupada-eternity') {
        throw new Error('Неверный формат резервной копии в архиве.');
      }

      const restoredKeys = new Set<string>();
      const manifest = Array.isArray(parsed.blobManifest) ? parsed.blobManifest : [];

      for (let i = 0; i < manifest.length; i += 1) {
        const entry = manifest[i];
        onProgress?.(`Восстановление файлов: ${i + 1} из ${manifest.length}…`);
        const zipFile = zip.file(entry.entryPath);
        if (!zipFile) continue;

        const arrayBuffer = await zipFile.async('arraybuffer');
        const typedBlob = new Blob([arrayBuffer], {
          type: entry.mimeType || 'application/octet-stream',
        });
        await blobSet(entry.key, typedBlob);
        restoredKeys.add(entry.key);
      }

      onProgress?.('Объединение библиотеки и избранного…');
      const { added } = await importJsonBackup(parsed, restoredKeys);
      return { added, filesRestored: restoredKeys.size };
    },
    [importJsonBackup]
  );

  const checkForOtaUpdate = useCallback(async (): Promise<'updated' | 'up-to-date' | 'unavailable'> => {
    if (!('serviceWorker' in navigator)) return 'unavailable';
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return 'unavailable';
      await reg.update();
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        return 'updated';
      }
      return 'up-to-date';
    } catch {
      return 'unavailable';
    }
  }, []);

  const syncCloudSnapshot = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    try {
      const compact = JSON.stringify({
        exportedAt: new Date().toISOString(),
        bookmarks,
        readingProgress,
        searchHistory: searchHistory.slice(0, 30),
        userLakshmiCount: userLakshmiTexts.length,
        userHistoryCount: userHistory.length,
        userBooksCount: userBooks.length,
      }).slice(0, 9500);

      const ref = doc(db, `users/${user.uid}/customEntries`, 'eternity-cloud-index');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          title: 'Индекс библиотеки Шрила Прабхупада Вечность',
          category: 'Синхронизация',
          content: compact,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: user.uid,
          title: 'Индекс библиотеки Шрила Прабхупада Вечность',
          category: 'Синхронизация',
          content: compact,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return true;
    } catch {
      return false;
    }
  }, [user, bookmarks, readingProgress, searchHistory, userLakshmiTexts.length, userHistory.length, userBooks.length]);

  return (
    <EternityContext.Provider
      value={{
        ready,
        user,
        isSigningIn,
        signIn,
        signOutUser,
        theme,
        toggleTheme,
        vedicTheme,
        setVedicTheme,
        books,
        audioItems,
        lakshmiTexts,
        documents,
        images,
        videos,
        historyArticles,
        searchHistory,
        bookmarks,
        readingProgress,
        readingPositions,
        currentAudio,
        audioQueue,
        audioQueueIdx,
        isPlaying,
        audioTime,
        audioDuration,
        playbackRate,
        playAudioItem,
        playNextAudio,
        playPrevAudio,
        togglePlayPause,
        seekAudio,
        setPlaybackRate,
        closeAudioPlayer,
        beginImportBatch,
        updateImportBatchRemaining,
        endImportBatch,
        addUserBook,
        deleteUserBook,
        setBookProgress,
        setBookPosition,
        toggleBookmark,
        addUserAudioFile,
        addUserAudioUrl,
        deleteUserAudio,
        addLakshmiText,
        deleteLakshmiText,
        addDocumentFile,
        updateDocumentText,
        deleteDocument,
        addImageFile,
        deleteImage,
        addVideoFile,
        addVideoUrl,
        deleteVideo,
        addHistoryArticle,
        deleteHistoryArticle,
        recordSearchQuery,
        togglePinSearch,
        deleteSearchEntry,
        clearSearchHistory,
        buildBackupPayload,
        exportJsonBackup,
        importJsonBackup,
        exportFullArchive,
        importFullArchive,
        checkForOtaUpdate,
        syncCloudSnapshot,
      }}
    >
      {children}
      <DuplicatePromptModal prompt={duplicatePrompt} onResolve={handleResolveDuplicate} />
    </EternityContext.Provider>
  );
}

export function useEternity() {
  const ctx = useContext(EternityContext);
  if (!ctx) throw new Error('useEternity must be used inside EternityProvider');
  return ctx;
}
