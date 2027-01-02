import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Folder,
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
import {
  addCustomAudioFolder,
  deleteCustomAudioFolder,
  loadCustomAudioFolders,
  subscribeCustomAudioFolders,
  type CustomAudioFolder,
} from '../../lib/audioFolders';
import { favKey, isFavorited } from '../../lib/favorites';
import { TelegramImportModal } from './TelegramImportModal';
import type { AudioSection, EternityAudioItem } from '../../types/eternity';

interface AudioSettingsModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type AudioTab = 'user' | 'kirtan' | 'lectures' | 'all';

const TABS: {
  id: AudioTab;
  label: string;
  targetSection: AudioSection;
  defaultSpeaker: string;
  defaultSeries: string;
}[] = [
  { id: 'user', label: 'Моя музыка', targetSection: 'user', defaultSpeaker: 'Моя музыка', defaultSeries: 'Моя музыка' },
  { id: 'kirtan', label: 'Киртан', targetSection: 'kirtan', defaultSpeaker: 'Киртан', defaultSeries: 'Киртаны и бхаджаны' },
  { id: 'lectures', label: 'Лекции', targetSection: 'lectures', defaultSpeaker: 'Шрила Прабхупада', defaultSeries: 'Лекции' },
  { id: 'all', label: 'Всё', targetSection: 'user', defaultSpeaker: 'Моя музыка', defaultSeries: 'Моя музыка' },
];

