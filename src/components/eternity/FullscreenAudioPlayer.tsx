import { useCallback, useMemo, useState } from 'react';
import {
  Folder,
  Forward,
  Headphones,
  Heart,
  ListMusic,
  Mic,
  Music,
  Pause,
  Play,
  Repeat,
  Rewind,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { favKey, isFavorited } from '../../lib/favorites';
import type { EternityAudioItem } from '../../types/eternity';

interface FullscreenAudioPlayerProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type PlayerTab = 'all' | 'user' | 'kirtan' | 'lectures';

const RATES = [0.75, 1, 1.25, 1.5, 2];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function FullscreenAudioPlayer({ open, onClose, onNotify }: FullscreenAudioPlayerProps) {
  const {
    audioItems,
    currentAudio,
    audioQueue,
    audioQueueIdx,
    isPlaying,
    audioTime,
    audioDuration,
    playbackRate,
    playAudioItem,
    playNextAudio,
    playPrevAudio,
    togglePlayPause,
    seekAudio,
    setPlaybackRate,
    bookmarks,
    toggleBookmark,
  } = useEternity();

  const [activeTab, setActiveTab] = useState<PlayerTab>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [isLooping, setIsLooping] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);

  const tabFiltered = useMemo(() => {
    if (activeTab === 'user') return audioItems.filter((a) => a.section === 'user');
    if (activeTab === 'kirtan') return audioItems.filter((a) => a.section === 'kirtan' || a.section === 'music');
    if (activeTab === 'lectures') return audioItems.filter((a) => a.section === 'lectures' || a.section === 'lndas');
    return audioItems;
  }, [audioItems, activeTab]);

  const availableFolders = useMemo(() => {
    const set = new Set<string>();
    for (const a of tabFiltered) {
      const f = a.series?.trim() || a.sectionLabel || 'Общее';
      set.add(f);
    }
    return Array.from(set).sort();
  }, [tabFiltered]);

  const finalFiltered = useMemo(() => {
    let items = tabFiltered;
    if (selectedFolder !== 'all') {
      items = items.filter((a) => (a.series?.trim() || a.sectionLabel || 'Общее') === selectedFolder);
    }
    const q = query.trim().toLowerCase();
    if (q.length > 0) {
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.artistOrSpeaker.toLowerCase().includes(q) ||
          (a.series && a.series.toLowerCase().includes(q))
      );
    }
    return items;
  }, [tabFiltered, selectedFolder, query]);

  const playableList = useMemo(
    () => finalFiltered.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl)),
    [finalFiltered]
  );

  const handleRowPlay = useCallback(
    (item: EternityAudioItem) => {
      if (currentAudio?.id === item.id) {
        togglePlayPause();
      } else {
        const queueToUse = isShuffled
          ? [...playableList].sort(() => Math.random() - 0.5)
          : playableList;
        void playAudioItem(item, queueToUse.length > 0 ? queueToUse : undefined);
      }
    },
    [currentAudio?.id, togglePlayPause, isShuffled, playableList, playAudioItem]
  );

  const handleSkipTime = (delta: number) => {
    const target = Math.max(0, Math.min(audioDuration, audioTime + delta));
    seekAudio(target);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Красочный аудиоплеер"
      className="fixed inset-0 z-[140] bg-[#140F0D] text-[#F9F5EC] flex flex-col select-none overflow-hidden"
    >
      {/* Calm Vedic Spiritual Background Tone Image with Soft Warm Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-22 overflow-hidden">
        <img
          src="/assets/aistudio/bbc1ca8978e33f866d3399e2154fb944_2b271ac4.jpg"
          alt=""
          className="w-full h-full object-cover filter blur-[24px] scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#140F0D] via-[#140F0D]/80 to-black/60" />
      </div>

      {/* Top Header Bar */}
      <header className="relative z-10 px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-4 border-b border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#D97736] to-[#F3B664] flex items-center justify-center shadow-lg shadow-orange-900/40">
            <Headphones className="w-5 h-5 text-[#1C1410]" />
          </div>
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-[#F3B664]">
              Духовный медиацентр · ИСККОН
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-white">
              Мелодии, Киртаны и Лекции
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть плеер"
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content: Split into Playlist Column + Active Player Card */}
      <div className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 overflow-hidden">
        
        {/* Left / Top: Categories, Folders & Playlist */}
        <div className="lg:col-span-7 flex flex-col gap-3 min-h-0">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {[
              { id: 'all' as PlayerTab, label: 'Всё аудио', icon: ListMusic },
              { id: 'user' as PlayerTab, label: 'Моя музыка', icon: Music },
              { id: 'kirtan' as PlayerTab, label: 'Киртан', icon: Headphones },
              { id: 'lectures' as PlayerTab, label: 'Лекции', icon: Mic },
            ].map((t) => {
              const active = activeTab === t.id;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setSelectedFolder('all');
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#D97736] text-white shadow-lg shadow-orange-900/30'
                      : 'bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по названию, автору или папке…"
                className="w-full h-10 pl-9 pr-3 text-xs sm:text-sm bg-black/40 border border-white/10 rounded-xl text-white placeholder:text-white/40 focus:border-[#D97736]"
              />
            </div>

            {availableFolders.length > 1 && (
              <select
                value={selectedFolder}
                onChange={(e) => setSelectedFolder(e.target.value)}
                aria-label="Фильтр по папке"
                className="h-10 px-3 text-xs bg-black/40 border border-white/10 rounded-xl text-white cursor-pointer"
              >
                <option value="all">Все папки ({availableFolders.length})</option>
                {availableFolders.map((f) => (
                  <option key={f} value={f}>
                    📁 {f}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div
            tabIndex={0}
            aria-label="Список треков"
            className="flex-1 overflow-y-auto divide-y divide-white/5 bg-black/35 border border-white/10 rounded-2xl pr-1 focus:outline-none focus:ring-1 focus:ring-white/20"
          >
            {finalFiltered.length === 0 ? (
              <div className="p-12 text-center text-white/50 space-y-2">
                <Music className="w-8 h-8 mx-auto opacity-50 text-[#D97736]" />
                <p className="text-sm font-medium">В этом разделе пока нет записей</p>
                <p className="text-xs">Загружайте MP3 в разделах «Моя музыка», «Киртан» или «Лекции».</p>
              </div>
            ) : (
              finalFiltered.map((item) => {
                const active = currentAudio?.id === item.id;
                const playable = Boolean(item.hasLocalBlob || item.audioUrl);
                const liked = isFavorited(bookmarks, 'audio', item.id);

                return (
                  <div
                    key={item.id}
                    onClick={() => playable && handleRowPlay(item)}
                    className={`px-3.5 py-3 flex items-center gap-3 transition-colors ${
                      active ? 'bg-[#D97736]/25 border-l-4 border-[#D97736]' : 'hover:bg-white/5'
                    } ${playable ? 'cursor-pointer' : 'opacity-60 cursor-default'}`}
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#D97736] text-white shadow-md'
                          : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 ml-0.5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className={`text-xs sm:text-sm font-medium truncate ${active ? 'text-[#F3B664]' : 'text-white'}`}>
                        {item.title}
                      </p>
                      <p className="text-[11px] text-white/50 truncate flex items-center gap-1.5 font-mono-tabular">
                        <span>{item.artistOrSpeaker}</span>
                        <span>·</span>
                        <span>{item.durationLabel}</span>
                        {item.series && (
                          <>
                            <span>·</span>
                            <span className="text-white/70">📁 {item.series}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label="В избранное"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleBookmark(favKey('audio', item.id));
                        onNotify(liked ? 'Убрано из избранного.' : 'Добавлено в избранное.');
                      }}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        liked ? 'text-red-400 bg-red-500/10' : 'text-white/40 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right / Bottom: Immersive Active Player Card with Rewind/Forward */}
        <div className="lg:col-span-5 flex flex-col justify-between bg-black/45 border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden backdrop-blur-md">
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-[#D97736]/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-amber-600/15 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center justify-between gap-2 z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[11px] font-medium text-[#F3B664] backdrop-blur-sm">
              <Folder className="w-3 h-3" />
              {currentAudio?.series || currentAudio?.sectionLabel || 'Сейчас играет'}
            </span>

            {audioQueue.length > 1 && (
              <span className="text-xs font-mono-tabular text-white/60">
                Трек {audioQueueIdx + 1} из {audioQueue.length}
              </span>
            )}
          </div>

          {/* Center Art with subtle attached image backdrop */}
          <div className="my-auto py-4 flex flex-col items-center justify-center text-center z-10 space-y-4">
            <div className="relative">
              <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-gradient-to-tr from-[#D97736] via-amber-500 to-[#F3B664] p-1 shadow-2xl shadow-orange-900/40 flex items-center justify-center">
                <div className="w-full h-full rounded-full overflow-hidden relative flex items-center justify-center bg-[#1C1410]">
                  <img
                    src="/assets/aistudio/bbc1ca8978e33f866d3399e2154fb944_2b271ac4.jpg"
                    alt="Нараяна"
                    className="absolute inset-0 w-full h-full object-cover opacity-75 filter saturate-125"
                  />
                  <div className="absolute inset-0 bg-black/25" />
                  <Headphones className="w-10 h-10 text-[#F3B664] relative z-10 drop-shadow-md" />
                </div>
              </div>
              {isPlaying && (
                <div className="absolute -inset-3 rounded-full border border-[#F3B664]/40 animate-ping pointer-events-none opacity-75" />
              )}
            </div>

            <div className="space-y-1 max-w-sm">
              <h3 className="font-display text-lg sm:text-xl font-semibold text-white truncate">
                {currentAudio ? currentAudio.title : 'Выберите трек для воспроизведения'}
              </h3>
              <p className="text-xs text-white/70 truncate font-mono-tabular">
                {currentAudio ? currentAudio.artistOrSpeaker : 'Шрила Прабхупада Вечность'}
              </p>
            </div>
          </div>

          {/* Bottom Controls with Seek -10s / +10s */}
          <div className="space-y-4 z-10">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono-tabular text-white/60">
                <span>{formatTime(audioTime)}</span>
                <span>{formatTime(audioDuration)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={audioDuration > 0 ? audioDuration : 100}
                step={1}
                value={audioDuration > 0 ? Math.min(audioTime, audioDuration) : 0}
                onChange={(e) => seekAudio(Number(e.target.value))}
                aria-label="Перемотка"
                className="w-full accent-[#D97736] h-1.5 bg-white/20 rounded-lg cursor-pointer"
              />
            </div>

            {/* Playback Controls with Rewind & Forward */}
            <div className="flex items-center justify-between gap-1 sm:gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsShuffled((v) => !v)}
                aria-label="Случайный порядок"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isShuffled ? 'text-[#F3B664] bg-white/15' : 'text-white/50 hover:text-white hover:bg-white/10'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleSkipTime(-10)}
                aria-label="Назад 10 секунд"
                title="Назад 10 секунд"
                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer flex items-center gap-0.5 text-[10px] font-mono-tabular"
              >
                <Rewind className="w-4 h-4" />
                <span className="hidden sm:inline">-10s</span>
              </button>

              <button
                type="button"
                onClick={playPrevAudio}
                aria-label="Предыдущий"
                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
                className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#D97736] to-[#F3B664] text-[#1C1410] hover:scale-105 inline-flex items-center justify-center shadow-xl shadow-orange-900/50 transition-all cursor-pointer"
              >
                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={playNextAudio}
                aria-label="Следующий"
                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleSkipTime(10)}
                aria-label="Вперед 10 секунд"
                title="Вперед 10 секунд"
                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer flex items-center gap-0.5 text-[10px] font-mono-tabular"
              >
                <span className="hidden sm:inline">+10s</span>
                <Forward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsLooping((v) => !v)}
                aria-label="Повтор"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isLooping ? 'text-[#F3B664] bg-white/15' : 'text-white/50 hover:text-white hover:bg-white/10'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
              <div className="flex items-center gap-2 text-white/70">
                <Volume2 className="w-4 h-4 text-[#F3B664]" />
                <span>Скорость:</span>
              </div>
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                aria-label="Скорость воспроизведения"
                className="px-2.5 py-1.5 bg-black/40 border border-white/15 rounded-lg text-white font-mono-tabular cursor-pointer"
              >
                {RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
