import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Folder,
  Headphones,
  Heart,
  Music,
  Pause,
  Play,
  Settings,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import {
  loadCustomAudioFolders,
  subscribeCustomAudioFolders,
  type CustomAudioFolder,
} from '../../lib/audioFolders';
import { favKey, isFavorited } from '../../lib/favorites';
import type { AudioSection, EternityAudioItem } from '../../types/eternity';

interface AudioViewProps {
  highlightId?: string | null;
  onOpenAudioSettings: () => void;
  onNotify: (msg: string) => void;
}

interface FolderCardData {
  key: string;
  name: string;
  section: AudioSection;
  sectionLabel: string;
  isCustom: boolean;
  items: EternityAudioItem[];
  playableCount: number;
}

const SECTION_LABELS: Record<AudioSection, string> = {
  user: 'Моя папка',
  music: 'Музыка и бхаджаны',
  kirtan: 'Киртаны и бхаджаны',
  lectures: 'Лекции',
  lndas: 'Лекции',
  lakshmi: 'Лакшми-Нараяна',
};

const CORE_PRABHUPADA_KEY = 'core:prabhupada';
const CORE_LAKSHMI_KEY = 'core:lakshmi';
const CORE_KIRTAN_KEY = 'core:kirtan';

function getCoreFolderKeyForItem(item: EternityAudioItem): string | null {
  if (item.section === 'kirtan') return CORE_KIRTAN_KEY;
  if (item.section === 'music' && /киртан|kirtan|джапа/i.test(`${item.series || ''} ${item.title}`)) {
    return CORE_KIRTAN_KEY;
  }
  if (item.section === 'lakshmi' || item.section === 'lndas') {
    return CORE_LAKSHMI_KEY;
  }
  if (item.section === 'lectures' || item.section === 'music') {
    return CORE_PRABHUPADA_KEY;
  }
  return null;
}