export function AudioSettingsModal({ open, onClose, onNotify }: AudioSettingsModalProps) {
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
  const [customFolders, setCustomFolders] = useState<CustomAudioFolder[]>(() => loadCustomAudioFolders());
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [telegramOpen, setTelegramOpen] = useState(false);
  const [addMode, setAddMode] = useState<'file' | 'url'>('file');

  // Custom folder creation modal state (can create empty folder OR with files immediately)
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderSection, setNewFolderSection] = useState<AudioSection>('user');
  const [newFolderFiles, setNewFolderFiles] = useState<File[]>([]);
  const customFolderInputRef = useRef<HTMLInputElement | null>(null);

  // Direct target folder upload
  const [targetFolderUpload, setTargetFolderUpload] = useState<{ name: string; section: AudioSection } | null>(null);
  const targetFolderInputRef = useRef<HTMLInputElement | null>(null);

  // Single add form state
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

  useEffect(() => {
    setCustomFolders(loadCustomAudioFolders());
    return subscribeCustomAudioFolders(setCustomFolders);
  }, []);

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

  // Merge custom user-created folders (even empty ones!) with folders derived from tracks
  const groupedFolders = useMemo(() => {
    const map = new Map<string, { folder: string; section: AudioSection; customId?: string; items: EternityAudioItem[] }>();

    for (const cf of customFolders) {
      const inTab =
        activeTab === 'all' ||
        (activeTab === 'user' && cf.section === 'user') ||
        (activeTab === 'kirtan' && (cf.section === 'kirtan' || cf.section === 'music')) ||
        (activeTab === 'lectures' && (cf.section === 'lectures' || cf.section === 'lndas'));
      if (!inTab) continue;
      map.set(cf.name.toLowerCase(), {
        folder: cf.name,
        section: cf.section,
        customId: cf.id,
        items: [],
      });
    }

    for (const item of visibleItems) {
      const folderName = item.series?.trim() || item.sectionLabel || 'Без папки';
      const key = folderName.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(key, {
          folder: folderName,
          section: item.section,
          items: [item],
        });
      }
    }

    return Array.from(map.values());
  }, [customFolders, visibleItems, activeTab]);

  const playableVisible = useMemo(
    () => visibleItems.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl)),
    [visibleItems]
  );

  if (!open) return null;

  const handleBatchAudioUpload = async (
    fileList: FileList | null,
    targetTab: AudioTab,
    customFolder?: string,
    customSection?: AudioSection
  ) => {
    if (!fileList || fileList.length === 0) return;
    const targetMeta = TABS.find((t) => t.id === targetTab) || TABS[0];
    const audioFiles = sortFilesNaturally(Array.from(fileList).filter(isAudioFile));

    if (audioFiles.length === 0) {
      onNotify('В выбранных файлах не найдено аудио (.mp3, .m4a, .wav, .ogg, .flac).');
      return;
    }

    const sec = customSection || targetMeta.targetSection;
    if (customFolder?.trim()) {
      addCustomAudioFolder(customFolder.trim(), sec);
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
        addCustomAudioFolder(folderName, sec);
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

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newFolderName.trim();
    if (!cleanName) {
      onNotify('Введите название папки.');
      return;
    }
    const sec = newFolderSection;
    addCustomAudioFolder(cleanName, sec);

    if (newFolderFiles.length === 0) {
      setFolderModalOpen(false);
      setNewFolderName('');
      onNotify(`Папка «${cleanName}» создана и появилась в разделе «Аудио».`);
      return;
    }

    setFolderModalOpen(false);
    const dataTransfer = new DataTransfer();
    for (const f of newFolderFiles) {
      dataTransfer.items.add(f);
    }
    setNewFolderName('');
    setNewFolderFiles([]);
    await handleBatchAudioUpload(dataTransfer.files, activeTab, cleanName, sec);
  };

  const openAddPreset = (mode: 'file' | 'url') => {
    setAddMode(mode);
    setSection(currentTabMeta.targetSection);
    setSpeaker(currentTabMeta.defaultSpeaker);
    setSeries(currentTabMeta.defaultSeries);
    setAddModalOpen(true);
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (series.trim()) {
        addCustomAudioFolder(series.trim(), section);
      }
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
      setAddModalOpen(false);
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Аудио — настройки, папки и загрузка"
      onClick={onClose}
    >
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
          if (!targetFolderUpload) return;
          const target = targetFolderUpload;
          setTargetFolderUpload(null);
          void handleBatchAudioUpload(e.target.files, activeTab, target.name, target.section);
        }}
        className="hidden"
      />

      <div
        className="w-full max-w-3xl rounded-t-3xl sm:rounded-2xl bg-sheet border border-rule shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-rule rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-rule flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0 shadow-sm">
              <Headphones className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink leading-tight">
                Аудио
              </h2>
              <p className="text-xs text-graphite mt-0.5">
                Настройки аудио, создание папок, загрузка MP3 и импорт из Telegram · всего записей:{' '}
                <strong className="text-ink font-mono-tabular">{audioItems.length}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Закрыть настройки аудио"
            onClick={onClose}
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-graphite hover:text-ink hover:bg-sand cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls & Tabs */}
        <div className="px-4 sm:px-6 py-3 border-b border-rule bg-paper/50 space-y-3 shrink-0">
          <nav aria-label="Разделы аудио" className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {TABS.map((t) => {
              const active = activeTab === t.id;
              const Icon = t.id === 'user' ? Music : t.id === 'kirtan' ? Headphones : t.id === 'lectures' ? Mic : Headphones;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-saffron-solid text-on-accent border-transparent shadow-sm'
                      : 'bg-sheet text-ink border-rule hover:bg-sand'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.label}</span>
                  <span className={`font-mono-tabular text-[11px] ${active ? 'opacity-90' : 'text-graphite'}`}>
                    {tabCounts[t.id]}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNewFolderName('');
                setNewFolderFiles([]);
                setNewFolderSection(currentTabMeta.targetSection);
                setFolderModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer shadow-sm"
            >
              <FolderPlus className="w-4 h-4" />
              Создать папку
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-60 cursor-pointer"
            >
              {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderUp className="w-3.5 h-3.5 text-saffron" />}
              Загрузить папку
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={() => multiFilesInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-60 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-saffron" />
              Файлы MP3
            </button>

            <button
              type="button"
              onClick={() => setTelegramOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#229ED9] text-white rounded-lg hover:opacity-90 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Из Telegram
            </button>

            <button
              type="button"
              onClick={() => openAddPreset('url')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sheet border border-rule text-ink rounded-lg hover:bg-sand cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-saffron" />
              По ссылке
            </button>

            {playableVisible.length > 0 && (
              <button
                type="button"
                onClick={() => void playAudioItem(playableVisible[0], playableVisible)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-teal-solid text-on-accent rounded-lg hover:opacity-90 cursor-pointer ml-auto"
              >
                <Play className="w-3.5 h-3.5" />
                Слушать всё ({playableVisible.length})
              </button>
            )}
          </div>

          {importing && (
            <div className="flex items-center gap-2 text-xs text-saffron font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span className="truncate">{importProgress}</span>
            </div>
          )}
        </div>

        {/* Scrollable Folder & Track Management Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {groupedFolders.length === 0 ? (
            <div className="py-12 px-5 text-center space-y-3 border border-dashed border-rule rounded-2xl bg-paper/60">
              <Music className="w-9 h-9 text-saffron mx-auto" />
              <p className="font-display text-2xl font-semibold text-ink">
                В разделе «{currentTabMeta.label}» пока нет папок
              </p>
              <p className="text-xs sm:text-sm text-graphite max-w-md mx-auto">
                Создайте свою папку (она сразу появится внизу в разделе «Аудио») или загрузите аудиофайлы с телефона или из Telegram.
              </p>
            </div>
          ) : (
            groupedFolders.map(({ folder, section: fSec, customId, items }) => {
              const folderPlayable = items.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl));
              return (
                <section key={`${folder}-${fSec}`} className="rounded-2xl border border-rule bg-paper overflow-hidden">
                  <div className="px-4 py-3 bg-sand/55 border-b border-rule flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <Folder className="w-4 h-4 text-saffron shrink-0" />
                      <h3 className="font-display text-xl font-semibold text-ink truncate">
                        {folder}
                      </h3>
                      <span className="text-[11px] font-mono-tabular text-graphite shrink-0">
                        ({items.length})
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setTargetFolderUpload({ name: folder, section: fSec });
                          targetFolderInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-sheet border border-rule text-ink rounded-lg hover:bg-sand cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-saffron" />
                        В папку
                      </button>

                      {folderPlayable.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void playAudioItem(folderPlayable[0], folderPlayable)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          Слушать
                        </button>
                      )}

                      {customId && items.length === 0 && (
                        <button
                          type="button"
                          aria-label={`Удалить папку ${folder}`}
                          onClick={() => {
                            deleteCustomAudioFolder(customId);
                            onNotify(`Папка «${folder}» удалена.`);
                          }}
                          className="p-1.5 text-graphite hover:text-maroon hover:bg-sand rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {items.length === 0 ? (
                    <div className="px-4 py-4 text-xs text-graphite flex items-center justify-between gap-2">
                      <span>Папка создана и видна внизу в «Аудио». Пока пуста.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setTargetFolderUpload({ name: folder, section: fSec });
                          targetFolderInputRef.current?.click();
                        }}
                        className="text-saffron font-semibold hover:underline whitespace-nowrap cursor-pointer"
                      >
                        + Добавить MP3
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-rule">
                      {items.map((item, idx) => {
                        const isDirectPlayable = Boolean(item.hasLocalBlob || item.audioUrl);
                        const active = currentAudio?.id === item.id;
                        const liked = isFavorited(bookmarks, 'audio', item.id);
                        return (
                          <div
                            key={item.id}
                            className={`px-3.5 py-2.5 flex items-center gap-2.5 transition-colors ${
                              active ? 'bg-saffron/10' : 'hover:bg-sheet/80'
                            }`}
                          >
                            {isDirectPlayable ? (
                              <button
                                type="button"
                                onClick={() => handleRowPlay(item, items)}
                                aria-label={active && isPlaying ? `Пауза: ${item.title}` : `Воспроизвести: ${item.title}`}
                                className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer ${
                                  active
                                    ? 'bg-saffron-solid text-on-accent'
                                    : 'bg-sand text-saffron hover:bg-saffron-solid hover:text-on-accent'
                                }`}
                              >
                                {active && isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                              </button>
                            ) : (
                              <span className="w-9 h-9 rounded-full bg-sand text-graphite inline-flex items-center justify-center shrink-0 text-xs font-mono-tabular">
                                {idx + 1}
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className={`text-sm font-semibold truncate ${active ? 'text-saffron' : 'text-ink'}`}>
                                {item.title}
                              </p>
                              <p className="text-[11px] text-graphite truncate">
                                {item.artistOrSpeaker} · {item.durationLabel}
                                {item.hasLocalBlob ? ' · Офлайн' : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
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
                                aria-label={liked ? 'Убрать из избранного' : 'В избранное'}
                                onClick={() => {
                                  void toggleBookmark(favKey('audio', item.id));
                                  onNotify(liked ? 'Убрано из избранного.' : 'Добавлено в избранное.');
                                }}
                                className={`p-2 rounded-lg cursor-pointer ${
                                  liked ? 'text-maroon bg-sand' : 'text-graphite hover:text-maroon hover:bg-sand'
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
                                  className="p-2 text-graphite hover:text-maroon hover:bg-sand rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-rule flex items-center justify-end bg-paper/60 shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover cursor-pointer min-h-[40px]"
          >
            Готово
          </button>
        </div>
      </div>

      {/* Sub-modal: Create Custom Folder */}
      {folderModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Создать свою папку"
          onClick={(e) => {
            e.stopPropagation();
            setFolderModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-sheet border border-rule p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-2xl font-semibold text-ink">Новая папка аудио</h3>
                <p className="text-xs text-graphite mt-0.5">
                  Сразу появится внизу в разделе «Аудио». Файлы можно добавить сейчас или позже.
                </p>
              </div>
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => setFolderModalOpen(false)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateFolderSubmit(e)} className="space-y-3.5">
              <input
                type="text"
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Название папки, например: Мои киртаны"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink"
              />

              <select
                value={newFolderSection}
                onChange={(e) => setNewFolderSection(e.target.value as AudioSection)}
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink cursor-pointer"
              >
                <option value="user">Моя музыка</option>
                <option value="kirtan">Киртан</option>
                <option value="lectures">Лекции</option>
              </select>

              <div className="space-y-1">
                <label className="text-xs font-medium text-ink">Файлы MP3 (необязательно)</label>
                <input
                  ref={customFolderInputRef}
                  type="file"
                  multiple
                  accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac"
                  onChange={(e) => setNewFolderFiles(e.target.files ? Array.from(e.target.files) : [])}
                  className="block w-full text-xs text-graphite file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron cursor-pointer"
                />
                {newFolderFiles.length > 0 && (
                  <p className="text-[11px] text-teal font-medium">Выбрано файлов: {newFolderFiles.length}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFolderModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
                >
                  {newFolderFiles.length > 0 ? 'Создать и загрузить' : 'Создать папку'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sub-modal: Add Single Audio File or Link */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Добавить аудио"
          onClick={(e) => {
            e.stopPropagation();
            setAddModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-sheet border border-rule p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-2xl font-semibold text-ink">Добавить аудио</h3>
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => setAddModalOpen(false)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex border-b border-rule text-xs font-medium">
              <button
                type="button"
                onClick={() => setAddMode('file')}
                className={`px-3.5 py-2 border-b-2 cursor-pointer ${
                  addMode === 'file' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Файл MP3
              </button>
              <button
                type="button"
                onClick={() => setAddMode('url')}
                className={`px-3.5 py-2 border-b-2 cursor-pointer ${
                  addMode === 'url' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Прямая ссылка
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveSingle(e)} className="space-y-3">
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
                  className="block w-full text-xs text-graphite file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron"
                />
              ) : (
                <input
                  type="url"
                  required
                  value={audioUrl}
                  onChange={(e) => setAudioUrl(e.target.value)}
                  placeholder="https://example.org/song.mp3"
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink"
                />
              )}

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название мелодии или лекции"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value as AudioSection)}
                  className="w-full px-3 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink"
                >
                  <option value="user">Моя музыка</option>
                  <option value="kirtan">Киртан</option>
                  <option value="lectures">Лекции</option>
                </select>
                <input
                  type="text"
                  value={series}
                  onChange={(e) => setSeries(e.target.value)}
                  placeholder="Папка"
                  className="w-full px-3 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink"
                />
              </div>

              <input
                type="text"
                value={speaker}
                onChange={(e) => setSpeaker(e.target.value)}
                placeholder="Исполнитель или лектор"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-xl text-ink"
              />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 text-xs text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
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
          const folderName = meta.channelName ? `Telegram · ${meta.channelName}` : 'Моя музыка';
          addCustomAudioFolder(folderName, 'user');
          const saved = await addUserAudioFile(file, {
            title: meta.title || cleanTrackTitle(file.name),
            artistOrSpeaker: meta.authorOrArtist || 'Telegram',
            series: folderName,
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
