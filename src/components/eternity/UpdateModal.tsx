import { useEffect, useRef, useState } from 'react';
import { Archive, Cloud, Download, Loader2, Play, RefreshCw, RotateCcw, Smartphone, Upload, Volume2, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { PWAInstallButton } from '../PWAInstallButton';
import { formatBytes, getBlobStorageStats } from '../../lib/eternityStore';
import {
  clearCustomGreetingFile,
  hasCustomGreetingBlob,
  loadGreetingSettings,
  playGreetingOnce,
  saveCustomGreetingFile,
  saveGreetingSettings,
} from '../../lib/greetingAudio';
import {
  applyOtaUpdateAndReload,
  formatLastChecked,
  getCurrentBuildId,
  loadOtaSettings,
  performOtaCheck,
  saveOtaSettings,
  subscribeOtaSettings,
  type OtaSettings,
} from '../../lib/otaUpdates';

interface UpdateModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function UpdateModal({ open, onClose, onNotify }: UpdateModalProps) {
  const {
    user,
    books,
    audioItems,
    lakshmiTexts,
    documents,
    images,
    historyArticles,
    searchHistory,
    exportJsonBackup,
    exportFullArchive,
    importFullArchive,
    syncCloudSnapshot,
  } = useEternity();

  const [checkingOta, setCheckingOta] = useState(false);
  const [otaSettings, setOtaSettings] = useState<OtaSettings>(() => loadOtaSettings());
  const [otaStatus, setOtaStatus] = useState<'idle' | 'updated' | 'up-to-date' | 'unavailable'>('idle');
  const currentBuildId = getCurrentBuildId();
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState<'idle' | 'export' | 'import'>('idle');
  const [archiveProgress, setArchiveProgress] = useState('');
  const [storageStats, setStorageStats] = useState<{ count: number; totalBytes: number } | null>(null);
  const [greetingEnabled, setGreetingEnabled] = useState(() => loadGreetingSettings().enabled);
  const [greetingVolume, setGreetingVolume] = useState(() => loadGreetingSettings().volume);
  const [hasCustomGreeting, setHasCustomGreeting] = useState(false);
  const greetingInputRef = useRef<HTMLInputElement | null>(null);
  const archiveInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const latest = loadGreetingSettings();
    setGreetingEnabled(latest.enabled);
    setGreetingVolume(latest.volume);
    const latestOta = loadOtaSettings();
    setOtaSettings(latestOta);
    if (
      latestOta.lastFoundBuildId &&
      latestOta.lastFoundBuildId !== currentBuildId &&
      currentBuildId !== 'dev'
    ) {
      setOtaStatus('updated');
    } else if (latestOta.lastFoundBuildId === 'sw-update') {
      setOtaStatus('updated');
    }
    const unsubOta = subscribeOtaSettings((next) => setOtaSettings(next));
    void getBlobStorageStats().then((stats) => {
      if (active) setStorageStats(stats);
    });
    void hasCustomGreetingBlob().then((yes) => {
      if (active) setHasCustomGreeting(yes);
    });
    return () => {
      active = false;
      unsubOta();
    };
  }, [open, audioItems.length, documents.length, images.length, books.length, currentBuildId]);

  if (!open) return null;

  const handleOtaCheck = async () => {
    setCheckingOta(true);
    try {
      const result = await performOtaCheck();
      setOtaStatus(result.status);
      setOtaSettings(loadOtaSettings());
      if (result.status === 'updated') {
        onNotify('Найдено обновление приложения — нажмите «Перезагрузить сейчас».');
      } else if (result.status === 'up-to-date') {
        onNotify('У вас установлена актуальная версия приложения.');
      } else {
        onNotify('Не удалось связаться с сервером обновлений. Проверьте интернет.');
      }
    } finally {
      setCheckingOta(false);
    }
  };

  const handleExportFullArchive = async () => {
    if (archiveBusy !== 'idle') return;
    setArchiveBusy('export');
    setArchiveProgress('Подготовка архива…');
    try {
      const { filesCount, totalBytes } = await exportFullArchive((label) => {
        setArchiveProgress(label);
      });
      const sizeLabel = totalBytes > 0 ? ` (${formatBytes(totalBytes)})` : '';
      onNotify(
        filesCount > 0
          ? `Полная копия сохранена: ${filesCount} файлов${sizeLabel} + вся библиотека.`
          : 'Полная копия сохранена (все книги, мантры, избранное и настройки).'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('ARCHIVE_TOO_LARGE') ||
        msg.includes('Allocation') ||
        msg.includes('RangeError') ||
        msg.includes('memory') ||
        msg.includes('Maximum call stack') ||
        msg.includes('exceeded') ||
        msg.includes('network')
      ) {
        onNotify(
          'Библиотека превышает 500 МБ (на устройстве 1.4 ГБ). Мобильный браузер не может упаковать весь объём в один ZIP из-за лимита RAM. Ваши файлы в безопасности в памяти приложения. Используйте JSON-экспорт ниже или облачную синхронизацию.'
        );
      } else {
        onNotify(
          'Не удалось создать архив. Рекомендуем использовать экспорт JSON или облачную синхронизацию.'
        );
      }
    } finally {
      setArchiveBusy('idle');
      setArchiveProgress('');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArchiveBusy('import');
    setArchiveProgress('Чтение файла…');
    try {
      const { added, filesRestored } = await importFullArchive(file, (label) => {
        setArchiveProgress(label);
      });
      const updatedStats = await getBlobStorageStats();
      setStorageStats(updatedStats);
      if (filesRestored > 0) {
        onNotify(
          `Перенесено успешно: ${filesRestored} файлов (MP3/книги/документы/фото), новых записей: ${added}.`
        );
      } else {
        onNotify(`Копия восстановлена (добавлено новых записей: ${added}).`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось прочитать файл резервной копии.';
      onNotify(msg);
    } finally {
      setArchiveBusy('idle');
      setArchiveProgress('');
      if (archiveInputRef.current) archiveInputRef.current.value = '';
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  const handleCloudSync = async () => {
    setSyncingCloud(true);
    try {
      const ok = await syncCloudSnapshot();
      onNotify(
        ok
          ? 'Индекс закладок и истории поиска синхронизирован в облаке.'
          : 'Не удалось выполнить синхронизацию. Проверьте соединение.'
      );
    } finally {
      setSyncingCloud(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Перенос файлов и обновления"
    >
      <div className="w-full max-w-lg rounded-2xl bg-sheet border border-rule p-4 sm:p-6 shadow-2xl space-y-5 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-rule pb-3.5">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.14em] text-saffron font-medium">
              Офлайн, перенос и обновления
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink mt-0.5 leading-tight">
              Резервная копия и перенос
            </h2>
          </div>
          <button
            type="button"
            aria-label="Закрыть окно"
            onClick={onClose}
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Counters */}
        <dl className="grid grid-cols-3 gap-3 border-b border-rule pb-4 text-center">
          <div>
            <dt className="text-[11px] text-graphite">Книг</dt>
            <dd className="font-display text-xl sm:text-2xl font-semibold text-ink font-mono-tabular">{books.length}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-graphite">Аудио</dt>
            <dd className="font-display text-xl sm:text-2xl font-semibold text-ink font-mono-tabular">{audioItems.length}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-graphite">Документов</dt>
            <dd className="font-display text-xl sm:text-2xl font-semibold text-ink font-mono-tabular">{documents.length}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-graphite">Мантр</dt>
            <dd className="font-display text-xl sm:text-2xl font-semibold text-ink font-mono-tabular">{lakshmiTexts.length}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-graphite">Картинок</dt>
            <dd className="font-display text-xl sm:text-2xl font-semibold text-ink font-mono-tabular">{images.length}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-graphite">Истории / поисков</dt>
            <dd className="font-display text-xl sm:text-2xl font-semibold text-ink font-mono-tabular">
              {historyArticles.length} / {searchHistory.length}
            </dd>
          </div>
        </dl>

        {/* FULL OFFLINE ARCHIVE (ZIP with ALL MP3, PDF, DOC, Books, Photos) */}
        <section className="space-y-3 rounded-xl bg-saffron/8 border border-saffron/30 p-3.5 sm:p-4">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-saffron-solid text-on-accent flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-ink leading-snug">
                1. Перенос на другое устройство (ВСЕ файлы)
              </h3>
              <p className="text-xs text-graphite leading-relaxed mt-1">
                Сохраняет в один архив <span className="font-medium text-ink">.ZIP</span> абсолютно всё, что вы добавили:
                <span className="font-medium text-ink"> MP3-песни и аудио, PDF/DOC-документы, книги, картинки, мантры, избранное и закладки</span>.
              </p>
              {storageStats && (
                <p className="text-[11px] text-saffron font-medium mt-1.5">
                  {storageStats.count > 0
                    ? `Сохранённых файлов на этом устройстве: ${storageStats.count} (${formatBytes(storageStats.totalBytes)})`
                    : 'Локальных загруженных файлов пока нет — сохранятся ваши тексты, мантры и избранное.'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={archiveBusy !== 'idle'}
              onClick={() => void handleExportFullArchive()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer flex-1 min-w-[200px]"
            >
              {archiveBusy === 'export' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Archive className="w-3.5 h-3.5" />
              )}
              {archiveBusy === 'export' ? archiveProgress || 'Сохранение…' : 'Скачать полную копию (ZIP)'}
            </button>

            <label
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-sheet border border-saffron/40 text-ink rounded-lg hover:bg-sand cursor-pointer flex-1 min-w-[200px] ${
                archiveBusy !== 'idle' ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {archiveBusy === 'import' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-saffron" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-saffron" />
              )}
              {archiveBusy === 'import' ? archiveProgress || 'Восстановление…' : 'Восстановить копию (ZIP / JSON)'}
              <input
                ref={archiveInputRef}
                type="file"
                accept=".zip,.json,application/zip,application/x-zip-compressed,application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </label>
          </div>
          <p className="text-[11px] text-graphite leading-relaxed">
            Как перенести: нажмите «Скачать полную копию (ZIP)», отправьте файл на новый телефон (Telegram, Google Диск, Bluetooth или кабель), откройте это окно и нажмите «Восстановить копию».
          </p>
        </section>

        {/* Greeting Sound Settings */}
        <section className="space-y-3 border-t border-rule pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Volume2 className="w-4 h-4 text-saffron shrink-0" />
              <h3 className="text-sm font-semibold text-ink truncate">
                Приветствие «Нараяна, Нараяна»
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-graphite cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={greetingEnabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  setGreetingEnabled(next);
                  saveGreetingSettings({ enabled: next, volume: greetingVolume });
                }}
                className="accent-saffron w-4 h-4 cursor-pointer"
              />
              {greetingEnabled ? 'Вкл.' : 'Выкл.'}
            </label>
          </div>
          <p className="text-xs text-graphite leading-relaxed">
            Спокойное голосовое приветствие при открытии приложения (работает офлайн).
            При желании можно загрузить свой любимый аудиофайл MP3/WAV с телефона.
          </p>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-graphite shrink-0">Громкость</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={greetingVolume}
              onChange={(e) => {
                const nextVol = Number(e.target.value);
                setGreetingVolume(nextVol);
                saveGreetingSettings({ enabled: greetingEnabled, volume: nextVol });
              }}
              aria-label="Громкость приветствия"
              className="w-full accent-saffron cursor-pointer"
            />
            <span className="text-[11px] font-mono-tabular text-ink w-9 text-right shrink-0">
              {Math.round(greetingVolume * 100)}%
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void playGreetingOnce(greetingVolume).then((res) => {
                  if (!res.ok) onNotify('Не удалось воспроизвести приветствие.');
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Прослушать
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-saffron" />
              {hasCustomGreeting ? 'Заменить свой звук' : 'Свой MP3 / WAV'}
              <input
                ref={greetingInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  void saveCustomGreetingFile(f).then(() => {
                    setHasCustomGreeting(true);
                    onNotify('Свой звук приветствия сохранён офлайн!');
                    void playGreetingOnce(greetingVolume);
                  });
                }}
                className="hidden"
              />
            </label>

            {hasCustomGreeting && (
              <button
                type="button"
                onClick={() => {
                  void clearCustomGreetingFile().then(() => {
                    setHasCustomGreeting(false);
                    onNotify('Возвращено встроенное приветствие «Нараяна, Нараяна».');
                  });
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-graphite hover:text-ink hover:bg-sand rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Встроенное
              </button>
            )}
          </div>
        </section>

        {/* Lightweight JSON Update Section */}
        <section className="space-y-2.5 border-t border-rule pt-4">
          <h3 className="text-sm font-semibold text-ink">2. Лёгкая копия (только тексты и ссылки, JSON)</h3>
          <p className="text-xs text-graphite leading-relaxed">
            Компактный файл без самих MP3 и PDF — удобно для быстрого обмена подборками мантр, закладок и ссылок.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportJsonBackup();
                onNotify('JSON-файл резервной копии сохранён.');
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-saffron" />
              Экспорт в JSON
            </button>

            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-saffron" />
              Загрузить JSON
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </label>
          </div>
        </section>

        {/* OTA Section */}
        <section className="space-y-3 border-t border-rule pt-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-ink">3. Обновление приложения по воздуху</h3>
            <p className="text-xs text-graphite leading-relaxed">
              Проверяет новую версию интерфейса. Все ваши локальные книги, MP3, документы, папки и история остаются нетронутыми.
            </p>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-sand/70 border border-rule cursor-pointer hover:bg-sand transition-colors">
            <input
              type="checkbox"
              checked={otaSettings.autoCheck}
              onChange={(e) => {
                const next = e.target.checked;
                const saved = saveOtaSettings({ autoCheck: next });
                setOtaSettings(saved);
                onNotify(
                  next
                    ? 'Автопоиск обновлений включён.'
                    : 'Включён ручной режим обновлений.'
                );
              }}
              className="accent-saffron w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink leading-snug">
                Автоматически искать обновления по воздуху
              </p>
              <p className="text-[11px] text-graphite mt-0.5 leading-relaxed">
                {otaSettings.autoCheck
                  ? 'Автопоиск включён — проверяет при запуске и каждые 30 минут.'
                  : 'Ручной режим — обновления проверяются только по кнопке ниже.'}
              </p>
            </div>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-graphite">
            <span>
              Последняя проверка: <span className="text-ink font-medium">{formatLastChecked(otaSettings.lastCheckedAtMs)}</span>
            </span>
            <span className="font-mono-tabular">
              Сборка: {currentBuildId}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checkingOta}
              onClick={() => void handleOtaCheck()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-saffron ${checkingOta ? 'animate-spin' : ''}`} />
              {checkingOta ? 'Проверка…' : 'Проверить обновление'}
            </button>
            {otaStatus === 'updated' && (
              <button
                type="button"
                onClick={() => void applyOtaUpdateAndReload()}
                className="px-3.5 py-2 text-xs font-semibold bg-teal-solid text-on-accent rounded-lg hover:opacity-90 cursor-pointer"
              >
                Перезагрузить сейчас
              </button>
            )}
          </div>
          {otaStatus === 'up-to-date' && (
            <p className="text-xs text-teal">Установлена актуальная версия.</p>
          )}
          {otaStatus === 'updated' && (
            <p className="text-xs text-saffron font-medium">
              Доступно новое обновление — нажмите «Перезагрузить сейчас».
            </p>
          )}
          {otaStatus === 'unavailable' && (
            <p className="text-xs text-graphite">
              Сервер обновлений временно недоступен. Попробуйте позже при подключении к интернету.
            </p>
          )}
        </section>

        {/* Cloud sync (if signed in) */}
        {user && (
          <section className="space-y-2.5 border-t border-rule pt-4">
            <h3 className="text-sm font-semibold text-ink">4. Облачный индекс ({user.email})</h3>
            <p className="text-xs text-graphite leading-relaxed">
              Сохраняет лёгкий индекс закладок, прогресса чтения и поисков в аккаунте. Сами MP3 и PDF-файлы переносите через кнопку «Полная копия (ZIP)».
            </p>
            <button
              type="button"
              disabled={syncingCloud}
              onClick={() => void handleCloudSync()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-teal-solid text-on-accent rounded-lg hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              {syncingCloud ? 'Синхронизация…' : 'Синхронизировать сейчас'}
            </button>
          </section>
        )}

        <div className="pt-3 border-t border-rule flex flex-wrap items-center justify-between gap-3">
          <PWAInstallButton variant="footer" />
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-graphite hover:bg-sand rounded-lg cursor-pointer"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
