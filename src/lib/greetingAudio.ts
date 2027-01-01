import { blobDelete, blobGet, blobSet } from './eternityStore';

export const DEFAULT_GREETING_URL = '/assets/aistudio/Shani__audio_c1e6e9a1.mp3';
export const CUSTOM_GREETING_BLOB_KEY = 'greeting:custom';

const K_ENABLED = 'et_greeting_enabled_v3';
const K_VOLUME = 'et_greeting_volume';

export interface GreetingSettings {
  enabled: boolean;
  volume: number; // 0.1 to 1.0 (default 0.55 — medium volume)
}

export function loadGreetingSettings(): GreetingSettings {
  try {
    const rawEnabled = localStorage.getItem(K_ENABLED);
    const rawVol = localStorage.getItem(K_VOLUME);
    const parsedVol = rawVol !== null ? Number(rawVol) : 0.55;
    return {
      enabled: rawEnabled === null ? true : rawEnabled === 'true',
      volume: Number.isFinite(parsedVol) ? Math.max(0.1, Math.min(1, parsedVol)) : 0.55,
    };
  } catch {
    return { enabled: true, volume: 0.55 };
  }
}

export function saveGreetingSettings(settings: GreetingSettings): void {
  try {
    localStorage.setItem(K_ENABLED, String(settings.enabled));
    localStorage.setItem(K_VOLUME, String(Math.max(0.1, Math.min(1, settings.volume))));
  } catch {
    // ignore storage quota errors
  }
}

export async function hasCustomGreetingBlob(): Promise<boolean> {
  const blob = await blobGet(CUSTOM_GREETING_BLOB_KEY);
  return Boolean(blob);
}

export async function saveCustomGreetingFile(file: File): Promise<void> {
  await blobSet(CUSTOM_GREETING_BLOB_KEY, file);
}

export async function clearCustomGreetingFile(): Promise<void> {
  await blobDelete(CUSTOM_GREETING_BLOB_KEY);
}

/**
 * Plays the greeting audio once (custom uploaded clip if saved, otherwise built-in
 * offline "/audio/narayana-greeting.mp3"). Returns the HTMLAudioElement if started,
 * or null if autoplay was blocked or playback failed.
 */
export async function playGreetingOnce(volumeOverride?: number): Promise<{
  ok: boolean;
  blocked: boolean;
  cleanup: () => void;
}> {
  const settings = loadGreetingSettings();
  const vol = Math.max(0.1, Math.min(1, volumeOverride ?? settings.volume));

  let objUrl: string | null = null;
  let src = DEFAULT_GREETING_URL;

  try {
    const customBlob = await blobGet(CUSTOM_GREETING_BLOB_KEY);
    if (customBlob) {
      objUrl = URL.createObjectURL(customBlob);
      src = objUrl;
    }
  } catch {
    // fallback to built-in greeting
  }

  const audio = new Audio(src);
  audio.volume = vol;
  audio.preload = 'auto';

  const cleanup = () => {
    try {
      audio.pause();
      audio.removeAttribute('src');
    } catch {
      // ignore
    }
    if (objUrl) {
      URL.revokeObjectURL(objUrl);
      objUrl = null;
    }
  };

  audio.addEventListener(
    'ended',
    () => {
      if (objUrl) {
        URL.revokeObjectURL(objUrl);
        objUrl = null;
      }
    },
    { once: true }
  );

  try {
    await audio.play();
    return { ok: true, blocked: false, cleanup };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    cleanup();
    return { ok: false, blocked: name === 'NotAllowedError', cleanup: () => {} };
  }
}