export function AudioView({ highlightId, onOpenAudioSettings, onNotify }: AudioViewProps) {
  const {
    audioItems,
    currentAudio,
    isPlaying,
    playAudioItem,
    togglePlayPause,
    bookmarks,
    toggleBookmark,
  } = useEternity();

  const [customFolders, setCustomFolders] = useState<CustomAudioFolder[]>(() => loadCustomAudioFolders());
  const [selectedFolderKey, setSelectedFolderKey] = useState<string | null>(null);

  useEffect(() => {
    setCustomFolders(loadCustomAudioFolders());
    return subscribeCustomAudioFolders(setCustomFolders);
  }, []);

  // Only 3 built-in folders (Шрила Прабхупада, Лакшми Нараяна, Киртан)
  // + every custom folder created by the user in Audio settings.
  const folders = useMemo<FolderCardData[]>(() => {
    const corePrabhupada: FolderCardData = {
      key: CORE_PRABHUPADA_KEY,
      name: 'Шрила Прабхупада',
      section: 'lectures',
      sectionLabel: 'Лекции и бхаджаны',
      isCustom: false,
      items: [],
      playableCount: 0,
    };
    const coreLakshmi: FolderCardData = {
      key: CORE_LAKSHMI_KEY,
      name: 'Лакшми Нараяна',
      section: 'lakshmi',
      sectionLabel: 'Стотры, мантры и лекции',
      isCustom: false,
      items: [],
      playableCount: 0,
    };
    const coreKirtan: FolderCardData = {
      key: CORE_KIRTAN_KEY,
      name: 'Киртан',
      section: 'kirtan',
      sectionLabel: 'Киртаны и воспевание',
      isCustom: false,
      items: [],
      playableCount: 0,
    };

    const coreMap = new Map<string, FolderCardData>([
      [CORE_PRABHUPADA_KEY, corePrabhupada],
      [CORE_LAKSHMI_KEY, coreLakshmi],
      [CORE_KIRTAN_KEY, coreKirtan],
    ]);

    const customByNormName = new Map<string, FolderCardData>();
    for (const cf of customFolders) {
      const norm = cf.name.trim().toLowerCase();
      if (!norm) continue;
      if (customByNormName.has(norm)) continue;
      customByNormName.set(norm, {
        key: `custom:${norm}`,
        name: cf.name.trim(),
        section: cf.section,
        sectionLabel: SECTION_LABELS[cf.section] || 'Моя папка',
        isCustom: true,
        items: [],
        playableCount: 0,
      });
    }

    for (const item of audioItems) {
      const isPlayable = Boolean(item.hasLocalBlob || item.audioUrl);
      const normSeries = (item.series || '').trim().toLowerCase();
      const matchedCustom = normSeries ? customByNormName.get(normSeries) : undefined;

      if (matchedCustom) {
        matchedCustom.items.push(item);
        if (isPlayable) matchedCustom.playableCount += 1;
        continue;
      }

      const coreKey = getCoreFolderKeyForItem(item);
      if (coreKey) {
        const bucket = coreMap.get(coreKey);
        if (bucket) {
          bucket.items.push(item);
          if (isPlayable) bucket.playableCount += 1;
        }
      }
    }

    return [
      corePrabhupada,
      coreLakshmi,
      coreKirtan,
      ...Array.from(customByNormName.values()).sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    ];
  }, [customFolders, audioItems]);

  // If a global/voice search highlighted an audio item, automatically open its matching folder
  useEffect(() => {
    if (!highlightId) return;
    const hit = audioItems.find((a) => a.id === highlightId);
    if (!hit) return;
    const normSeries = (hit.series || '').trim().toLowerCase();
    const matchedCustom = folders.find((f) => f.isCustom && f.key === `custom:${normSeries}`);
    if (matchedCustom) {
      setSelectedFolderKey(matchedCustom.key);
      return;
    }
    const coreKey = getCoreFolderKeyForItem(hit);
    if (coreKey) {
      setSelectedFolderKey(coreKey);
    }
  }, [highlightId, audioItems, folders]);

  const activeFolder = selectedFolderKey
    ? folders.find((f) => f.key === selectedFolderKey) ?? null
    : null;

  const displayedTracks = useMemo(() => {
    if (activeFolder) return activeFolder.items;
    return audioItems.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl));
  }, [activeFolder, audioItems]);

  const playableDisplayed = useMemo(
    () => displayedTracks.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl)),
    [displayedTracks]
  );

  const handleRowPlay = (item: EternityAudioItem, queue: EternityAudioItem[]) => {
    if (currentAudio?.id === item.id) {
      togglePlayPause();
    } else {
      void playAudioItem(item, queue.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl)));
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="min-w-0">
          {activeFolder ? (
            <button
              type="button"
              onClick={() => setSelectedFolderKey(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-saffron hover:underline mb-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Все папки
            </button>
          ) : (
            <p className="text-[11px] uppercase tracking-[0.16em] text-saffron font-medium">
              Аудио · Папки и музыка
            </p>
          )}
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight truncate">
            {activeFolder ? activeFolder.name : 'Аудио'}
          </h1>
          <p className="text-xs text-graphite mt-0.5">
            {activeFolder
              ? `${activeFolder.sectionLabel} · записей: ${activeFolder.items.length}`
              : `Папок: ${folders.length} · доступно для прослушивания: ${displayedTracks.length}`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {playableDisplayed.length > 0 && (
            <button
              type="button"
              onClick={() => void playAudioItem(playableDisplayed[0], playableDisplayed)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Слушать ({playableDisplayed.length})
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAudioSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-sand text-ink hover:bg-rule rounded-xl cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-saffron" />
            Настройки аудио
          </button>
        </div>
      </section>

      {/* Folders Column (Шрила Прабхупада, Лакшми Нараяна, Киртан + пользовательские папки из настроек) */}
      {!activeFolder && (
        <section aria-label="Папки с аудио" className="space-y-3">
          {folders.length === 0 ? (
            <div className="py-14 px-5 text-center space-y-3 border border-dashed border-rule rounded-2xl bg-sheet/70">
              <Headphones className="w-10 h-10 text-saffron mx-auto" />
              <p className="font-display text-2xl font-semibold text-ink">Папок пока нет</p>
              <p className="text-xs sm:text-sm text-graphite max-w-md mx-auto">
                Откройте меню ⋮ → «Аудио», чтобы создать свои папки и загрузить музыку.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {folders.map((folder) => {
                const isActivePlaying =
                  currentAudio &&
                  isPlaying &&
                  folder.items.some((i) => i.id === currentAudio.id);

                return (
                  <article
                    key={folder.key}
                    onClick={() => setSelectedFolderKey(folder.key)}
                    className={`group rounded-2xl border p-3.5 sm:p-4 flex items-center gap-3.5 transition-all cursor-pointer ${
                      isActivePlaying
                        ? 'bg-saffron/10 border-saffron shadow-sm'
                        : 'bg-sheet border-rule hover:border-saffron/60 hover:bg-paper/70'
                    }`}
                  >
                    <span
                      className={`w-12 h-12 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors ${
                        isActivePlaying
                          ? 'bg-saffron-solid text-on-accent'
                          : 'bg-sand text-saffron group-hover:bg-saffron-solid group-hover:text-on-accent'
                      }`}
                    >
                      <Folder className="w-6 h-6" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-xl font-semibold text-ink truncate leading-snug group-hover:text-saffron transition-colors">
                        {folder.name}
                      </h2>
                      <p className="text-[11px] text-graphite truncate mt-0.5">
                        {folder.sectionLabel} ·{' '}
                        <span className="font-mono-tabular">
                          {folder.items.length} {folder.items.length === 1 ? 'трек' : 'тр.'}
                        </span>
                      </p>
                    </div>

                    {folder.playableCount > 0 && (
                      <button
                        type="button"
                        aria-label={`Слушать папку ${folder.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          const playable = folder.items.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl));
                          if (playable.length > 0) void playAudioItem(playable[0], playable);
                        }}
                        className="w-10 h-10 rounded-full bg-sand text-saffron hover:bg-saffron-solid hover:text-on-accent inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <Play className="w-4 h-4 ml-0.5" />
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Music Track Column (vertical list of tracks of open folder, OR all playable music below folders) */}
      {(activeFolder || displayedTracks.length > 0) && (
        <section className="space-y-2.5">
          {!activeFolder && (
            <div className="flex items-center justify-between gap-2 pt-2">
              <h2 className="text-xs uppercase tracking-[0.14em] text-graphite font-semibold">
                Музыка ({displayedTracks.length})
              </h2>
            </div>
          )}

          {displayedTracks.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2.5 border border-dashed border-rule rounded-2xl bg-sheet/60">
              <Music className="w-8 h-8 text-saffron mx-auto" />
              <p className="text-sm font-semibold text-ink">Эта папка пока пуста</p>
              <p className="text-xs text-graphite">
                Нажмите «Настройки аудио», чтобы добавить MP3-файлы или скачать музыку из Telegram в эту папку.
              </p>
              <button
                type="button"
                onClick={onOpenAudioSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                Добавить музыку
              </button>
            </div>
          ) : (
            <div className="divide-y divide-rule rounded-2xl border border-rule bg-sheet overflow-hidden">
              {displayedTracks.map((item, idx) => {
                const isDirectPlayable = Boolean(item.hasLocalBlob || item.audioUrl);
                const active = currentAudio?.id === item.id;
                const highlighted = highlightId === item.id;
                const liked = isFavorited(bookmarks, 'audio', item.id);

                return (
                  <article
                    key={item.id}
                    className={`px-3.5 py-3 sm:px-5 flex items-center gap-3 transition-colors ${
                      highlighted ? 'bg-sand/85' : active ? 'bg-saffron/10' : 'hover:bg-paper/60'
                    }`}
                  >
                    {isDirectPlayable ? (
                      <button
                        type="button"
                        onClick={() => handleRowPlay(item, displayedTracks)}
                        aria-label={active && isPlaying ? `Пауза: ${item.title}` : `Воспроизвести: ${item.title}`}
                        className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-saffron-solid text-on-accent'
                            : 'bg-sand text-saffron hover:bg-saffron-solid hover:text-on-accent'
                        }`}
                      >
                        {active && isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-sand text-graphite inline-flex items-center justify-center shrink-0 text-xs font-mono-tabular">
                        {idx + 1}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => isDirectPlayable && handleRowPlay(item, displayedTracks)}
                      className={`min-w-0 flex-1 text-left ${isDirectPlayable ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <h3 className={`text-sm sm:text-base font-semibold truncate ${active ? 'text-saffron' : 'text-ink'}`}>
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-graphite truncate flex items-center gap-1.5">
                        <span>{item.artistOrSpeaker}</span>
                        <span>·</span>
                        <span className="font-mono-tabular">{item.durationLabel}</span>
                        {item.series && !activeFolder && (
                          <>
                            <span>·</span>
                            <span className="truncate">{item.series}</span>
                          </>
                        )}
                        {item.hasLocalBlob && <span className="text-teal font-medium">· Офлайн</span>}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.sourcePageUrl && (
                        <a
                          href={item.sourcePageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Открыть источник"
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
                          onNotify(liked ? 'Убрано из избранного.' : 'Добавлено в «Избранное».');
                        }}
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          liked ? 'text-maroon bg-sand' : 'text-graphite hover:text-maroon hover:bg-sand'
                        }`}
                      >
                        <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
