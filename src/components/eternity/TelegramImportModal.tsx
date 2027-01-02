import { useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Download,
  ExternalLink,
  Loader2,
  Music,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export interface TelegramFetchedItem {
  id: string;
  postId: string;
  postUrl: string;
  kind: 'audio' | 'document';
  title: string;
  performer: string;
  duration?: string;
  sizeLabel?: string;
  fileName: string;
  mimeType: string;
  downloadUrl?: string;
  dateLabel?: string;
}

interface TelegramImportModalProps {
  open: boolean;
  kind: 'audio' | 'books';
  onClose: () => void;
  onImportFile: (file: File, meta: { title: string; authorOrArtist: string; channelName: string }) => Promise<boolean>;
  onNotify: (msg: string) => void;
}

interface SavedChannel {
  url: string;
  title: string;
}

const STORAGE_PREFIX = 'et_tg_channels_';

function loadSavedChannels(kind: 'audio' | 'books'): SavedChannel[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + kind);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is SavedChannel =>
        c && typeof c.url === 'string' && typeof c.title === 'string'
    ).slice(0, 6);
  } catch {
    return [];
  }
}

function persistSavedChannels(kind: 'audio' | 'books', list: SavedChannel[]) {
  try {
    localStorage.setItem(STORAGE_PREFIX + kind, JSON.stringify(list.slice(0, 6)));
  } catch {
    // ignore storage errors
  }
}

