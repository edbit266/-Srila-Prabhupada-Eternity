export type DuplicateFileKind = 'audio' | 'video' | 'book' | 'doc' | 'image';

export type DuplicateDecision = 'replace' | 'skip' | 'replace_all' | 'skip_all';

export interface DuplicatePromptState {
  kind: DuplicateFileKind;
  kindLabel: string;
  existingId: string;
  existingTitle: string;
  existingFileName?: string;
  existingMeta: string;
  incomingTitle: string;
  incomingFileName?: string;
  incomingSizeBytes?: number;
  isBatch: boolean;
  remainingInBatch: number;
}

export const DUPLICATE_KIND_LABELS: Record<DuplicateFileKind, string> = {
  audio: 'Музыка / аудио',
  video: 'Видео',
  book: 'Книга',
  doc: 'Документ',
  image: 'Фото / изображение',
};

/**
 * Normalizes a file name or display title so similar duplicates are detected
 * even when differing by letter case, underscores, hyphens, extra spaces, or extension.
 */
export function normalizeMatchKey(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .trim()
    .replace(/\.[a-z0-9]{1,6}$/i, '') // strip common file extension
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s*\(\d+\)\s*$/g, '') // treat "file (1).mp3" as duplicate of "file.mp3"
    .replace(/\s+/g, ' ')
    .trim();
}

export interface DuplicateCandidate {
  id: string;
  title: string;
  fileName?: string;
  meta: string;
}

export function findDuplicateMatch(
  candidates: DuplicateCandidate[],
  incomingFileName?: string,
  incomingTitle?: string
): DuplicateCandidate | null {
  const incFileKey = normalizeMatchKey(incomingFileName);
  const incTitleKey = normalizeMatchKey(incomingTitle);
  const incRawFile = (incomingFileName || '').toLowerCase().trim();

  if (!incFileKey && !incTitleKey) return null;

  for (const cand of candidates) {
    const candRawFile = (cand.fileName || '').toLowerCase().trim();
    const candFileKey = normalizeMatchKey(cand.fileName);
    const candTitleKey = normalizeMatchKey(cand.title);

    // Exact raw filename match
    if (incRawFile && candRawFile && incRawFile === candRawFile) {
      return cand;
    }

    // Normalized filename match (catches "Song_1.mp3" vs "song 1 (1).mp3")
    if (incFileKey && candFileKey && incFileKey === candFileKey) {
      return cand;
    }

    // Normalized title match
    if (incTitleKey && candTitleKey && incTitleKey === candTitleKey) {
      return cand;
    }

    // Cross match between normalized filename and title
    if (incFileKey && candTitleKey && incFileKey === candTitleKey) {
      return cand;
    }
    if (incTitleKey && candFileKey && incTitleKey === candFileKey) {
      return cand;
    }
  }

  return null;
}
