export type DetectedFileCategory = 'audio' | 'book' | 'video' | 'doc' | 'image';

const AUDIO_EXT_RE = /\.(mp3|m4a|wav|ogg|flac|aac|opus|wma|amr)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|mkv|m4v|3gp|avi|ogv)$/i;
const BOOK_EXT_RE = /\.(fb2|txt|md|epub|html|htm)$/i;
const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|bmp|svg|heic|heif)$/i;
const DOC_EXT_RE = /\.(pdf|doc|docx|rtf|odt|xls|xlsx|ppt|pptx|csv|djvu)$/i;

export function detectFileCategory(file: File): DetectedFileCategory {
  const name = file.name || '';
  const mime = (file.type || '').toLowerCase();

  if (mime.startsWith('audio/') || AUDIO_EXT_RE.test(name)) return 'audio';
  if (mime.startsWith('video/') || VIDEO_EXT_RE.test(name)) return 'video';
  if (mime.startsWith('image/') || IMAGE_EXT_RE.test(name)) return 'image';
  if (BOOK_EXT_RE.test(name)) return 'book';
  if (mime === 'application/pdf' || DOC_EXT_RE.test(name)) return 'doc';
  return 'doc';
}

export function isAudioFile(file: File): boolean {
  return detectFileCategory(file) === 'audio';
}

export function extractFolderName(file: File, fallback: string): string {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
  if (!rel) return fallback;
  const parts = rel.split('/').filter(Boolean);
  if (parts.length >= 2) {
    // Prefer immediate parent folder for clean playlist grouping
    return parts[parts.length - 2].trim() || fallback;
  }
  return fallback;
}

export function cleanTrackTitle(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function sortFilesNaturally(files: File[]): File[] {
  return [...files].sort((a, b) => {
    const aRel = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
    const bRel = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
    return aRel.localeCompare(bRel, 'ru', { numeric: true, sensitivity: 'base' });
  });
}

export function parseYoutubeVideoId(url: string): string | null {
  const raw = url.trim();
  if (!raw) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
  const m = raw.match(
    /(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return m ? m[1] : null;
}
