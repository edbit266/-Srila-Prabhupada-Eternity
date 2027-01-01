import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  FileText,
  Headphones,
  Heart,
  Image as ImageIcon,
  Landmark,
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
import { blobGet, formatBytes } from '../../lib/eternityStore';
import { favKey, isFavorited } from '../../lib/favorites';
import type { EternityTab, GalleryImageItem } from '../../types/eternity';

interface FavoritesViewProps {
  onNavigateToHit: (tab: EternityTab, targetId: string) => void;
  onSelectTab: (tab: EternityTab) => void;
  onNotify: (msg: string) => void;
}

type FavFilter = 'all' | 'music' | 'books' | 'mantras' | 'docs' | 'images' | 'history';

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

export function FavoritesView({ onNavigateToHit, onSelectTab, onNotify }: FavoritesViewProps) {
  const {
    books,
    audioItems,
    lakshmiTexts,
    documents,
    images,
    historyArticles,
    bookmarks,
    currentAudio,
    isPlaying,
    playAudioItem,
    togglePlayPause,
    toggleBookmark,
    addUserAudioFile,
    addUserAudioUrl,
    deleteUserAudio,
    addDocumentFile,
  } = useEternity();

  const [filter, setFilter] = useState<FavFilter>('all');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<'file' | 'url' | 'doc'>('file');

  // Audio upload form
  const [aTitle, setATitle] = useState('');
  const [aArtist, setAArtist] = useState('');
  const [aUrl, setAUrl] = useState('');
  const [aFile, setAFile] = useState<File | null>(null);

  // Quick document upload form
  const [dTitle, setDTitle] = useState('');
  const [dFile, setDFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const favBooks = useMemo(
    () => books.filter((b) => isFavorited(bookmarks, 'book', b.id)),
    [books, bookmarks]
  );

  // "Моя музыка" shows favorited audio PLUS all user-added MP3/URL songs
  const myMusicAndFavAudio = useMemo(() => {
    const seen = new Set<string>();
    const list = [];
    for (const a of audioItems) {
      const liked = isFavorited(bookmarks, 'audio', a.id);
      if (liked || a.isUserAdded) {
        if (!seen.has(a.id)) {
          seen.add(a.id);
          list.push(a);
        }
      }
    }
    return list;
  }, [audioItems, bookmarks]);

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
    favMantras.length +
    favDocs.length +
    favImages.length +
    favHistory.length;

  const filters: { id: FavFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Всё', count: totalCount },
    { id: 'music', label: 'Моя музыка и песни', count: myMusicAndFavAudio.length },
    { id: 'books', label: 'Книги', count: favBooks.length },
    { id: 'mantras', label: 'Мантры', count: favMantras.length },
    { id: 'docs', label: 'Документы', count: favDocs.length },
    { id: 'images', label: 'Фото', count: favImages.length },
    { id: 'history', label: 'История', count: favHistory.length },
  ];

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (uploadMode === 'file') {
        if (!aFile) {
          onNotify('Выберите MP3 или другой аудиофайл.');
          return;
        }
        const created = await addUserAudioFile(aFile, {
          title: aTitle.trim() || aFile.name.replace(/\.[^.]+$/, ''),
          artistOrSpeaker: aArtist.trim() || 'Моя музыка',
          series: 'Моя музыка',
          section: 'user',
          description: 'Загружено в раздел «Избранное и Моя музыка».',
        });
        const key = favKey('audio', created.id);
        if (!bookmarks.includes(key)) await toggleBookmark(key);
        onNotify('Песня сохранена в «Мою музыку» и «Избранное» (офлайн).');
        setATitle('');
        setAArtist('');
        setAFile(null);
        setUploadModalOpen(false);
      } else if (uploadMode === 'url') {
        if (!aUrl.trim()) {
          onNotify('Вставьте прямую ссылку на MP3/аудио.');
          return;
        }
        const created = await addUserAudioUrl({
          title: aTitle.trim() || 'Любимая песня',
          artistOrSpeaker: aArtist.trim() || 'Моя музыка',
          series: 'Моя музыка',
          section: 'user',
          description: 'Добавлено по ссылке в «Избранное и Моя музыка».',
          audioUrl: aUrl.trim(),
        });
        const key = favKey('audio', created.id);
        if (!bookmarks.includes(key)) await toggleBookmark(key);
        onNotify('Песня по ссылке добавлена в «Избранное».');
        setATitle('');
        setAArtist('');
        setAUrl('');
        setUploadModalOpen(false);
      } else {
        if (!dFile) {
          onNotify('Выберите файл документа (PDF, TXT, DOC и др.).');
          return;
        }
        const created = await addDocumentFile(
          dFile,
          dTitle.trim() || dFile.name.replace(/\.[^.]+$/, ''),
          'Избранные документы',
          'Добавлено через раздел «Избранное».'
        );
        const key = favKey('doc', created.id);
        if (!bookmarks.includes(key)) await toggleBookmark(key);
        onNotify('Документ сохранён в «Документы» и «Избранное».');
        setDTitle('');
        setDFile(null);
        setUploadModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const showSection = (kind: FavFilter) => filter === 'all' || filter === kind;

  return (
    <div className="space-y-6">
      {/* Compact Header Banner */}
      <section className="rounded-2xl border border-rule bg-sheet p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-maroon font-medium inline-flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 fill-current" />
              Личная коллекция · Офлайн-хранилище
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
              Избранное и Моя музыка
            </h1>
            <p className="text-xs sm:text-sm text-graphite leading-relaxed max-w-2xl">
              Здесь собрано всё, что вы отметили сердечком в любом разделе приложения, а также ваши загруженные MP3-песни, музыка, книги и документы.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-graphite shrink-0">
            Всего сохранено: <strong className="text-ink">{totalCount}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setUploadMode('file');
              setUploadModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Загрузить MP3 / песню
          </button>
          <button
            type="button"
            onClick={() => {
              setUploadMode('url');
              setUploadModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap cursor-pointer"
          >
            <Music className="w-3.5 h-3.5 text-saffron" />
            Добавить песню по ссылке
          </button>
          <button
            type="button"
            onClick={() => {
              setUploadMode('doc');
              setUploadModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-saffron" />
            Добавить документ в избранное
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('books')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-paper border border-rule text-ink rounded-lg hover:bg-sand transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-saffron" />
            Книги и загрузка
          </button>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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

      {/* Empty state */}
      {totalCount === 0 && (
        <section className="rounded-xl border border-dashed border-rule bg-sheet/70 py-14 px-5 text-center space-y-3">
          <Heart className="w-9 h-9 text-saffron mx-auto" />
          <h2 className="font-display text-2xl font-semibold text-ink">Пока здесь пусто</h2>
          <p className="text-xs sm:text-sm text-graphite max-w-md mx-auto leading-relaxed">
            Нажимайте значок сердечка на любой книге, песне, лекции, мантре, документе, фото или статье — всё сразу появится здесь. Или загрузите свой MP3-файл прямо сейчас.
          </p>
          <button
            type="button"
            onClick={() => {
              setUploadMode('file');
              setUploadModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Загрузить первый MP3
          </button>
        </section>
      )}

      {/* My Music & Favorite Audio */}
      {showSection('music') && myMusicAndFavAudio.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <Headphones className="w-5 h-5 text-saffron" />
              Моя музыка и любимые аудио
            </h2>
            <span className="text-xs font-mono-tabular text-graphite">{myMusicAndFavAudio.length}</span>
          </div>
          <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
            {myMusicAndFavAudio.map((item) => {
              const playable = Boolean(item.hasLocalBlob || item.audioUrl);
              const active = currentAudio?.id === item.id;
              const liked = isFavorited(bookmarks, 'audio', item.id);
              return (
                <div
                  key={item.id}
                  className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] text-graphite">
                      <span className="text-saffron font-medium">{item.sectionLabel}</span> · {item.artistOrSpeaker} ·{' '}
                      <span className="font-mono-tabular">{item.durationLabel}</span>
                      {item.hasLocalBlob && <span className="text-teal font-medium"> · Офлайн MP3</span>}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-ink truncate">{item.title}</h3>
                    {item.description && (
                      <p className="text-xs text-graphite truncate">{item.description}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {playable && (
                      <button
                        type="button"
                        onClick={() => (active ? togglePlayPause() : void playAudioItem(item))}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer whitespace-nowrap"
                      >
                        {active && isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {active && isPlaying ? 'Пауза' : 'Слушать'}
                      </button>
                    )}
                    {item.sourcePageUrl && (
                      <a
                        href={item.sourcePageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-saffron" />
                        Архив
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={liked ? 'Убрать из избранного' : 'В избранное'}
                      onClick={() => void toggleBookmark(favKey('audio', item.id))}
                      className={`p-2 rounded-lg cursor-pointer ${
                        liked ? 'text-maroon bg-sand' : 'text-graphite hover:bg-sand'
                      }`}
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

      {/* Favorite Books */}
      {showSection('books') && favBooks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-saffron" />
              Избранные книги
            </h2>
            <span className="text-xs font-mono-tabular text-graphite">{favBooks.length}</span>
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

      {/* Favorite Mantras */}
      {showSection('mantras') && favMantras.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-saffron" />
              Избранные мантры
            </h2>
            <span className="text-xs font-mono-tabular text-graphite">{favMantras.length}</span>
          </div>
          <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
            {favMantras.map((m) => (
              <div key={m.id} className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateToHit('lakshmi', m.id)}
                  className="min-w-0 text-left flex-1 cursor-pointer"
                >
                  <p className="text-[11px] text-maroon font-medium">{m.categoryLabel || 'Мантра'}</p>
                  <p className="font-display text-xl font-semibold text-ink truncate">{m.title}</p>
                  <p className="text-xs text-graphite italic truncate">
                    {m.transliteration?.split('\n')[0] || m.translation.slice(0, 80)}
                  </p>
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

      {/* Favorite Documents */}
      {showSection('docs') && favDocs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <FileText className="w-5 h-5 text-saffron" />
              Избранные документы
            </h2>
            <span className="text-xs font-mono-tabular text-graphite">{favDocs.length}</span>
          </div>
          <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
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

      {/* Favorite Images */}
      {showSection('images') && favImages.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink inline-flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-saffron" />
              Избранные фото
            </h2>
            <span className="text-xs font-mono-tabular text-graphite">{favImages.length}</span>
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
              Избранные статьи истории
            </h2>
            <span className="text-xs font-mono-tabular text-graphite">{favHistory.length}</span>
          </div>
          <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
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

      {/* Modal: Quick Add MP3 / Song URL / Document */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-ink">Добавить в избранное</h2>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex border-b border-rule text-xs font-medium">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`px-3 py-2 border-b-2 cursor-pointer ${
                  uploadMode === 'file' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                MP3 файл
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('url')}
                className={`px-3 py-2 border-b-2 cursor-pointer ${
                  uploadMode === 'url' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Ссылка MP3
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('doc')}
                className={`px-3 py-2 border-b-2 cursor-pointer ${
                  uploadMode === 'doc' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Документ / PDF
              </button>
            </div>

            <form onSubmit={(e) => void handleUploadSubmit(e)} className="space-y-3">
              {uploadMode === 'file' && (
                <>
                  <input
                    type="file"
                    required
                    accept="audio/*,.mp3,.wav,.m4a,.ogg"
                    onChange={(e) => setAFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron"
                  />
                  <input
                    type="text"
                    value={aTitle}
                    onChange={(e) => setATitle(e.target.value)}
                    placeholder="Название песни или лекции"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
                  />
                  <input
                    type="text"
                    value={aArtist}
                    onChange={(e) => setAArtist(e.target.value)}
                    placeholder="Исполнитель (необязательно)"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
                  />
                </>
              )}

              {uploadMode === 'url' && (
                <>
                  <input
                    type="url"
                    required
                    value={aUrl}
                    onChange={(e) => setAUrl(e.target.value)}
                    placeholder="https://.../song.mp3"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
                  />
                  <input
                    type="text"
                    value={aTitle}
                    onChange={(e) => setATitle(e.target.value)}
                    placeholder="Название песни"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
                  />
                  <input
                    type="text"
                    value={aArtist}
                    onChange={(e) => setAArtist(e.target.value)}
                    placeholder="Исполнитель (необязательно)"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
                  />
                </>
              )}

              {uploadMode === 'doc' && (
                <>
                  <input
                    type="file"
                    required
                    accept=".pdf,.txt,.md,.doc,.docx,.rtf,.epub,.fb2"
                    onChange={(e) => setDFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron"
                  />
                  <input
                    type="text"
                    value={dTitle}
                    onChange={(e) => setDTitle(e.target.value)}
                    placeholder="Название документа"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70"
                  />
                </>
              )}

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
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {saving ? 'Сохранение…' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
