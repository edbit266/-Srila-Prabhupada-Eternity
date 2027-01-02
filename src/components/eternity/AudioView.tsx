import { useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  FolderPlus,
  FolderUp,
  Headphones,
  Heart,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import {
  cleanTrackTitle,
  extractFolderName,
  isAudioFile,
  sortFilesNaturally,
} from '../../lib/autoSortFiles';
import { favKey, isFavorited } from '../../lib/favorites';
import { TelegramImportModal } from './TelegramImportModal';
import type { AudioSection, EternityAudioItem } from '../../types/eternity';

interface AudioViewProps {
  highlightId?: string | null;
  onNotify: (msg: string) => void;
}

type AudioTab = 'user' | 'kirtan' | 'lectures' | 'all';

const TABS: { id: AudioTab; label: string; targetSection: AudioSection; defaultSpeaker: string; defaultSeries: string }[] = [
  { id: 'user', label: 'Моя музыка', targetSection: 'user', defaultSpeaker: 'Моя музыка', defaultSeries: 'Моя музыка' },
  { id: 'kirtan', label: 'Киртан', targetSection: 'kirtan', defaultSpeaker: 'Киртан', defaultSeries: 'Киртаны и бхаджаны' },
  { id: 'lectures', label: 'Лекции', targetSection: 'lectures', defaultSpeaker: 'Шрила Прабхупада', defaultSeries: 'Лекции' },
  { id: 'all', label: 'Всё', targetSection: 'user', defaultSpeaker: 'Моя музыка', defaultSeries: 'Моя музыка' },
];

export function AudioView({ highlightId, onNotify }: AudioViewProps) {
  const {
    audioItems,
    currentAudio,
    isPlaying,
    playAudioItem,
    togglePlayPause,
    addUserAudioFile,
    addUserAudioUrl,
    deleteUserAudio,
    bookmarks,
    toggleBookmark,
    beginImportBatch,
    updateImportBatchRemaining,
    endImportBatch,
  } = useEternity();

  const [activeTab, setActiveTab] = useState<AudioTab>('user');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [telegramOpen, setTelegramOpen] = useState(false);
  const [addMode, setAddMode] = useState<'file' | 'url'>('file');

  // Custom folder creation modal state
  const [customFolderModalOpen, setCustomFolderModalOpen] = useState(false);
  const [newCustomFolderName, setNewCustomFolderName] = useState('');
  const [newCustomFolderSection, setNewCustomFolderSection] = useState<AudioSection>('user');
  const [customFolderFiles, setCustomFolderFiles] = useState<File[]>([]);
  const customFolderInputRef = useRef<HTMLInputElement | null>(null);

  // Direct target folder upload
  const [targetFolderUploadName, setTargetFolderUploadName] = useState<string | null>(null);
  const targetFolderInputRef = useRef<HTMLInputElement | null>(null);

  // Form states for single add
  const [title, setTitle] = useState('');
  const [speaker, setSpeaker] = useState('Моя музыка');
  const [series, setSeries] = useState('Моя музыка');
  const [section, setSection] = useState<AudioSection>('user');
  const [description, setDescription] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const multiFilesInputRef = useRef<HTMLInputElement | null>(null);
  const singleFileRef = useRef<HTMLInputElement | null>(null);

  const currentTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];

  const tabCounts = useMemo(() => {
    const userCount = audioItems.filter((a) => a.section === 'user').length;
    const kirtanCount = audioItems.filter((a) => a.section === 'kirtan' || a.section === 'music').length;
    const lecturesCount = audioItems.filter((a) => a.section === 'lectures' || a.section === 'lndas').length;
    return {
      user: userCount,
      kirtan: kirtanCount,
      lectures: lecturesCount,
      all: audioItems.length,
    };
  }, [audioItems]);

  const visibleItems = useMemo(() => {
    if (activeTab === 'all') return audioItems;
    if (activeTab === 'user') return audioItems.filter((a) => a.section === 'user');
    if (activeTab === 'kirtan') return audioItems.filter((a) => a.section === 'kirtan' || a.section === 'music');
    return audioItems.filter((a) => a.section === 'lectures' || a.section === 'lndas');
  }, [audioItems, activeTab]);

  const groupedItems = useMemo(() => {
    const map = new Map<string, EternityAudioItem[]>();
    for (const item of visibleItems) {
      const folder = item.series?.trim() || item.sectionLabel || 'Без папки';
      const arr = map.get(folder) || [];
      arr.push(item);
      map.set(folder, arr);
    }
    return Array.from(map.entries()).map(([folder, items]) => ({ folder, items }));
  }, [visibleItems]);

  const playableVisible = useMemo(
    () => visibleItems.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl)),
    [visibleItems]
  );

  const handleBatchAudioUpload = async (fileList: FileList | null, targetTab: AudioTab, customFolder?: string, customSection?: AudioSection) => {
    if (!fileList || fileList.length === 0) return;
    const targetMeta = TABS.find((t) => t.id === targetTab) || TABS[0];
    const audioFiles = sortFilesNaturally(Array.from(fileList).filter(isAudioFile));

    if (audioFiles.length === 0) {
      onNotify('В выбранных файлах не найдено аудио (.mp3, .m4a, .wav, .ogg, .flac).');
      return;
    }

    setImporting(true);
    beginImportBatch(audioFiles.length);
    try {
      const reversed = [...audioFiles].reverse();
      for (let i = 0; i < reversed.length; i += 1) {
        const file = reversed[i];
        updateImportBatchRemaining(reversed.length - i - 1);
        setImportProgress(`Загрузка ${i + 1} из ${reversed.length}: ${file.name}`);
        const folderName = customFolder?.trim() || extractFolderName(file, targetMeta.defaultSeries);
        const sec = customSection || targetMeta.targetSection;
        await addUserAudioFile(file, {
          title: cleanTrackTitle(file.name),
          artistOrSpeaker: targetMeta.defaultSpeaker,
          series: folderName,
          section: sec,
          description: `Папка «${folderName}» · сохранено офлайн.`,
        });
      }
      const stats = endImportBatch();
      const parts: string[] = [];
      if (stats.added > 0) parts.push(`добавлено: ${stats.added}`);
      if (stats.replaced > 0) parts.push(`заменено: ${stats.replaced}`);
      if (stats.skipped > 0) parts.push(`пропущено: ${stats.skipped}`);
      onNotify(
        parts.length > 0
          ? `Папка «${customFolder || targetMeta.label}» — ${parts.join(', ')}.`
          : 'Загрузка завершена без изменений.'
      );
    } catch {
      endImportBatch();
      onNotify('Ошибка при сохранении части аудиофайлов. Проверьте свободную память устройства.');
    } finally {
      setImporting(false);
      setImportProgress('');
      if (folderInputRef.current) folderInputRef.current.value = '';
      if (multiFilesInputRef.current) multiFilesInputRef.current.value = '';
      if (customFolderInputRef.current) customFolderInputRef.current.value = '';
      if (targetFolderInputRef.current) targetFolderInputRef.current.value = '';
    }
  };

  const handleCreateCustomFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomFolderName.trim()) {
      onNotify('Введите название папки.');
      return;
    }
    if (customFolderFiles.length === 0) {
      onNotify('Выберите хотя бы один аудиофайл (.mp3, .wav, .m4a) для добавления в эту папку.');
      return;
    }
    setCustomFolderModalOpen(false);
    const dataTransfer = new DataTransfer();
    for (const f of customFolderFiles) {
      dataTransfer.items.add(f);
    }
    const folderName = newCustomFolderName.trim();
    const sec = newCustomFolderSection;
    setNewCustomFolderName('');
    setCustomFolderFiles([]);
    await handleBatchAudioUpload(dataTransfer.files, activeTab, folderName, sec);
  };

  const openModalPreset = (mode: 'file' | 'url') => {
    setAddMode(mode);
    setSection(currentTabMeta.targetSection);
    setSpeaker(currentTabMeta.defaultSpeaker);
    setSeries(currentTabMeta.defaultSeries);
    setModalOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (addMode === 'file') {
        if (!selectedFile) {
          onNotify('Выберите MP3, WAV, M4A или OGG файл.');
          return;
        }
        const saved = await addUserAudioFile(selectedFile, {
          title: title.trim() || cleanTrackTitle(selectedFile.name),
          artistOrSpeaker: speaker,
          series,
          section,
          description,
        });
        if (!saved) {
          onNotify('Файл пропущен (дубликат).');
          return;
        }
        onNotify('Аудиофайл сохранён офлайн.');
      } else {
        const trimmedUrl = audioUrl.trim();
        if (!trimmedUrl || !/^https?:\/\//i.test(trimmedUrl)) {
          onNotify('Укажите корректную прямую ссылку https://… на аудиофайл.');
          return;
        }
        if (!title.trim()) {
          onNotify('Введите название записи.');
          return;
        }
        await addUserAudioUrl({
          title,
          artistOrSpeaker: speaker,
          series,
          section,
          description,
          audioUrl: trimmedUrl,
        });
        onNotify('Аудиоссылка добавлена.');
      }
      setTitle('');
      setDescription('');
      setAudioUrl('');
      setSelectedFile(null);
      if (singleFileRef.current) singleFileRef.current.value = '';
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleRowPlay = (item: EternityAudioItem, queue: EternityAudioItem[]) => {
    if (currentAudio?.id === item.id) {
      togglePlayPause();
    } else {
      void playAudioItem(item, queue);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hidden File Pickers */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus"
        onChange={(e) => void handleBatchAudioUpload(e.target.files, activeTab)}
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
      />
      <input
        ref={multiFilesInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus"
        onChange={(e) => void handleBatchAudioUpload(e.target.files, activeTab)}
        className="hidden"
      />
      <input
        ref={targetFolderInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus"
        onChange={(e) => {
          if (!targetFolderUploadName) return;
          void handleBatchAudioUpload(e.target.files, activeTab, targetFolderUploadName);
          setTargetFolderUploadName(null);
        }}
        className="hidden"
      />

      {/* Compact Header */}
      <section className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-saffron font-medium">
              Аудиоплеер · Офлайн-хранилище
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-ink">
              Моя музыка, Киртан и Лекции
            </h1>
            <p className="text-xs sm:text-sm text-graphite leading-relaxed max-w-2xl">
              Создавайте свои папки, подписывайте их и загружайте файлы прямо с телефона. Записи играют подряд друг за другом офлайн.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-graphite shrink-0">
            Всего записей: <strong className="text-ink">{audioItems.length}</strong>
          </span>
        </div>

        {/* Dedicated Separate Section Tabs */}
        <nav aria-label="Разделы аудио" className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 pt-1">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            const Icon = t.id === 'user' ? Music : t.id === 'kirtan' ? Headphones : t.id === 'lectures' ? Mic : Headphones;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center justify-center sm:justify-start gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-saffron-solid text-on-accent border-transparent shadow-sm'
                    : 'bg-paper text-ink border-rule hover:bg-sand'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.label}</span>
                <span className={`font-mono-tabular text-[11px] ${active ? 'opacity-90' : 'text-graphite'}`}>
                  {tabCounts[t.id]}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Action Bar with Custom Folder Creation */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-rule">
          <button
            type="button"
            onClick={() => {
              setNewCustomFolderName('');
              setCustomFolderFiles([]);
              setNewCustomFolderSection(currentTabMeta.targetSection);
              setCustomFolderModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer shadow-sm"
          >
            <FolderPlus className="w-4 h-4" />
            + Создать свою папку
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-60 cursor-pointer"
          >
            {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderUp className="w-3.5 h-3.5 text-saffron" />}
            Загрузить папку
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => multiFilesInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-60 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-saffron" />
            Выбрать файлы MP3
          </button>

          <button
            type="button"
            onClick={() => setTelegramOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#229ED9] text-white rounded-lg hover:opacity-90 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Из Telegram
          </button>

          <button
            type="button"
            onClick={() => openModalPreset('url')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-paper border border-rule text-ink rounded-lg hover:bg-sand cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-saffron" />
            По ссылке
          </button>

          {playableVisible.length > 0 && (
            <button
              type="button"
              onClick={() => void playAudioItem(playableVisible[0], playableVisible)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-teal-solid text-on-accent rounded-lg hover:opacity-90 cursor-pointer ml-auto"
            >
              <Play className="w-3.5 h-3.5" />
              Слушать всё ({playableVisible.length})
            </button>
          )}
        </div>

        {importing && (
          <div className="flex items-center gap-2 text-xs text-saffron font-medium pt-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span className="truncate">{importProgress}</span>
          </div>
        )}
      </section>

      {/* Vertical Column Playlists (Grouped by Folder) */}
      {visibleItems.length === 0 ? (
        <div className="py-14 px-5 text-center space-y-3 border border-dashed border-rule rounded-2xl bg-sheet/70">
          <Music className="w-9 h-9 text-saffron mx-auto" />
          <p className="font-display text-2xl font-semibold text-ink">
            Раздел «{currentTabMeta.label}» пока пуст
          </p>
          <p className="text-xs sm:text-sm text-graphite max-w-md mx-auto leading-relaxed">
            Создайте свою папку или загрузите MP3-файлы прямо с телефона. Они выстроятся удобным списком и будут играть офлайн.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setNewCustomFolderName('');
                setCustomFolderFiles([]);
                setNewCustomFolderSection(currentTabMeta.targetSection);
                setCustomFolderModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              Создать свою папку
            </button>
            <button
              type="button"
              onClick={() => multiFilesInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
            >
              <Upload className="w-4 h-4 text-saffron" />
              Выбрать файлы MP3
            </button>
            <button
              type="button"
              onClick={() => setTelegramOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#229ED9] text-white rounded-lg hover:opacity-90 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Скачать из Telegram
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedItems.map(({ folder, items }) => {
            const folderPlayable = items.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl));
            return (
              <section key={folder} className="rounded-2xl border border-rule bg-sheet overflow-hidden">
                {/* Folder / Group Header with "+ Добавить файлы" button */}
                <div className="px-4 py-3 sm:px-5 bg-sand/55 border-b border-rule flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <Music className="w-4 h-4 text-saffron shrink-0" />
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-ink truncate">
                      {folder}
                    </h2>
                    <span className="text-[11px] font-mono-tabular text-graphite shrink-0">
                      ({items.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetFolderUploadName(folder);
                        targetFolderInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-paper border border-rule text-ink rounded-lg hover:bg-sand cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-saffron" />
                      Добавить файлы в папку
                    </button>

                    {folderPlayable.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void playAudioItem(folderPlayable[0], folderPlayable)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Слушать
                      </button>
                    )}
                  </div>
                </div>

                {/* Vertical Column Track List */}
                <div className="divide-y divide-rule">
                  {items.map((item, idx) => {
                    const isDirectPlayable = Boolean(item.hasLocalBlob || item.audioUrl);
                    const active = currentAudio?.id === item.id;
                    const highlighted = highlightId === item.id;
                    const liked = isFavorited(bookmarks, 'audio', item.id);

                    return (
                      <article
                        key={item.id}
                        className={`px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-center gap-3 transition-colors ${
                          highlighted ? 'bg-sand/85' : active ? 'bg-saffron/8' : 'hover:bg-paper/60'
                        }`}
                      >
                        {isDirectPlayable ? (
                          <button
                            type="button"
                            onClick={() => handleRowPlay(item, items)}
                            aria-label={active && isPlaying ? `Пауза: ${item.title}` : `Воспроизвести: ${item.title}`}
                            className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              active
                                ? 'bg-saffron-solid text-on-accent'
                                : 'bg-sand text-saffron hover:bg-saffron-solid hover:text-on-accent'
                            }`}
                          >
                            {active && isPlaying ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4 ml-0.5" />
                            )}
                          </button>
                        ) : (
                          <span className="w-10 h-10 rounded-full bg-sand text-graphite inline-flex items-center justify-center shrink-0 text-xs font-mono-tabular">
                            {idx + 1}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => isDirectPlayable && handleRowPlay(item, items)}
                          className={`min-w-0 flex-1 text-left ${isDirectPlayable ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <h3 className={`text-sm sm:text-base font-semibold truncate ${active ? 'text-saffron' : 'text-ink'}`}>
                            {item.title}
                          </h3>
                          <p className="text-[11px] text-graphite truncate flex items-center gap-1.5">
                            <span>{idx + 1}.</span>
                            <span>{item.artistOrSpeaker}</span>
                            <span>·</span>
                            <span className="font-mono-tabular">{item.durationLabel}</span>
                            {item.hasLocalBlob && (
                              <span className="text-teal font-medium">· Офлайн</span>
                            )}
                          </p>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {item.sourcePageUrl && (
                            <a
                              href={item.sourcePageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Открыть источник MP3"
                              className="p-2 rounded-lg text-graphite hover:text-saffron hover:bg-sand"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}

                          <button
                            type="button"
                            aria-label={liked ? 'Убрать из избранного' : 'Добавить в избранное'}
                            onClick={() => {
                              void toggleBookmark(favKey('audio', item.id));
                              onNotify(liked ? 'Убрано из избранного.' : 'Добавлено в «Избранное → Музыка».');
                            }}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              liked
                                ? 'text-maroon bg-sand'
                                : 'text-graphite hover:text-maroon hover:bg-sand'
                            }`}
                          >
                            <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
                          </button>

                          {item.isUserAdded && (
                            <button
                              type="button"
                              onClick={() => {
                                void deleteUserAudio(item.id);
                                onNotify('Аудиозапись удалена.');
                              }}
                              aria-label={`Удалить ${item.title}`}
                              className="p-2 text-graphite hover:text-maroon hover:bg-sand rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal: Create Custom Folder and Upload Files */}
      {customFolderModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Создать свою папку"
        >
          <div className="w-full max-w-lg rounded-2xl bg-sheet border border-rule p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink">Создать свою папку</h2>
                <p className="text-xs text-graphite mt-0.5">
                  Придумайте название папки и выберите аудиофайлы с телефона.
                </p>
              </div>
              <button
                type="button"
                aria-label="Закрыть окно"
                onClick={() => setCustomFolderModalOpen(false)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateCustomFolderSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink">Название папки / альбома</label>
                <input
                  type="text"
                  required
                  value={newCustomFolderName}
                  onChange={(e) => setNewCustomFolderName(e.target.value)}
                  placeholder="например, Мои любимые лекции или Киртаны 2027"
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink">Раздел в приложении</label>
                <select
                  value={newCustomFolderSection}
                  onChange={(e) => setNewCustomFolderSection(e.target.value as AudioSection)}
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink cursor-pointer"
                >
                  <option value="user">Моя музыка</option>
                  <option value="kirtan">Киртан</option>
                  <option value="lectures">Лекции</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink">Выберите аудиофайлы (.mp3, .wav, .m4a)</label>
                <input
                  ref={customFolderInputRef}
                  type="file"
                  multiple
                  required
                  accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac"
                  onChange={(e) => {
                    const files = e.target.files ? Array.from(e.target.files) : [];
                    setCustomFolderFiles(files);
                  }}
                  className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron hover:file:bg-rule cursor-pointer"
                />
                {customFolderFiles.length > 0 && (
                  <p className="text-[11px] text-teal font-medium pt-1">
                    Выбрано файлов: {customFolderFiles.length}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCustomFolderModalOpen(false)}
                  className="px-4 py-2 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
                >
                  Создать папку и загрузить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Single Audio File or Link */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Добавить аудиозапись"
        >
          <div className="w-full max-w-lg rounded-2xl bg-sheet border border-rule p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink">Добавить аудио</h2>
                <p className="text-xs text-graphite mt-0.5">
                  Сохранится офлайн в выбранный раздел.
                </p>
              </div>
              <button
                type="button"
                aria-label="Закрыть окно"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex border-b border-rule text-xs sm:text-sm font-medium">
              <button
                type="button"
                onClick={() => setAddMode('file')}
                className={`px-4 py-2 border-b-2 cursor-pointer ${
                  addMode === 'file' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Файл MP3 (офлайн)
              </button>
              <button
                type="button"
                onClick={() => setAddMode('url')}
                className={`px-4 py-2 border-b-2 cursor-pointer ${
                  addMode === 'url' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Прямая ссылка
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveModal(e)} className="space-y-3.5">
              {addMode === 'file' ? (
                <input
                  ref={singleFileRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setSelectedFile(f);
                    if (f && !title.trim()) setTitle(cleanTrackTitle(f.name));
                  }}
                  className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron"
                />
              ) : (
                <input
                  type="url"
                  required
                  value={audioUrl}
                  onChange={(e) => setAudioUrl(e.target.value)}
                  placeholder="https://example.org/song.mp3"
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                />
              )}

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название мелодии или лекции"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value as AudioSection)}
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                >
                  <option value="user">Моя музыка</option>
                  <option value="kirtan">Киртан</option>
                  <option value="lectures">Лекции</option>
                </select>
                <input
                  type="text"
                  value={series}
                  onChange={(e) => setSeries(e.target.value)}
                  placeholder="Папка / альбом"
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                />
              </div>

              <input
                type="text"
                value={speaker}
                onChange={(e) => setSpeaker(e.target.value)}
                placeholder="Исполнитель или лектор"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Сохранение…' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <TelegramImportModal
        open={telegramOpen}
        kind="audio"
        onClose={() => setTelegramOpen(false)}
        onNotify={onNotify}
        onImportFile={async (file, meta) => {
          const saved = await addUserAudioFile(file, {
            title: meta.title || cleanTrackTitle(file.name),
            artistOrSpeaker: meta.authorOrArtist || 'Telegram',
            series: meta.channelName ? `Telegram · ${meta.channelName}` : 'Моя музыка',
            section: 'user',
            description: `Загружено из Telegram (${meta.channelName || 'Telegram'}) · сохранено офлайн.`,
          });
          if (saved) {
            setActiveTab('user');
            return true;
          }
          return false;
        }}
      />
    </div>
  );
}
