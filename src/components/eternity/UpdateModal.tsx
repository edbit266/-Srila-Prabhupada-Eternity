import { useRef, useState } from 'react';
import { Cloud, Download, RefreshCw, Upload, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { PWAInstallButton } from '../PWAInstallButton';
import type { EternityBackupPayload } from '../../types/eternity';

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
    importJsonBackup,
    checkForOtaUpdate,
    syncCloudSnapshot,
  } = useEternity();

  const [checkingOta, setCheckingOta] = useState(false);
  const [otaStatus, setOtaStatus] = useState<'idle' | 'updated' | 'up-to-date' | 'unavailable'>('idle');
  const [syncingCloud, setSyncingCloud] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleOtaCheck = async () => {
    setCheckingOta(true);
    try {
      const result = await checkForOtaUpdate();
      setOtaStatus(result);
      if (result === 'updated') {
        onNotify('Найдено обновление приложения — нажмите «Перезагрузить».');
      } else if (result === 'up-to-date') {
        onNotify('У вас установлена актуальная версия приложения.');
      } else {
        onNotify('Проверка по воздуху недоступна в текущем режиме браузера.');
      }
    } finally {
      setCheckingOta(false);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as EternityBackupPayload;
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'srila-prabhupada-eternity') {
        onNotify('Неверный формат JSON-файла обновления.');
        return;
      }
      const { added } = await importJsonBackup(parsed);
      onNotify(`Обновление из JSON применено (добавлено новых записей: ${added}).`);
    } catch {
      onNotify('Не удалось прочитать JSON-файл.');
    } finally {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Обновление и данные"
    >
      <div className="w-full max-w-lg rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-rule pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-saffron font-medium">
              Офлайн и обновления
            </p>
            <h2 className="font-display text-3xl font-semibold text-ink mt-0.5">
              Обновление по воздуху и JSON
            </h2>
          </div>
          <button
            type="button"
            aria-label="Закрыть окно"
            onClick={onClose}
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Counters */}
        <dl className="grid grid-cols-3 gap-4 border-b border-rule pb-5 text-center">
          <div>
            <dt className="text-xs text-graphite">Книг</dt>
            <dd className="font-display text-2xl font-semibold text-ink font-mono-tabular">{books.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-graphite">Аудио</dt>
            <dd className="font-display text-2xl font-semibold text-ink font-mono-tabular">{audioItems.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-graphite">Документов</dt>
            <dd className="font-display text-2xl font-semibold text-ink font-mono-tabular">{documents.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-graphite">Лакшми-текстов</dt>
            <dd className="font-display text-2xl font-semibold text-ink font-mono-tabular">{lakshmiTexts.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-graphite">Картинок</dt>
            <dd className="font-display text-2xl font-semibold text-ink font-mono-tabular">{images.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-graphite">Истории / поисков</dt>
            <dd className="font-display text-2xl font-semibold text-ink font-mono-tabular">
              {historyArticles.length} / {searchHistory.length}
            </dd>
          </div>
        </dl>

        {/* OTA Section */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">1. Обновление приложения по воздуху</h3>
          <p className="text-xs text-graphite leading-relaxed">
            Проверяет новую версию интерфейса и офлайн-кэша Service Worker. Все ваши локальные книги,
            MP3, документы и история поисков остаются нетронутыми.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checkingOta}
              onClick={() => void handleOtaCheck()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingOta ? 'animate-spin' : ''}`} />
              {checkingOta ? 'Проверка…' : 'Проверить обновление по воздуху'}
            </button>
            {otaStatus === 'updated' && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-xs font-medium bg-teal-solid text-on-accent rounded-lg hover:opacity-90 cursor-pointer"
              >
                Перезагрузить сейчас
              </button>
            )}
          </div>
          {otaStatus === 'up-to-date' && (
            <p className="text-xs text-teal">Установлена актуальная версия.</p>
          )}
        </section>

        {/* JSON Update Section */}
        <section className="space-y-3 border-t border-rule pt-5">
          <h3 className="text-sm font-semibold text-ink">2. Обновление и резервная копия в JSON</h3>
          <p className="text-xs text-graphite leading-relaxed">
            Выгрузите свои книги, тексты, статьи, закладки и историю поисков в JSON-файл или загрузите
            файл обновления, чтобы аккуратно объединить новые материалы.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportJsonBackup();
                onNotify('JSON-файл резервной копии сохранён.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-saffron" />
              Экспорт в JSON
            </button>

            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-saffron" />
              Загрузить JSON-обновление
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportJson(e)}
                className="hidden"
              />
            </label>
          </div>
        </section>

        {/* Cloud sync (if signed in) */}
        {user && (
          <section className="space-y-3 border-t border-rule pt-5">
            <h3 className="text-sm font-semibold text-ink">3. Облачный индекс ({user.email})</h3>
            <p className="text-xs text-graphite leading-relaxed">
              Сохраняет компактную резервную копию закладок, прогресса чтения и последних поисковых запросов в вашем аккаунте.
            </p>
            <button
              type="button"
              disabled={syncingCloud}
              onClick={() => void handleCloudSync()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-teal-solid text-on-accent rounded-lg hover:opacity-90 disabled:opacity-60 cursor-pointer"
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
