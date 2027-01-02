import { useEffect, useState } from 'react';
import { Bell, ExternalLink, Loader2, RefreshCw, Send, Trash2, X } from 'lucide-react';
import {
  getAlertSoundMeta,
  isPublicTelegramCheckable,
  loadTelegramGroupSettings,
  normalizeTelegramOpenUrl,
  saveTelegramGroupSettings,
  saveUnreadTelegramCount,
  type RecentTelegramMessage,
} from '../../lib/vedicAlerts';

interface TelegramGroupModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAlerts: () => void;
  onNotify: (msg: string) => void;
}

export function TelegramGroupModal({ open, onClose, onOpenAlerts, onNotify }: TelegramGroupModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [soundName, setSoundName] = useState('Храмовый колокольчик');
  const [checking, setChecking] = useState(false);
  const [messages, setMessages] = useState<RecentTelegramMessage[]>([]);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [isPrivateNote, setIsPrivateNote] = useState(false);

  useEffect(() => {
    if (!open) return;
    const s = loadTelegramGroupSettings();
    setUrlInput(s.groupUrl);
    setTitleInput(s.groupTitle);
    setSavedUrl(s.groupUrl);
    setAlertsEnabled(s.alertsEnabled);
    setSoundName(getAlertSoundMeta(s.soundId).name);
    setCheckError(null);
    saveUnreadTelegramCount(0);

    if (s.groupUrl && isPublicTelegramCheckable(s.groupUrl)) {
      void fetchLatest(s.groupUrl, false);
    } else {
      setMessages([]);
      setIsPrivateNote(Boolean(s.groupUrl));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const fetchLatest = async (targetUrl: string, showToast: boolean) => {
    setChecking(true);
    setCheckError(null);
    setIsPrivateNote(false);
    try {
      const resp = await fetch('/api/telegram/check-latest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setCheckError(data?.error || 'Не удалось проверить группу.');
        return;
      }

      const list: RecentTelegramMessage[] = Array.isArray(data.recentMessages) ? data.recentMessages : [];
      setMessages(list);
      setIsPrivateNote(Boolean(data.isPrivateOrEmpty));

      const current = loadTelegramGroupSettings();
      const latestNum = list[0]?.postNum ?? current.lastSeenPostNum;
      const detectedTitle =
        typeof data.channelTitle === 'string' && data.channelTitle.trim() && !current.groupTitle
          ? data.channelTitle.trim()
          : current.groupTitle;

      saveTelegramGroupSettings({
        ...current,
        groupTitle: detectedTitle,
        lastSeenPostNum: Math.max(current.lastSeenPostNum, latestNum),
      });
      if (detectedTitle && !titleInput) setTitleInput(detectedTitle);
      saveUnreadTelegramCount(0);

      if (showToast) {
        onNotify(
          list.length > 0
            ? `Загружено последних сообщений: ${list.length}.`
            : 'В этой группе нет открытого веб-просмотра сообщений.'
        );
      }
    } catch {
      setCheckError('Нет связи с сервером для проверки сообщений.');
    } finally {
      setChecking(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeTelegramOpenUrl(urlInput);
    if (!normalized) {
      onNotify('Введите корректную ссылку Telegram, например https://t.me/имя_группы или @имя_группы.');
      return;
    }

    const current = loadTelegramGroupSettings();
    const changedGroup = current.groupUrl !== normalized;
    saveTelegramGroupSettings({
      ...current,
      groupUrl: normalized,
      groupTitle: titleInput.trim(),
      lastSeenPostNum: changedGroup ? 0 : current.lastSeenPostNum,
    });
    setUrlInput(normalized);
    setSavedUrl(normalized);
    saveUnreadTelegramCount(0);
    onNotify('Ссылка на Telegram-группу сохранена.');

    if (isPublicTelegramCheckable(normalized)) {
      void fetchLatest(normalized, false);
    } else {
      setMessages([]);
      setIsPrivateNote(true);
    }
  };

  const handleClear = () => {
    const current = loadTelegramGroupSettings();
    saveTelegramGroupSettings({
      ...current,
      groupUrl: '',
      groupTitle: '',
      lastSeenPostNum: 0,
    });
    setUrlInput('');
    setTitleInput('');
    setSavedUrl('');
    setMessages([]);
    setIsPrivateNote(false);
    saveUnreadTelegramCount(0);
    onNotify('Ссылка на Telegram-группу удалена.');
  };

  const openHref = normalizeTelegramOpenUrl(urlInput || savedUrl);
  const canCheckPublic = Boolean(openHref && isPublicTelegramCheckable(openHref));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Telegram группа"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-t-3xl sm:rounded-2xl bg-sheet border border-rule shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-rule rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-rule flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#229ED9] text-white inline-flex items-center justify-center shrink-0 mt-0.5">
              <Send className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink leading-tight">
                Telegram-группа
              </h2>
              <p className="text-xs text-graphite mt-0.5 leading-relaxed">
                Добавьте ссылку на вашу группу для быстрого перехода и оповещений о новых сообщениях.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Закрыть окно"
            onClick={onClose}
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-graphite hover:text-ink hover:bg-sand cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor="tg-group-url" className="block text-xs font-semibold text-ink">
                Ссылка на Telegram-группу или канал
              </label>
              <input
                id="tg-group-url"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://t.me/имя_группы или @имя_группы"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink placeholder:text-graphite/70"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tg-group-title" className="block text-xs font-semibold text-ink">
                Название (необязательно)
              </label>
              <input
                id="tg-group-title"
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="например, Нама-хатта / Общение преданных"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink placeholder:text-graphite/70"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover cursor-pointer min-h-[44px]"
              >
                Сохранить ссылку
              </button>

              {openHref && (
                <a
                  href={openHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#229ED9] text-white rounded-xl hover:opacity-90 min-h-[44px]"
                >
                  <ExternalLink className="w-4 h-4" />
                  Открыть
                </a>
              )}

              {savedUrl && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Удалить ссылку"
                  className="ml-auto w-10 h-10 rounded-xl inline-flex items-center justify-center text-graphite hover:text-maroon hover:bg-sand cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          {/* Shortcut to Alerts submenu */}
          <div className="rounded-xl border border-rule bg-sand/40 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Bell className="w-4 h-4 text-saffron shrink-0" />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-ink">
                  Оповещения: {alertsEnabled ? 'включены' : 'выключены'}
                </p>
                <p className="text-[11px] text-graphite truncate">
                  Мелодия: {soundName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAlerts();
              }}
              className="px-3.5 py-2 text-xs font-semibold bg-paper border border-rule text-ink rounded-lg hover:bg-sand whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              Настроить
            </button>
          </div>

          {/* Latest messages section */}
          {savedUrl && (
            <div className="space-y-3 border-t border-rule pt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-ink">
                  Последние сообщения
                </h3>
                {canCheckPublic && (
                  <button
                    type="button"
                    disabled={checking}
                    onClick={() => void fetchLatest(savedUrl, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-saffron ${checking ? 'animate-spin' : ''}`} />
                    Проверить
                  </button>
                )}
              </div>

              {checking && messages.length === 0 && (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-graphite">
                  <Loader2 className="w-4 h-4 animate-spin text-saffron" />
                  Проверка новых сообщений…
                </div>
              )}

              {checkError && (
                <p className="text-xs text-maroon bg-maroon/8 border border-maroon/30 rounded-xl px-3.5 py-2.5">
                  {checkError}
                </p>
              )}

              {!checking && isPrivateNote && (
                <p className="text-xs text-graphite leading-relaxed rounded-xl border border-dashed border-rule bg-paper/70 px-4 py-3">
                  Автопроверка сообщений и показ превью работают для открытых групп и каналов (<span className="font-medium text-ink">t.me/имя</span>).
                  Для закрытой группы-приглашения кнопка <span className="font-medium text-ink">«Открыть»</span> сразу переведёт вас в Telegram, где уведомления приходят напрямую.
                </p>
              )}

              {messages.length > 0 && (
                <ul className="divide-y divide-rule rounded-xl border border-rule bg-paper overflow-hidden">
                  {messages.map((m) => (
                    <li key={m.postId}>
                      <a
                        href={m.postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-sand/50 transition-colors"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm text-ink leading-snug line-clamp-2">
                            {m.text}
                          </p>
                          {m.dateLabel && (
                            <p className="text-[11px] text-graphite">{m.dateLabel}</p>
                          )}
                        </div>
                        <ExternalLink className="w-4 h-4 text-[#229ED9] shrink-0 mt-0.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-rule flex items-center justify-end bg-paper/60 shrink-0 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-ink bg-sand hover:bg-rule rounded-xl cursor-pointer min-h-[42px]"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
