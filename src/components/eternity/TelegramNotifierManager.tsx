import { useEffect, useState } from 'react';
import { Bell, ExternalLink, Send, X } from 'lucide-react';
import {
  isPublicTelegramCheckable,
  loadTelegramGroupSettings,
  loadUnreadTelegramCount,
  playNotificationChime,
  saveTelegramGroupSettings,
  saveUnreadTelegramCount,
  subscribeTelegramSettings,
  type TelegramGroupSettings,
} from '../../lib/vedicAlerts';

interface AlertBanner {
  title: string;
  text: string;
  url: string;
}

export function TelegramNotifierManager() {
  const [settings, setSettings] = useState<TelegramGroupSettings>(() => loadTelegramGroupSettings());
  const [banner, setBanner] = useState<AlertBanner | null>(null);

  useEffect(() => {
    return subscribeTelegramSettings((next) => setSettings(next));
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 9000);
    return () => window.clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    if (!settings.alertsEnabled || !settings.groupUrl || !isPublicTelegramCheckable(settings.groupUrl)) {
      return;
    }

    let cancelled = false;

    const checkOnce = async () => {
      try {
        const resp = await fetch('/api/telegram/check-latest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: settings.groupUrl }),
        });
        if (!resp.ok || cancelled) return;
        const data = await resp.json();
        const latest = data?.latest as
          | { postNum: number; postUrl: string; text: string }
          | null
          | undefined;
        if (!latest || typeof latest.postNum !== 'number') return;

        const current = loadTelegramGroupSettings();
        // First time seeing this group: establish baseline without alerting
        if (current.lastSeenPostNum === 0) {
          saveTelegramGroupSettings({
            ...current,
            groupTitle: current.groupTitle || data?.channelTitle || '',
            lastSeenPostNum: latest.postNum,
          });
          return;
        }

        if (latest.postNum > current.lastSeenPostNum) {
          const title = current.groupTitle || data?.channelTitle || 'Telegram-группа';
          const text = latest.text || 'Новое сообщение в группе';
          const diff = Math.min(latest.postNum - current.lastSeenPostNum, 9);

          saveTelegramGroupSettings({
            ...current,
            groupTitle: current.groupTitle || data?.channelTitle || '',
            lastSeenPostNum: latest.postNum,
          });

          const nextUnread = loadUnreadTelegramCount() + diff;
          saveUnreadTelegramCount(nextUnread);

          playNotificationChime(current.soundId, current.volume);
          setBanner({ title, text, url: latest.postUrl || current.groupUrl });

          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(title, {
                body: text,
                icon: '/pwa-192x192.png',
              });
            } catch {
              // ignore browser notification error
            }
          }
        }
      } catch {
        // silent network retry on next tick
      }
    };

    const initialTimer = window.setTimeout(() => void checkOnce(), 4500);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkOnce();
      }
    }, 45000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkOnce();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [settings.alertsEnabled, settings.groupUrl]);

  if (!banner) return null;

  return (
    <div
      role="alert"
      className="fixed top-[calc(env(safe-area-inset-top)+4.25rem)] left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-24px)] max-w-md rounded-2xl bg-sheet border border-saffron/50 shadow-2xl p-3.5 flex items-start gap-3"
    >
      <span className="w-9 h-9 rounded-xl bg-[#229ED9] text-white inline-flex items-center justify-center shrink-0 mt-0.5">
        <Send className="w-4 h-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-xs font-semibold text-saffron flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5" />
          <span className="truncate">{banner.title}</span>
        </p>
        <p className="text-xs text-ink leading-snug line-clamp-2">
          {banner.text}
        </p>
        <a
          href={banner.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            saveUnreadTelegramCount(0);
            setBanner(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#229ED9] hover:underline pt-0.5"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Открыть в Telegram
        </a>
      </div>
      <button
        type="button"
        aria-label="Скрыть уведомление"
        onClick={() => setBanner(null)}
        className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
