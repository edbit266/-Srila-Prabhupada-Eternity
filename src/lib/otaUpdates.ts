export interface OtaSettings {
  autoCheck: boolean;
  lastCheckedAtMs?: number;
  lastFoundBuildId?: string;
}

export type OtaCheckResult = {
  status: 'updated' | 'up-to-date' | 'unavailable';
  remoteBuildId?: string;
  currentBuildId: string;
  checkedAtMs: number;
};

const OTA_SETTINGS_KEY = 'et_ota_update_settings';
const OTA_EVENT = 'et-ota-settings-changed';

// Injected by Vite at build/dev time
declare const __APP_BUILD_ID__: string | undefined;

export function getCurrentBuildId(): string {
  try {
    if (typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.length > 0) {
      return __APP_BUILD_ID__;
    }
  } catch {
    // ignore ReferenceError when undefined
  }
  return 'dev';
}

export function loadOtaSettings(): OtaSettings {
  try {
    const raw = localStorage.getItem(OTA_SETTINGS_KEY);
    if (!raw) return { autoCheck: true };
    const parsed = JSON.parse(raw);
    return {
      autoCheck: typeof parsed?.autoCheck === 'boolean' ? parsed.autoCheck : true,
      lastCheckedAtMs:
        typeof parsed?.lastCheckedAtMs === 'number' && Number.isFinite(parsed.lastCheckedAtMs)
          ? parsed.lastCheckedAtMs
          : undefined,
      lastFoundBuildId:
        typeof parsed?.lastFoundBuildId === 'string' ? parsed.lastFoundBuildId : undefined,
    };
  } catch {
    return { autoCheck: true };
  }
}

export function saveOtaSettings(patch: Partial<OtaSettings>): OtaSettings {
  const next: OtaSettings = { ...loadOtaSettings(), ...patch };
  try {
    localStorage.setItem(OTA_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(OTA_EVENT, { detail: next }));
  return next;
}

export function subscribeOtaSettings(cb: (next: OtaSettings) => void): () => void {
  const handler = (e: Event) => {
    const custom = e as CustomEvent<OtaSettings>;
    cb(custom.detail ?? loadOtaSettings());
  };
  window.addEventListener(OTA_EVENT, handler);
  return () => window.removeEventListener(OTA_EVENT, handler);
}

async function fetchJsonNoCache(url: string, timeoutMs = 7000): Promise<{ buildId?: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const sep = url.includes('?') ? '&' : '?';
    const resp = await fetch(`${url}${sep}t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { buildId?: unknown };
    return typeof data?.buildId === 'string' ? { buildId: data.buildId } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Checks for Over-The-Air updates both via Service Worker (PWA production)
 * and via live version endpoints (/api/app/version or /version.json).
 */
export async function performOtaCheck(): Promise<OtaCheckResult> {
  const currentBuildId = getCurrentBuildId();
  const checkedAtMs = Date.now();
  let swChecked = false;
  let swUpdated = false;

  // 1. Check Service Worker update (when available in production PWA)
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        swChecked = true;
        await reg.update();

        // If a new SW is installing right now, wait briefly for it to finish
        if (reg.installing) {
          await new Promise<void>((resolve) => {
            const installing = reg.installing;
            if (!installing) {
              resolve();
              return;
            }
            const done = () => resolve();
            const timer = setTimeout(done, 4000);
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' || installing.state === 'activated' || installing.state === 'redundant') {
                clearTimeout(timer);
                resolve();
              }
            });
          });
        }

        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          swUpdated = true;
        }
      }
    } catch {
      // Fall through to HTTP version check
    }
  }

  // 2. Check live version endpoint (/api/app/version or static /version.json)
  let remoteVersion = await fetchJsonNoCache('/api/app/version');
  if (!remoteVersion?.buildId) {
    remoteVersion = await fetchJsonNoCache('/version.json');
  }

  if (swUpdated) {
    saveOtaSettings({
      lastCheckedAtMs: checkedAtMs,
      lastFoundBuildId: remoteVersion?.buildId || 'sw-update',
    });
    return {
      status: 'updated',
      remoteBuildId: remoteVersion?.buildId,
      currentBuildId,
      checkedAtMs,
    };
  }

  if (remoteVersion?.buildId) {
    const isNewer =
      remoteVersion.buildId !== currentBuildId &&
      remoteVersion.buildId !== 'dev' &&
      currentBuildId !== 'dev';

    saveOtaSettings({
      lastCheckedAtMs: checkedAtMs,
      lastFoundBuildId: isNewer ? remoteVersion.buildId : undefined,
    });

    return {
      status: isNewer ? 'updated' : 'up-to-date',
      remoteBuildId: remoteVersion.buildId,
      currentBuildId,
      checkedAtMs,
    };
  }

  if (swChecked) {
    saveOtaSettings({ lastCheckedAtMs: checkedAtMs, lastFoundBuildId: undefined });
    return {
      status: 'up-to-date',
      currentBuildId,
      checkedAtMs,
    };
  }

  return {
    status: 'unavailable',
    currentBuildId,
    checkedAtMs,
  };
}

/** Applies update safely: activates waiting SW, clears only stale HTTP caches (never IndexedDB user files), and reloads. */
export async function applyOtaUpdateAndReload(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      await reg?.update().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.includes('google-fonts') && !k.includes('gstatic-fonts'))
          .map((k) => window.caches.delete(k).catch(() => false))
      );
    }
  } catch {
    // ignore cleanup failures
  }
  window.location.reload();
}

export function formatLastChecked(ts: number | undefined): string {
  if (!ts) return 'Ещё не проверялось';
  try {
    return new Date(ts).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Недавно';
  }
}
