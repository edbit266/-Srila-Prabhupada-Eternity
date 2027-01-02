import { useEffect, useRef } from 'react';
import {
  loadOtaSettings,
  performOtaCheck,
  subscribeOtaSettings,
} from '../../lib/otaUpdates';

interface AutoUpdateManagerProps {
  onUpdateAvailable: (remoteBuildId?: string) => void;
  onNotify: (msg: string) => void;
}

const CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function AutoUpdateManager({ onUpdateAvailable, onNotify }: AutoUpdateManagerProps) {
  const notifiedBuildRef = useRef<string | null>(null);

  useEffect(() => {
    let settings = loadOtaSettings();
    let timer: number | null = null;
    let initTimer: number | null = null;

    const runCheckIfEnabled = async () => {
      if (!settings.autoCheck) return;
      const result = await performOtaCheck();
      if (result.status === 'updated') {
        const key = result.remoteBuildId || 'sw-update';
        if (notifiedBuildRef.current !== key) {
          notifiedBuildRef.current = key;
          onUpdateAvailable(result.remoteBuildId);
          onNotify('Доступно новое обновление по воздуху — нажмите «Обновить» в меню.');
        }
      }
    };

    const schedule = () => {
      if (initTimer) window.clearTimeout(initTimer);
      if (timer) window.clearInterval(timer);
      if (!settings.autoCheck) return;

      initTimer = window.setTimeout(() => {
        void runCheckIfEnabled();
      }, 4500);

      timer = window.setInterval(() => {
        void runCheckIfEnabled();
      }, CHECK_INTERVAL_MS);
    };

    schedule();

    const unsub = subscribeOtaSettings((next) => {
      const wasEnabled = settings.autoCheck;
      settings = next;
      if (!wasEnabled && next.autoCheck) {
        schedule();
      } else if (wasEnabled && !next.autoCheck) {
        if (initTimer) window.clearTimeout(initTimer);
        if (timer) window.clearInterval(timer);
      }
    });

    const onOnline = () => {
      if (settings.autoCheck) void runCheckIfEnabled();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && settings.autoCheck) {
        void runCheckIfEnabled();
      }
    };

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      unsub();
      if (initTimer) window.clearTimeout(initTimer);
      if (timer) window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [onUpdateAvailable, onNotify]);

  return null;
}
