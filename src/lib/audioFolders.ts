import type { AudioSection } from '../types/eternity';

export interface CustomAudioFolder {
  id: string;
  name: string;
  section: AudioSection;
  createdAtMs: number;
}

const STORAGE_KEY = 'et_custom_audio_folders';
const CHANGE_EVENT = 'et-audio-folders-changed';

export function loadCustomAudioFolders(): CustomAudioFolder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (f): f is CustomAudioFolder =>
        f &&
        typeof f.id === 'string' &&
        typeof f.name === 'string' &&
        f.name.trim().length > 0
    );
  } catch {
    return [];
  }
}

function saveCustomAudioFolders(folders: CustomAudioFolder[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(folders));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: folders }));
}

export function addCustomAudioFolder(name: string, section: AudioSection = 'user'): CustomAudioFolder {
  const cleanName = name.trim();
  const existing = loadCustomAudioFolders();
  const found = existing.find(
    (f) => f.name.toLowerCase() === cleanName.toLowerCase() && f.section === section
  );
  if (found) return found;

  const created: CustomAudioFolder = {
    id: `afolder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    section,
    createdAtMs: Date.now(),
  };
  saveCustomAudioFolders([created, ...existing]);
  return created;
}

export function deleteCustomAudioFolder(folderId: string): void {
  const next = loadCustomAudioFolders().filter((f) => f.id !== folderId);
  saveCustomAudioFolders(next);
}

export function renameCustomAudioFolder(folderId: string, nextName: string): void {
  const clean = nextName.trim();
  if (!clean) return;
  const next = loadCustomAudioFolders().map((f) =>
    f.id === folderId ? { ...f, name: clean } : f
  );
  saveCustomAudioFolders(next);
}

export function subscribeCustomAudioFolders(
  cb: (folders: CustomAudioFolder[]) => void
): () => void {
  const handler = (e: Event) => {
    const custom = e as CustomEvent<CustomAudioFolder[]>;
    cb(Array.isArray(custom.detail) ? custom.detail : loadCustomAudioFolders());
  };
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}
