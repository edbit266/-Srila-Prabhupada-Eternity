export type EternityTab =
  | 'home'
  | 'books'
  | 'audio'
  | 'lakshmi'
  | 'documents'
  | 'images'
  | 'history'
  | 'favorites';

export type BookSeriesCategory =
  | 'bg'
  | 'sb'
  | 'cc'
  | 'essential'
  | 'user';

export interface EternityBookVolume {
  id: string;
  order: number;
  category: BookSeriesCategory;
  categoryLabel: string;
  volumeBadge: string;
  title: string;
  sanskritOrOriginal?: string;
  author: string;
  summary: string;
  chapters: { title: string; content: string; sourceUrl?: string }[];
  externalUrl?: string;
  externalLabel?: string;
  isSummaryOnly?: boolean;
  isUserAdded?: boolean;
  fileFormat?: 'builtin' | 'txt' | 'md' | 'fb2' | 'html' | 'pdf' | 'note';
  fileName?: string;
  hasLocalBlob?: boolean;
  progressPercent?: number;
  addedAtMs?: number;
}

export interface ReadingPosition {
  chapterIdx: number;
  pageIdx: number;
}

export type AudioSection = 'music' | 'kirtan' | 'lectures' | 'lndas' | 'lakshmi' | 'user';

export interface EternityAudioItem {
  id: string;
  section: AudioSection;
  sectionLabel: string;
  title: string;
  artistOrSpeaker: string;
  series: string;
  durationLabel: string;
  description: string;
  yearOrPlace?: string;
  /** Direct audio stream URL (e.g. direct .mp3 link) if user adds one */
  audioUrl?: string;
  /** True when binary MP3/WAV/M4A file is saved offline in IndexedDB */
  hasLocalBlob?: boolean;
  fileName?: string;
  /** Verified public archive page where authentic MP3s can be streamed/downloaded */
  sourcePageUrl?: string;
  sourcePageLabel?: string;
  isUserAdded?: boolean;
  addedAtMs?: number;
}

export type MantraCategory =
  | 'krishna'
  | 'lakshmi'
  | 'narasimha'
  | 'shiva'
  | 'hanuman'
  | 'ganesha'
  | 'devas'
  | 'peace'
  | 'user';

export interface LakshmiTextItem {
  id: string;
  category?: MantraCategory;
  categoryLabel?: string;
  title: string;
  subtitle: string;
  sanskrit?: string;
  transliteration?: string;
  translation: string;
  commentary: string;
  repeatCount?: string;
  youtubeId?: string;
  youtubeUrl?: string;
  youtubeTitle?: string;
  audioMp3Url?: string;
  sourcePageUrl?: string;
  sourcePageLabel?: string;
  isUserAdded?: boolean;
  addedAtMs?: number;
}

export interface DocumentItem {
  id: string;
  title: string;
  category: string;
  description: string;
  fileName: string;
  fileFormat: string;
  mimeType: string;
  fileSizeBytes: number;
  extractedText?: string;
  hasLocalBlob: boolean;
  addedAtLabel: string;
  addedAtMs: number;
}

export interface EternityVideoItem {
  id: string;
  title: string;
  category: string;
  description: string;
  fileName?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  hasLocalBlob: boolean;
  videoUrl?: string;
  youtubeId?: string;
  addedAtMs: number;
}

export interface GalleryImageItem {
  id: string;
  title: string;
  caption: string;
  category: 'prabhupada' | 'lakshmi' | 'iskcon' | 'personal';
  categoryLabel: string;
  /** Built-in asset path or object URL loaded from IndexedDB */
  srcUrl?: string;
  hasLocalBlob: boolean;
  fileName?: string;
  isUserAdded?: boolean;
  addedAtMs: number;
}

export interface HistoryArticle {
  id: string;
  year?: string;
  category: 'biography' | 'iskcon' | 'principles' | 'glossary' | 'user';
  categoryLabel: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
  keyQuote?: string;
  isUserAdded?: boolean;
  addedAtMs?: number;
}

export interface SavedSearchEntry {
  id: string;
  query: string;
  hitsCount: number;
  timestampMs: number;
  dateLabel: string;
  pinned?: boolean;
}

export interface UnifiedSearchHit {
  id: string;
  tab: EternityTab;
  kindLabel: string;
  title: string;
  subtitle: string;
  snippet: string;
  targetId: string;
}

export interface EternityBackupBlobEntry {
  key: string;
  entryPath: string;
  mimeType: string;
  sizeBytes: number;
}

export interface EternityBackupPayload {
  app: 'srila-prabhupada-eternity';
  version: number;
  exportedAt: string;
  userBooks: EternityBookVolume[];
  userAudioMeta: EternityAudioItem[];
  userLakshmiTexts: LakshmiTextItem[];
  userDocumentsMeta: DocumentItem[];
  userImagesMeta: GalleryImageItem[];
  userVideosMeta?: EternityVideoItem[];
  userHistoryArticles: HistoryArticle[];
  searchHistory: SavedSearchEntry[];
  bookmarks: string[];
  readingProgress: Record<string, number>;
  readingPositions?: Record<string, ReadingPosition>;
  blobManifest?: EternityBackupBlobEntry[];
}
