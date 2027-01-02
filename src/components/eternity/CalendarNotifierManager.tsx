import { useEffect, useState } from 'react';
import { CalendarDays, Sparkles, X } from 'lucide-react';
import {
  dateKeyFromParts,
  getDayEvents,
  hasCalendarAlertFired,
  loadCalendarSettings,
  markCalendarAlertFired,
  subscribeCalendarSettings,
  type CalendarSettings,
} from '../../lib/vaishnavaCalendar';
import { loadTelegramGroupSettings, playNotificationChime } from '../../lib/vedicAlerts';

interface CalendarBanner {
  title: string;
  body: string;
  isEkadashi: boolean;
}

function parseMinutes(hhmm: string, fallbackMin: number): number {
  const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallbackMin;
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}

export function CalendarNotifierManager({ onOpenCalendar }: { onOpenCalendar: () => void }) {
  const [settings, setSettings] = useState<CalendarSettings>(() => loadCalendarSettings());
  const [banner, setBanner] = useState<CalendarBanner | null>(null);

  useEffect(() => {
    return subscribeCalendarSettings((next) => setSettings(next));
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 11000);
    return () => window.clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();

      const todayKey = dateKeyFromParts(now.getFullYear(), now.getMonth(), now.getDate());
      const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const tomorrowKey = dateKeyFromParts(
        tomorrowDate.getFullYear(),
        tomorrowDate.getMonth(),
        tomorrowDate.getDate()
      );

      const alertCfg = loadTelegramGroupSettings();
      const trigger = (dedupKey: string, title: string, body: string, isEkadashi: boolean) => {
        if (hasCalendarAlertFired(dedupKey)) return;
        markCalendarAlertFired(dedupKey);
        if (alertCfg.alertsEnabled) {
          playNotificationChime(alertCfg.soundId, alertCfg.volume);
        }
        setBanner({ title, body, isEkadashi });
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(title, { body, icon: '/pwa-192x192.png' });
          } catch {
            // ignore
          }
        }
      };

      // 1. Same-day Ekadashi / Fast / Festival alert
      const sameDayTarget = parseMinutes(settings.sameDayTime, 7 * 60);
      if (nowMin >= sameDayTarget) {
        const todayEvents = getDayEvents(now.getFullYear(), now.getMonth(), now.getDate(), settings);
        for (const ev of todayEvents) {
          if (ev.kind === 'ekadashi' && settings.sameDayAlert) {
            trigger(
              `today-${todayKey}-${ev.id}`,
              `Сегодня ${ev.title}`,
              ev.paranaWindow ? `${ev.subtitle}. ${ev.paranaWindow}.` : ev.subtitle,
              true
            );
            return;
          }
          if (ev.kind === 'festival' && (settings.festivalAlerts || (ev.isFastDay && settings.sameDayAlert))) {
            trigger(
              `today-${todayKey}-${ev.id}`,
              `Сегодня праздник: ${ev.title}`,
              ev.fastInfo ? `${ev.subtitle}. ${ev.fastInfo}` : ev.subtitle,
              false
            );
            return;
          }
        }
      }

      // 2. Day-before Ekadashi / Fast alert
      const dayBeforeTarget = parseMinutes(settings.dayBeforeTime, 19 * 60);
      if (settings.dayBeforeAlert && nowMin >= dayBeforeTarget) {
        const tomorrowEvents = getDayEvents(
          tomorrowDate.getFullYear(),
          tomorrowDate.getMonth(),
          tomorrowDate.getDate(),
          settings
        );
        for (const ev of tomorrowEvents) {
          if (ev.kind === 'ekadashi') {
            trigger(
              `before-${tomorrowKey}-${ev.id}`,
              `Завтра ${ev.title}`,
              `Подготовьтесь к посту на зернобобовые (${settings.city}).`,
              true
            );
            return;
          }
          if (ev.kind === 'festival' && ev.isFastDay && settings.festivalAlerts) {
            trigger(
              `before-${tomorrowKey}-${ev.id}`,
              `Завтра ${ev.title}`,
              `${ev.subtitle}. ${ev.fastInfo || ''}`.trim(),
              false
            );
            return;
          }
        }
      }
    };

    const first = window.setTimeout(check, 2500);
    const interval = window.setInterval(check, 60000);
    const onVis = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [settings]);

  if (!banner) return null;

  return (
    <div
      role="alert"
      className={`fixed top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-24px)] max-w-md rounded-2xl bg-sheet shadow-2xl p-3.5 flex items-start gap-3 border ${
        banner.isEkadashi ? 'border-amber-500/80' : 'border-maroon/50'
      }`}
    >
      <span
        className={`w-9 h-9 rounded-xl text-white inline-flex items-center justify-center shrink-0 mt-0.5 ${
          banner.isEkadashi ? 'bg-amber-500' : 'bg-maroon-solid'
        }`}
      >
        {banner.isEkadashi ? <Sparkles className="w-4 h-4" /> : <CalendarDays className="w-4 h-4" />}
      </span>
      <button
        type="button"
        onClick={() => {
          setBanner(null);
          onOpenCalendar();
        }}
        className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer"
      >
        <p className={`text-xs font-semibold ${banner.isEkadashi ? 'text-amber-700 dark:text-amber-300' : 'text-maroon'}`}>
          {banner.title}
        </p>
        <p className="text-xs text-ink leading-snug line-clamp-2">
          {banner.body}
        </p>
      </button>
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