export function TelegramImportModal({
  open,
  kind,
  onClose,
  onImportFile,
  onNotify,
}: TelegramImportModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [channelTitle, setChannelTitle] = useState<string>('');
  const [channelUrl, setChannelUrl] = useState<string>('');
  const [items, setItems] = useState<TelegramFetchedItem[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [isPrivateOrEmpty, setIsPrivateOrEmpty] = useState(false);
  const [activeUrl, setActiveUrl] = useState('');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [savedChannels, setSavedChannels] = useState<SavedChannel[]>(() => loadSavedChannels(kind));
  const localPickerRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const isAudio = kind === 'audio';
  const heading = isAudio ? 'Аудио из Telegram' : 'Книги и документы из Telegram';
  const targetLabel = isAudio ? 'Мою музыку' : 'Книги';
  const fileAccept = isAudio
    ? 'audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus'
    : '.pdf,.fb2,.txt,.md,.html,.htm,.doc,.docx,application/pdf,text/plain';

  const inspectTelegram = async (targetUrl: string, before?: number) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setError('Вставьте ссылку на Telegram-канал, группу или сообщение (например, https://t.me/имя_канала).');
      return;
    }

    if (before) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setError(null);
      setItems([]);
      setNextBefore(null);
      setIsPrivateOrEmpty(false);
    }

    try {
      const resp = await fetch('/api/telegram/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed, kind, before }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || 'Не удалось прочитать ссылку Telegram.');
        return;
      }

      const incoming: TelegramFetchedItem[] = Array.isArray(data.items) ? data.items : [];
      setChannelTitle(data.channelTitle || data.channel || 'Telegram');
      setChannelUrl(data.channelUrl || 'https://t.me/');
      setNextBefore(typeof data.nextBefore === 'number' ? data.nextBefore : null);
      setIsPrivateOrEmpty(Boolean(data.isPrivateOrEmpty));
      setActiveUrl(trimmed);

      if (before) {
        setItems((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
        });
      } else {
        setItems(incoming);
        // Save channel shortcut for quick access
        const nextSaved: SavedChannel[] = [
          { url: data.channelUrl || trimmed, title: data.channelTitle || data.channel || trimmed },
          ...savedChannels.filter((c) => c.url !== (data.channelUrl || trimmed)),
        ].slice(0, 6);
        setSavedChannels(nextSaved);
        persistSavedChannels(kind, nextSaved);
      }
    } catch {
      setError('Нет связи с сервером для проверки ссылки. Можно открыть Telegram напрямую и загрузить файл с телефона.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const handleDownloadAndImport = async (item: TelegramFetchedItem) => {
    if (!item.downloadUrl) return;
    setBusyItemId(item.id);
    try {
      const proxyUrl = `/api/telegram/download?url=${encodeURIComponent(item.downloadUrl)}&filename=${encodeURIComponent(item.fileName)}`;
      const resp = await fetch(proxyUrl);
      if (!resp.ok) {
        let msg = 'Не удалось скачать файл из Telegram.';
        try {
          const errData = await resp.json();
          if (errData?.error) msg = errData.error;
        } catch {
          // ignore json parse error
        }
        onNotify(msg);
        return;
      }

      const blob = await resp.blob();
      if (!blob || blob.size === 0) {
        onNotify('Получен пустой файл. Откройте запись в Telegram и сохраните её вручную.');
        return;
      }

      const file = new File([blob], item.fileName, { type: item.mimeType || blob.type || 'application/octet-stream' });
      const ok = await onImportFile(file, {
        title: item.title,
        authorOrArtist: item.performer || channelTitle || 'Telegram',
        channelName: channelTitle || 'Telegram',
      });

      if (ok) {
        setImportedIds((prev) => ({ ...prev, [item.id]: true }));
        onNotify(
          isAudio
            ? `Трек «${item.title}» скачан в «Мою музыку» (офлайн).`
            : `Книга «${item.title}» добавлена в раздел «Книги».`
        );
      }
    } catch {
      onNotify('Ошибка при скачивании из Telegram. Попробуйте сохранить файл через приложение Telegram.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleLocalFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    let addedCount = 0;
    for (const file of files) {
      const ok = await onImportFile(file, {
        title: file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '),
        authorOrArtist: channelTitle || 'Telegram',
        channelName: channelTitle || 'Telegram',
      });
      if (ok) addedCount += 1;
    }

    if (addedCount > 0) {
      onNotify(
        isAudio
          ? `Из файлов Telegram добавлено треков: ${addedCount} (в «Мою музыку»).`
          : `Из файлов Telegram добавлено книг: ${addedCount} (в «Книги»).`
      );
      if (!isAudio && addedCount === 1) {
        onClose();
      }
    }
  };

  const handleRemoveSaved = (url: string) => {
    const next = savedChannels.filter((c) => c.url !== url);
    setSavedChannels(next);
    persistSavedChannels(kind, next);
  };

  const safeExternalLink = (raw: string) => {
    const trimmed = raw.trim();
    if (/^https:\/\/(t\.me|telegram\.me)\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('@')) return `https://t.me/${trimmed.slice(1)}`;
    if (/^[a-zA-Z0-9_]{3,64}$/.test(trimmed)) return `https://t.me/${trimmed}`;
    return 'https://t.me/';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-t-3xl sm:rounded-2xl bg-sheet border border-rule shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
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
                {heading}
              </h2>
              <p className="text-xs text-graphite mt-0.5 leading-relaxed">
                Вставьте ссылку на Telegram-канал или пост — найденные файлы сразу попадут в «{targetLabel}».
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

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* URL Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void inspectTelegram(urlInput);
            }}
            className="space-y-3"
          >
            <label htmlFor="tg-url-input" className="block text-xs font-semibold text-ink">
              Ссылка на Telegram-канал или запись
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="tg-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://t.me/имя_канала или @имя_канала"
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink placeholder:text-graphite/70"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {loading ? 'Поиск…' : 'Найти файлы'}
              </button>
            </div>
          </form>

          {/* Saved Channel Shortcuts */}
          {savedChannels.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-graphite">Недавние каналы</p>
              <div className="flex flex-wrap gap-2">
                {savedChannels.map((ch) => (
                  <div
                    key={ch.url}
                    className="inline-flex items-center rounded-lg border border-rule bg-paper overflow-hidden max-w-full"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput(ch.url);
                        void inspectTelegram(ch.url);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-ink hover:bg-sand truncate max-w-[200px] cursor-pointer"
                    >
                      {ch.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Удалить ${ch.title}`}
                      onClick={() => handleRemoveSaved(ch.url)}
                      className="px-2 py-1.5 text-graphite hover:text-maroon hover:bg-sand border-l border-rule cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Direct Telegram App Handoff & Local Import */}
          <div className="rounded-xl border border-rule bg-sand/40 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-ink">
                Закрытый канал или большой файл?
              </p>
              <p className="text-xs text-graphite leading-relaxed">
                Откройте Telegram, сохраните {isAudio ? 'аудио' : 'книгу/PDF'} на телефон и добавьте файл сразу в «{targetLabel}».
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={safeExternalLink(urlInput || channelUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#229ED9] text-white rounded-lg hover:opacity-90 whitespace-nowrap min-h-[40px]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Открыть Telegram
              </a>
              <button
                type="button"
                onClick={() => localPickerRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-paper border border-rule text-ink rounded-lg hover:bg-sand whitespace-nowrap cursor-pointer min-h-[40px]"
              >
                <Upload className="w-3.5 h-3.5 text-saffron" />
                Добавить с телефона
              </button>
              <input
                ref={localPickerRef}
                type="file"
                multiple={isAudio}
                accept={fileAccept}
                onChange={(e) => void handleLocalFilePick(e)}
                className="hidden"
              />
            </div>
          </div>

          {/* Error state */}
          {error && (
            <div className="rounded-xl border border-maroon/40 bg-maroon/8 px-4 py-3 text-xs sm:text-sm text-ink leading-relaxed">
              {error}
            </div>
          )}

          {/* Results */}
          {channelTitle && !loading && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-rule pb-2">
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-semibold text-ink truncate">
                    {channelTitle}
                  </h3>
                  <p className="text-xs text-graphite font-mono-tabular">
                    Найдено: {items.length}
                  </p>
                </div>
                {channelUrl && (
                  <a
                    href={channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-saffron hover:underline whitespace-nowrap shrink-0"
                  >
                    В Telegram
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {items.length === 0 ? (
                <div className="py-8 px-4 text-center space-y-2 rounded-xl border border-dashed border-rule bg-paper/70">
                  <p className="text-sm font-medium text-ink">
                    {isPrivateOrEmpty
                      ? 'Канал закрытый или не имеет веб-предпросмотра.'
                      : isAudio
                        ? 'В последних сообщениях аудиофайлы не найдены.'
                        : 'В последних сообщениях книги и документы не найдены.'}
                  </p>
                  <p className="text-xs text-graphite max-w-md mx-auto leading-relaxed">
                    {nextBefore
                      ? 'Попробуйте загрузить более ранние публикации ниже или откройте канал напрямую в Telegram.'
                      : 'Нажмите «Открыть Telegram» выше, сохраните нужный файл на телефон и выберите его кнопкой «Добавить с телефона».'}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-rule rounded-xl border border-rule bg-paper overflow-hidden">
                  {items.map((item) => {
                    const isBusy = busyItemId === item.id;
                    const isDone = Boolean(importedIds[item.id]);
                    return (
                      <li key={item.id} className="px-3.5 py-3 sm:px-4 flex items-center gap-3">
                        <span className="w-10 h-10 rounded-lg bg-sand text-saffron inline-flex items-center justify-center shrink-0">
                          {isAudio ? <Music className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-ink truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-graphite truncate flex items-center gap-1.5">
                            <span>{item.performer}</span>
                            {item.duration && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">{item.duration}</span>
                              </>
                            )}
                            {item.sizeLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">{item.sizeLabel}</span>
                              </>
                            )}
                            {item.dateLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.dateLabel}</span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.downloadUrl ? (
                            <button
                              type="button"
                              disabled={isBusy || isDone}
                              onClick={() => void handleDownloadAndImport(item)}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
                                isDone
                                  ? 'bg-teal-solid text-on-accent'
                                  : 'bg-saffron-solid text-on-accent hover:bg-saffron-hover disabled:opacity-60'
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : isDone ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              <span className="hidden sm:inline">
                                {isBusy
                                  ? 'Скачивание…'
                                  : isDone
                                    ? 'Добавлено'
                                    : isAudio
                                      ? 'В Мою музыку'
                                      : 'В Книги'}
                              </span>
                            </button>
                          ) : (
                            <a
                              href={item.postUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-sand text-ink hover:bg-rule rounded-lg whitespace-nowrap min-h-[38px]"
                              title="Telegram не даёт прямую веб-ссылку на этот файл — откройте его в приложении Telegram"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[#229ED9]" />
                              <span>В Telegram</span>
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {nextBefore && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void inspectTelegram(activeUrl, nextBefore)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-sand text-ink hover:bg-rule rounded-lg disabled:opacity-60 cursor-pointer min-h-[40px]"
                  >
                    {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {loadingMore ? 'Загрузка…' : 'Показать более ранние записи'}
                  </button>
                </div>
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
