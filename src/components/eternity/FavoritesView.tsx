import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  FileText,
  Film,
  FolderUp,
  Headphones,
  Heart,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import {
  cleanTrackTitle,
  detectFileCategory,
  extractFolderName,
  parseYoutubeVideoId,
  sortFilesNaturally,
} from '../../lib/autoSortFiles';
import { parseBookUpload } from '../../lib/eternityFileParser';
import { blobGet, formatBytes } from '../../lib/eternityStore';
import { favKey, isFavorited } from '../../lib/favorites';
import type { EternityTab, EternityVideoItem, GalleryImageItem } from '../../types/eternity';

interface FavoritesViewProps {
  onNavigateToHit: (tab: EternityTab, targetId: string) => void;
  onSelectTab: (tab: EternityTab) => void;
  onNotify: (msg: string) => void;
}

type FavFilter = 'all' | 'music' | 'books' | 'videos' | 'docs' | 'mantras' | 'images' | 'history';

function MiniImage({ item }: { item: GalleryImageItem }) {
  const [url, setUrl] = useState<string | null>(item.srcUrl || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (item.hasLocalBlob) {
      void blobGet(`img:${item.id}`).then((blob) => {
        if (!active || !blob) return;
        objUrl = URL.createObjectURL(blob);
        setUrl(objUrl);
      });
    } else {
      setUrl(item.srcUrl || null);
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [item]);

  if (!url || failed) {
    return (
      <div className="w-16 h-16 rounded-lg bg-sand flex items-center justify-center shrink-0">
        <ImageIcon className="w-5 h-5 text-saffron" />
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={item.title}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-16 h-16 rounded-lg object-cover shrink-0 bg-sand"
    />
  );
}

function FullscreenVideoModal({
  video,
  onClose,
}: {
  video: EternityVideoItem;
  onClose: () => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(video.hasLocalBlob);

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (video.hasLocalBlob) {
      setLoading(true);
      void blobGet(`video:${video.id}`).then((blob) => {
        if (!active) return;
        if (blob) {
          objUrl = URL.createObjectURL(blob);
          setBlobUrl(objUrl);
        }
        setLoading(false);
      });
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [video]);

  const ytId = video.youtubeId || (video.videoUrl ? parseYoutubeVideoId(video.videoUrl) : null);

  return (
    <div
      className="fixed inset-0 z-[120] bg-black text-white flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-black/80 shrink-0">
        <div className="min-w-0">
          <p className="text-[11px] text-saffron font-medium">{video.category}</p>
          <h2 className="font-display text-xl font-semibold text-white truncate">{video.title}</h2>
        </div>
        <button
          type="button"
          aria-label="Закрыть видео"
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center p-2 overflow-hidden">
        {loading ? (
          <Loader2 className="w-8 h-8 text-saffron animate-spin" />
        ) : ytId ? (
          <iframe
            title={video.title}
            src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&autoplay=1`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            className="w-full max-w-4xl aspect-video rounded-lg bg-black border-0"
          />
        ) : blobUrl ? (
          <video
            src={blobUrl}
            controls
            autoPlay
            playsInline
            className="max-h-full max-w-full rounded-lg bg-black"
          />
        ) : video.videoUrl ? (
          <video
            src={video.videoUrl}
            controls
            autoPlay
            playsInline
            className="max-h-full max-w-full rounded-lg bg-black"
          />
        ) : (
          <p className="text-sm text-white/75">Видеофайл не найден.</p>
        )}
      </div>
    </div>
  );
}

export function FavoritesView({ onNavigateToHit, onSelectTab, onNotify }: FavoritesViewProps) {
  const {
    books,
    audioItems,
    lakshmiTexts,
    documents,
    images,
    videos,
    historyArticles,
    bookmarks,
    currentAudio,
    isPlaying,
    playAudioItem,
    togglePlayPause,
    toggleBookmark,
    addUserBook,
    addUserAudioFile,
    addUserAudioUrl,
    deleteUserAudio,
    addDocumentFile,
    addImageFile,
    addVideoFile,
    addVideoUrl,
    deleteVideo,
    beginImportBatch,
    updateImportBatchRemaining,
    endImportBatch,
  } = useEternity();

  const [filter, setFilter] = useState<FavFilter>('all');
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoProgress, setAutoProgress] = useState('');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<'video-url' | 'audio-url'>('video-url');
  const [playingVideo, setPlayingVideo] = useState<EternityVideoItem | null>(null);

  // Link modal states
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  const autoFilesRef = useRef<HTMLInputElement | null>(null);
  const autoFolderRef = useRef<HTMLInputElement | null>(null);
  const videoFilesRef = useRef<HTMLInputElement | null>(null);

  const favBooks = useMemo(
    () => books.filter((b) => isFavorited(bookmarks, 'book', b.id)),
    [books, bookmarks]
  );

  // Музыка: all favorited audio + user-added songs
  const myMusicAndFavAudio = useMemo(() => {
    const seen = new Set<string>();
    const list = [];
    for (const a of audioItems) {
      if (isFavorited(bookmarks, 'audio', a.id) || a.isUserAdded) {
        if (!seen.has(a.id)) {
          seen.add(a.id);
          list.push(a);
        }
      }
    }
    return list;
  }, [audioItems, bookmarks]);

  const playableMusic = useMemo(
    () => myMusicAndFavAudio.filter((a) => Boolean(a.hasLocalBlob || a.audioUrl)),
    [myMusicAndFavAudio]
  );

  // Видео: all uploaded / added videos (auto-shown here) + any favorited
  const favVideos = useMemo(() => videos, [videos]);

  const favMantras = useMemo(
    () => lakshmiTexts.filter((t) => isFavorited(bookmarks, 'mantra', t.id)),
    [lakshmiTexts, bookmarks]
  );
  const favDocs = useMemo(
    () => documents.filter((d) => isFavorited(bookmarks, 'doc', d.id)),
    [documents, bookmarks]
  );
  const favImages = useMemo(
    () => images.filter((im) => isFavorited(bookmarks, 'img', im.id)),
    [images, bookmarks]
  );
  const favHistory = useMemo(
    () => historyArticles.filter((h) => isFavorited(bookmarks, 'hist', h.id)),
    [historyArticles, bookmarks]
  );

  const totalCount =
    myMusicAndFavAudio.length +
    favBooks.length +
    favVideos.length +
    favDocs.length +
    favMantras.length +
    favImages.length +
    favHistory.length;

  const filters: { id: FavFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Всё', count: totalCount },
    { id: 'music', label: 'Музыка', count: myMusicAndFavAudio.length },
    { id: 'books', label: 'Книги', count: favBooks.length },
    { id: 'videos', label: 'Видео', count: favVideos.length },
    { id: 'docs', label: 'Документы', count: favDocs.length },
    ...(favMantras.length > 0 ? [{ id: 'mantras' as FavFilter, label: 'Мантры', count: favMantras.length }] : []),
    ...(favImages.length > 0 ? [{ id: 'images' as FavFilter, label: 'Фото', count: favImages.length }] : []),
    ...(favHistory.length > 0 ? [{ id: 'history' as FavFilter, label: 'История', count: favHistory.length }] : []),
  ];

  // SMART AUTO-SORT: automatically routes every selected file or folder into Музыка, Книги, Видео, Документы, or Фото!
  const handleAutoUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const sorted = sortFilesNaturally(Array.from(fileList));
    setAutoBusy(true);
    beginImportBatch(sorted.length);

    const counts = { audio: 0, book: 0, video: 0, doc: 0, image: 0 };

    try {
      // Upload audio in reverse order so track 01 stays at the top of the column playlist
      const audioOnly = sorted.filter((f) => detectFileCategory(f) === 'audio').reverse();
      const nonAudio = sorted.filter((f) => detectFileCategory(f) !== 'audio');
      const ordered = [...nonAudio, ...audioOnly];

      for (let i = 0; i < ordered.length; i += 1) {
        const file = ordered[i];
        updateImportBatchRemaining(ordered.length - i - 1);
        const kind = detectFileCategory(file);
        const folder = extractFolderName(file, 'Избранное');
        const cleanTitle = cleanTrackTitle(file.name);
        setAutoProgress(`Распределение ${i + 1} из ${ordered.length}: ${file.name}`);

        if (kind === 'audio') {
          const created = await addUserAudioFile(file, {
            title: cleanTitle,
            artistOrSpeaker: 'Моя музыка',
            series: folder === 'Избранное' ? 'Моя музыка' : folder,
            section: 'user',
            description: `Автоматически добавлено в «Музыка» (${folder}).`,
          });
          if (created) {
            if (!isFavorited(bookmarks, 'audio', created.id)) {
              await toggleBookmark(favKey('audio', created.id));
            }
            counts.audio += 1;
          }
        } else if (kind === 'video') {
          const created = await addVideoFile(file, {
            title: cleanTitle,
            category: folder === 'Избранное' ? 'Мои видео' : folder,
            description: `Сохранено офлайн в «Видео».`,
          });
          if (created) {
            if (!isFavorited(bookmarks, 'video', created.id)) {
              await toggleBookmark(favKey('video', created.id));
            }
            counts.video += 1;
          }
        } else if (kind === 'book') {
          const { volume, blob } = await parseBookUpload(file, cleanTitle);
          const created = await addUserBook(volume, blob);
          if (created) {
            if (!isFavorited(bookmarks, 'book', created.id)) {
              await toggleBookmark(favKey('book', created.id));
            }
            counts.book += 1;
          }
        } else if (kind === 'image') {
          const created = await addImageFile(file, cleanTitle, 'Добавлено через «Избранное».', 'personal');
          if (created) {
            if (!isFavorited(bookmarks, 'img', created.id)) {
              await toggleBookmark(favKey('img', created.id));
            }
            counts.image += 1;
          }
        } else {
          const created = await addDocumentFile(
            file,
            cleanTitle,
            folder === 'Избранное' ? 'Избранные документы' : folder,
            'Автоматически добавлено в «Документы».'
          );
          if (created) {
            if (!isFavorited(bookmarks, 'doc', created.id)) {
              await toggleBookmark(favKey('doc', created.id));
            }
            counts.doc += 1;
          }
        }
      }

      const stats = endImportBatch();
      const parts: string[] = [];
      if (counts.audio > 0) parts.push(`Музыка: ${counts.audio}`);
      if (counts.book > 0) parts.push(`Книги: ${counts.book}`);
      if (counts.video > 0) parts.push(`Видео: ${counts.video}`);
      if (counts.doc > 0) parts.push(`Документы: ${counts.doc}`);
      if (counts.image > 0) parts.push(`Фото: ${counts.image}`);
      if (stats.replaced > 0) parts.push(`заменено: ${stats.replaced}`);
      if (stats.skipped > 0) parts.push(`пропущено дублей: ${stats.skipped}`);

      onNotify(
        parts.length > 0
          ? `Результат — ${parts.join(', ')}.`
          : 'Новых файлов не добавлено.'
      );
    } catch {
      endImportBatch();
      onNotify('Ошибка при сохранении части файлов. Проверьте свободную память устройства.');
    } finally {
      setAutoBusy(false);
      setAutoProgress('');
      if (autoFilesRef.current) autoFilesRef.current.value = '';
      if (autoFolderRef.current) autoFolderRef.current.value = '';
    }
  };

  // Direct upload for video files from phone/device straight into «Избранное → Видео»
  const handleVideoUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = sortFilesNaturally(Array.from(fileList));
    setAutoBusy(true);
    beginImportBatch(files.length);

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        updateImportBatchRemaining(files.length - i - 1);
        setAutoProgress(`Загрузка видео ${i + 1} из ${files.length}: ${file.name}`);
        const folder = extractFolderName(file, 'Мои видео');
        const created = await addVideoFile(file, {
          title: cleanTrackTitle(file.name),
          category: folder === 'Мои видео' ? 'Мои видео' : folder,
          description: 'Сохранено офлайн с телефона в «Избранное → Видео».',
        });
        if (created && !isFavorited(bookmarks, 'video', created.id)) {
          await toggleBookmark(favKey('video', created.id));
        }
      }
      const stats = endImportBatch();
      setFilter('videos');
      const parts: string[] = [];
      if (stats.added > 0) parts.push(`добавлено: ${stats.added}`);
      if (stats.replaced > 0) parts.push(`заменено: ${stats.replaced}`);
      if (stats.skipped > 0) parts.push(`пропущено: ${stats.skipped}`);
      onNotify(
        parts.length > 0
          ? `Видео — ${parts.join(', ')}.`
          : 'Видео не добавлено.'
      );
    } catch {
      endImportBatch();
      onNotify('Не удалось сохранить видеофайл. Проверьте свободную память устройства.');
    } finally {
      setAutoBusy(false);
      setAutoProgress('');
      if (videoFilesRef.current) videoFilesRef.current.value = '';
    }
  };

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    setSavingLink(true);
    try {
      if (uploadMode === 'video-url') {
        const ytId = parseYoutubeVideoId(trimmed) || undefined;
        const created = await addVideoUrl({
          title: linkTitle.trim() || 'Видео',
          videoUrl: trimmed,
          youtubeId: ytId,
          category: ytId ? 'YouTube' : 'Видеоссылка',
        });
        await toggleBookmark(favKey('video', created.id));
        onNotify('Видео добавлено в «Избранное → Видео».');
        setFilter('videos');
      } else {
        const created = await addUserAudioUrl({
          title: linkTitle.trim() || 'Любимая мелодия',
          artistOrSpeaker: 'Моя музыка',
          series: 'Моя музыка',
          section: 'user',
          description: 'Добавлено по ссылке в «Избранное».',
          audioUrl: trimmed,
        });
        await toggleBookmark(favKey('audio', created.id));
        onNotify('Песня по ссылке добавлена в «Избранное → Музыка».');
        setFilter('music');
      }
      setLinkTitle('');
      setLinkUrl('');
      setUploadModalOpen(false);
    } finally {
      setSavingLink(false);
    }
  };

  const showSection = (kind: FavFilter) => filter === 'all' || filter === kind;

  return (
    <div className="space-y-6">
      {/* Hidden Smart Auto-Sort File & Folder Inputs */}
      <input
        ref={autoFilesRef}
        type="file"
        multiple
        accept="audio/*,video/*,image/*,.mp3,.m4a,.wav,.ogg,.flac,.mp4,.webm,.mov,.mkv,.pdf,.fb2,.txt,.md,.doc,.docx,.rtf,.epub,.html"
        onChange={(e) => void handleAutoUpload(e.target.files)}
        className="hidden"
      />
      <input
        ref={autoFolderRef}
        type="file"
        multiple
        onChange={(e) => void handleAutoUpload(e.target.files)}
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
      />
      <input
        ref={videoFilesRef}
        type="file"
        multiple
        accept="video/*,.mp4,.webm,.mov,.mkv,.m4v,.3gp"
        onChange={(e) => void handleVideoUpload(e.target.files)}
        className="hidden"
      />

      {/* Compact Header Banner */}
      <section className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-maroon font-medium inline-flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 fill-current" />
              Умное избранное · Офлайн-хранилище
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
              Избранное
            </h1>
            <p className="text-xs sm:text-sm text-graphite leading-relaxed max-w-2xl">
              Добавляйте любые файлы или целую папку — приложение автоматически распределит их по разделам:
              <strong className="text-ink"> Музыка, Книги, Видео, Документы</strong> и фото.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-graphite shrink-0">
            Всего сохранено: <strong className="text-ink">{totalCount}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={autoBusy}
            onClick={() => autoFilesRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
          >
            {autoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Добавить файлы (авто)
          </button>

          <button
            type="button"
            disabled={autoBusy}
            onClick={() => autoFolderRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule disabled:opacity-60 cursor-pointer"
          >
            <FolderUp className="w-3.5 h-3.5 text-saffron" />
            Добавить папку (авто)
          </button>

          <button
            type="button"
            onClick={() => {
              setUploadMode('video-url');
              setUploadModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium bg-paper border border-rule text-ink rounded-lg hover:bg-sand cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 text-saffron" />
            + Видео по ссылке
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('audio')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium bg-paper border border-rule text-ink rounded-lg hover:bg-sand cursor-pointer"
          >
            <Music className="w-3.5 h-3.5 text-saffron" />
            Моя музыка / Киртан
          </button>
        </div>

        {autoBusy && (
          <div className="flex items-center gap-2 text-xs text-saffron font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span className="truncate">{autoProgress}</span>
          </div>
        )}
      </section>

      {/* Filter Tabs: Всё · Музыка · Книги · Видео · Документы */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-saffron-solid text-on-accent'
                  : 'bg-sheet border border-rule text-graphite hover:text-ink hover:bg-sand'
              }`}
            >
              {f.label}
              <span className={`ml-1.5 font-mono-tabular text-[11px] ${active ? 'opacity-90' : 'text-graphite/80'}`}>
                {f.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {totalCount === 0 && (
        <section className="rounded-2xl border border-dashed border-rule bg-sheet/70 py-14 px-5 text-center space-y-3">
          <Heart className="w-9 h-9 text-saffron mx-auto" />
          <h2 className="font-display text-2xl font-semibold text-ink">Пока здесь пусто</h2>
          <p className="text-xs sm:text-sm text-graphite max-w-md mx-auto leading-relaxed">
            Нажимайте «Добавить файлы (авто)», чтобы загрузить MP3, книги, видео или PDF — они сами разложатся по нужным разделам. Либо ставьте сердечко на любых материалах в приложении.
          </p>
        </section>
      )}

      {/* 1. МУЗЫКА (vertical playlist column with queue!) */}
      {showSection('music') && myMusicAndFavAudio.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <Headphones className="w-5 h-5 text-saffron" />
              Музыка ({myMusicAndFavAudio.length})
            </h2>
            {playableMusic.length > 0 && (
              <button
                type="button"
                onClick={() => void playAudioItem(playableMusic[0], playableMusic)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
              >
                <Play className="w-3 h-3" />
                Слушать подряд
              </button>
            )}
          </div>
          <div className="divide-y divide-rule border border-rule rounded-2xl bg-sheet overflow-hidden">
            {myMusicAndFavAudio.map((item, idx) => {
              const playable = Boolean(item.hasLocalBlob || item.audioUrl);
              const active = currentAudio?.id === item.id;
              const liked = isFavorited(bookmarks, 'audio', item.id);
              return (
                <div
                  key={item.id}
                  className={`px-3.5 py-3 sm:px-5 flex items-center gap-3 ${active ? 'bg-saffron/8' : 'hover:bg-paper/60'}`}
                >
                  {playable ? (
                    <button
                      type="button"
                      onClick={() => (active ? togglePlayPause() : void playAudioItem(item, myMusicAndFavAudio))}
                      aria-label={active && isPlaying ? 'Пауза' : 'Слушать'}
                      className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer ${
                        active ? 'bg-saffron-solid text-on-accent' : 'bg-sand text-saffron'
                      }`}
                    >
                      {active && isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                  ) : (
                    <span className="w-10 h-10 rounded-full bg-sand text-graphite inline-flex items-center justify-center shrink-0 text-xs font-mono-tabular">
                      {idx + 1}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <h3 className={`text-sm sm:text-base font-semibold truncate ${active ? 'text-saffron' : 'text-ink'}`}>
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-graphite truncate">
                      <span className="text-saffron font-medium">{item.sectionLabel}</span> · {item.series} ·{' '}
                      <span className="font-mono-tabular">{item.durationLabel}</span>
                      {item.hasLocalBlob && <span className="text-teal font-medium"> · Офлайн</span>}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {item.sourcePageUrl && (
                      <a
                        href={item.sourcePageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-graphite hover:text-saffron rounded-lg"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={liked ? 'Убрать из избранного' : 'В избранное'}
                      onClick={() => void toggleBookmark(favKey('audio', item.id))}
                      className={`p-2 rounded-lg cursor-pointer ${liked ? 'text-maroon bg-sand' : 'text-graphite hover:bg-sand'}`}
                    >
                      <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
                    </button>
                    {item.isUserAdded && (
                      <button
                        type="button"
                        aria-label={`Удалить ${item.title}`}
                        onClick={() => {
                          void deleteUserAudio(item.id);
                          onNotify('Аудиозапись удалена.');
                        }}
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
        </section>
      )}

      {/* 2. КНИГИ */}
      {showSection('books') && favBooks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-saffron" />
              Книги ({favBooks.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {favBooks.map((book) => (
              <div
                key={book.id}
                className="rounded-xl border border-rule bg-sheet p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono-tabular text-saffron uppercase">{book.volumeBadge}</span>
                    <button
                      type="button"
                      aria-label="Убрать книгу из избранного"
                      onClick={() => void toggleBookmark(bookmarks.includes(book.id) ? book.id : favKey('book', book.id))}
                      className="p-1.5 text-maroon hover:bg-sand rounded-lg cursor-pointer"
                    >
                      <Heart className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-ink leading-snug">{book.title}</h3>
                  <p className="text-xs text-graphite line-clamp-2">{book.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateToHit('books', book.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-saffron hover:underline cursor-pointer self-start"
                >
                  Читать книгу <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. ВИДЕО */}
      {showSection('videos') && (favVideos.length > 0 || filter === 'videos') && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <Film className="w-5 h-5 text-saffron" />
              Видео ({favVideos.length})
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={autoBusy}
                onClick={() => videoFilesRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
              >
                {autoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Загрузить с телефона
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadMode('video-url');
                  setUploadModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-saffron" />
                Добавить ссылку
              </button>
            </div>
          </div>

          {favVideos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-rule bg-sheet/60 p-8 text-center space-y-4">
              <Film className="w-8 h-8 text-saffron mx-auto" />
              <p className="text-sm text-graphite max-w-md mx-auto">
                Видео пока нет. Загрузите файл MP4, MOV или WebM прямо с телефона (будет доступен офлайн) или добавьте ссылку на YouTube.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={autoBusy}
                  onClick={() => videoFilesRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Загрузить видео с телефона
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadMode('video-url');
                    setUploadModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-saffron" />
                  Видео по ссылке
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-rule border border-rule rounded-2xl bg-sheet overflow-hidden">
              {favVideos.map((v) => (
                <div key={v.id} className="px-4 py-3.5 sm:px-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPlayingVideo(v)}
                    aria-label={`Смотреть: ${v.title}`}
                    className="w-10 h-10 rounded-full bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4 ml-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayingVideo(v)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <h3 className="text-sm sm:text-base font-semibold text-ink truncate">{v.title}</h3>
                    <p className="text-[11px] text-graphite truncate">
                      {v.category}
                      {v.fileSizeBytes ? ` · ${formatBytes(v.fileSizeBytes)}` : ''}
                      {v.hasLocalBlob && <span className="text-teal font-medium"> · Офлайн</span>}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPlayingVideo(v)}
                      className="px-3 py-1.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
                    >
                      Смотреть
                    </button>
                    <button
                      type="button"
                      aria-label={`Удалить ${v.title}`}
                      onClick={() => {
                        void deleteVideo(v.id);
                        onNotify('Видео удалено.');
                      }}
                      className="p-2 text-graphite hover:text-maroon hover:bg-sand rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. ДОКУМЕНТЫ */}
      {showSection('docs') && favDocs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <FileText className="w-5 h-5 text-saffron" />
              Документы ({favDocs.length})
            </h2>
          </div>
          <div className="divide-y divide-rule border border-rule rounded-2xl bg-sheet overflow-hidden">
            {favDocs.map((d) => (
              <div key={d.id} className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-mono-tabular text-graphite">
                    {d.fileFormat} · {formatBytes(d.fileSizeBytes)} · {d.category}
                  </p>
                  <p className="font-display text-xl font-semibold text-ink truncate">{d.title}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateToHit('documents', d.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    aria-label="Убрать документ из избранного"
                    onClick={() => void toggleBookmark(favKey('doc', d.id))}
                    className="p-2 text-maroon hover:bg-sand rounded-lg cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-current" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Favorite Mantras */}
      {showSection('mantras') && favMantras.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-saffron" />
              Мантры ({favMantras.length})
            </h2>
          </div>
          <div className="divide-y divide-rule border border-rule rounded-2xl bg-sheet overflow-hidden">
            {favMantras.map((m) => (
              <div key={m.id} className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateToHit('lakshmi', m.id)}
                  className="min-w-0 text-left flex-1 cursor-pointer"
                >
                  <p className="text-[11px] text-maroon font-medium">{m.categoryLabel || 'Мантра'}</p>
                  <p className="font-display text-xl font-semibold text-ink truncate">{m.title}</p>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateToHit('lakshmi', m.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    aria-label="Убрать мантру из избранного"
                    onClick={() => void toggleBookmark(favKey('mantra', m.id))}
                    className="p-2 text-maroon hover:bg-sand rounded-lg cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-current" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Favorite Images */}
      {showSection('images') && favImages.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-saffron" />
              Фото ({favImages.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {favImages.map((im) => (
              <div key={im.id} className="rounded-xl border border-rule bg-sheet p-3 flex items-center gap-3">
                <MiniImage item={im} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[11px] text-saffron font-medium">{im.categoryLabel}</p>
                  <button
                    type="button"
                    onClick={() => onNavigateToHit('images', im.id)}
                    className="font-display text-lg font-semibold text-ink hover:text-saffron truncate block text-left w-full cursor-pointer"
                  >
                    {im.title}
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Убрать фото из избранного"
                  onClick={() => void toggleBookmark(favKey('img', im.id))}
                  className="p-1.5 text-maroon hover:bg-sand rounded-lg cursor-pointer shrink-0"
                >
                  <Heart className="w-4 h-4 fill-current" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Favorite History Articles */}
      {showSection('history') && favHistory.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <Landmark className="w-5 h-5 text-saffron" />
              История ({favHistory.length})
            </h2>
          </div>
          <div className="divide-y divide-rule border border-rule rounded-2xl bg-sheet overflow-hidden">
            {favHistory.map((h) => (
              <div key={h.id} className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-saffron font-medium">
                    {h.categoryLabel}
                    {h.year ? ` · ${h.year}` : ''}
                  </p>
                  <p className="font-display text-xl font-semibold text-ink truncate">{h.title}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateToHit('history', h.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    aria-label="Убрать статью из избранного"
                    onClick={() => void toggleBookmark(favKey('hist', h.id))}
                    className="p-2 text-maroon hover:bg-sand rounded-lg cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-current" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full-Screen Video Player Modal */}
      {playingVideo && (
        <FullscreenVideoModal video={playingVideo} onClose={() => setPlayingVideo(null)} />
      )}

      {/* Modal: Add Video or Music Link */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-sheet border border-rule p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink">Добавить ссылку</h2>
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => setUploadModalOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex border-b border-rule text-xs font-medium">
              <button
                type="button"
                onClick={() => setUploadMode('video-url')}
                className={`px-3 py-2 border-b-2 cursor-pointer ${
                  uploadMode === 'video-url' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Видео / YouTube
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('audio-url')}
                className={`px-3 py-2 border-b-2 cursor-pointer ${
                  uploadMode === 'audio-url' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Музыка (MP3 URL)
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveLink(e)} className="space-y-3">
              <input
                type="url"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder={uploadMode === 'video-url' ? 'https://youtube.com/watch?v=... или .mp4' : 'https://.../song.mp3'}
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
              />
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Название"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="px-4 py-2 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={savingLink}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savingLink ? 'Сохранение…' : 'Сохранить'}
                </button>
              </div>
            </form>

            {uploadMode === 'video-url' && (
              <div className="border-t border-rule pt-3">
                <button
                  type="button"
                  disabled={autoBusy}
                  onClick={() => {
                    setUploadModalOpen(false);
                    videoFilesRef.current?.click();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-sand hover:bg-rule text-ink rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-saffron" />
                  Или загрузить видеофайл с телефона
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
