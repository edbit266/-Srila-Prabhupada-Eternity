import { Maximize2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

const RATES = [0.75, 1, 1.25, 1.5, 2];

interface AudioPlayerBarProps {
  onOpenFullscreen?: () => void;
}

export function AudioPlayerBar({ onOpenFullscreen }: AudioPlayerBarProps) {
  const {
    currentAudio,
    audioQueue,
    audioQueueIdx,
    isPlaying,
    audioTime,
    audioDuration,
    playbackRate,
    playPrevAudio,
    playNextAudio,
    togglePlayPause,
    seekAudio,
    setPlaybackRate,
    closeAudioPlayer,
  } = useEternity();

  if (!currentAudio) return null;

  const hasQueue = audioQueue.length > 1;

  return (
    <div
      role="region"
      aria-label="Аудиоплеер"
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+106px)] sm:bottom-[104px] left-0 right-0 z-30 px-2 sm:px-6 pointer-events-none"
    >
      <div className="max-w-4xl mx-auto pointer-events-auto rounded-xl bg-player text-on-accent border border-player-border shadow-2xl px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          {hasQueue && (
            <button
              type="button"
              onClick={playPrevAudio}
              aria-label="Предыдущий трек"
              className="w-8 h-8 rounded-full bg-player-border/80 hover:bg-player-border text-on-accent inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
            className="w-10 h-10 rounded-full bg-saffron-solid text-on-accent hover:bg-saffron-hover inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          {hasQueue && (
            <button
              type="button"
              onClick={playNextAudio}
              aria-label="Следующий трек"
              className="w-8 h-8 rounded-full bg-player-border/80 hover:bg-player-border text-on-accent inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium truncate text-on-accent flex-1">{currentAudio.title}</p>
              {hasQueue && audioQueueIdx >= 0 && (
                <span className="text-[10px] font-mono-tabular text-player-muted shrink-0">
                  {audioQueueIdx + 1}/{audioQueue.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] font-mono-tabular text-player-muted shrink-0">
                {formatTime(audioTime)}
              </span>
              <input
                type="range"
                min={0}
                max={audioDuration > 0 ? audioDuration : 100}
                step={1}
                value={audioDuration > 0 ? Math.min(audioTime, audioDuration) : 0}
                onChange={(e) => seekAudio(Number(e.target.value))}
                aria-label="Перемотка аудиозаписи"
                className="w-full accent-[#D97736] h-1 cursor-pointer"
              />
              <span className="text-[11px] font-mono-tabular text-player-muted shrink-0">
                {formatTime(audioDuration)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          {onOpenFullscreen && (
            <button
              type="button"
              onClick={onOpenFullscreen}
              aria-label="Открыть плеер на весь экран"
              className="p-2 rounded-lg bg-player-border/80 hover:bg-player-border text-on-accent inline-flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          <select
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            aria-label="Скорость воспроизведения"
            className="px-2 py-1 text-xs font-mono-tabular bg-player-border text-on-accent border border-rule rounded-md cursor-pointer"
          >
            {RATES.map((r) => (
              <option key={r} value={r}>
                {r}×
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={closeAudioPlayer}
            aria-label="Закрыть плеер"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-player-muted hover:text-white hover:bg-player-border cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
