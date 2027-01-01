import { useEffect, useRef, useState } from 'react';
import { Download, Heart, Image as ImageIcon, Trash2, Upload, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { blobGet } from '../../lib/eternityStore';
import { favKey, isFavorited } from '../../lib/favorites';
import type { GalleryImageItem } from '../../types/eternity';

interface ImagesViewProps {
  highlightId?: string | null;
  onNotify: (msg: string) => void;
}

type ImgFilter = 'all' | GalleryImageItem['category'];

const FILTERS: { id: ImgFilter; label: string }[] = [
  { id: 'all', label: 'Все изображения' },
  { id: 'prabhupada', label: 'Шрила Прабхупада' },
  { id: 'lakshmi', label: 'Лакшми-Нараяна' },
  { id: 'iskcon', label: 'ИСККОН и храмы' },
  { id: 'personal', label: 'Личные' },
];

function GalleryCard({
  item,
  highlighted,
  liked,
  onToggleFavorite,
  onOpen,
  onDelete,
}: {
  item: GalleryImageItem;
  highlighted: boolean;
  liked: boolean;
  onToggleFavorite: (item: GalleryImageItem) => void;
  onOpen: (item: GalleryImageItem, resolvedUrl: string | null) => void;
  onDelete?: (item: GalleryImageItem) => void;
}) {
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

  return (
    <figure
      className={`group rounded-xl border border-rule bg-sheet overflow-hidden flex flex-col justify-between transition-all hover:border-saffron/50 ${
        highlighted ? 'ring-2 ring-saffron' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(item, url)}
        className="w-full aspect-[4/3] overflow-hidden bg-sand cursor-pointer block"
      >
        {url && !failed ? (
          <img
            src={url}
            alt={item.title}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-graphite">
            <ImageIcon className="w-7 h-7 text-saffron" />
          </div>
        )}
      </button>

      <figcaption className="p-4 flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-saffron font-medium">{item.categoryLabel}</p>
          <h2 className="font-display text-xl font-semibold text-ink leading-snug">
            {item.title}
          </h2>
          {item.caption && <p className="text-xs text-graphite line-clamp-2">{item.caption}</p>}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            aria-label={liked ? 'Убрать из избранного' : 'В избранное'}
            onClick={() => onToggleFavorite(item)}
            className={`p-1.5 rounded-lg cursor-pointer ${
              liked ? 'text-maroon bg-sand' : 'text-graphite hover:text-maroon hover:bg-sand'
            }`}
          >
            <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
          </button>
          {item.isUserAdded && onDelete && (
            <button
              type="button"
              aria-label={`Удалить ${item.title}`}
              onClick={() => onDelete(item)}
              className="p-1.5 text-graphite hover:text-maroon hover:bg-sand rounded-lg shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

export function ImagesView({ highlightId, onNotify }: ImagesViewProps) {
  const { images, addImageFile, deleteImage, bookmarks, toggleBookmark } = useEternity();

  const [filter, setFilter] = useState<ImgFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<GalleryImageItem['category']>('prabhupada');
  const [lightbox, setLightbox] = useState<{ item: GalleryImageItem; url: string | null } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const visible = images.filter((im) => (filter === 'all' ? true : im.category === filter));

  useEffect(() => {
    if (!file) {
      setPreviewDataUrl(null);
      return;
    }
    const obj = URL.createObjectURL(file);
    setPreviewDataUrl(obj);
    return () => URL.revokeObjectURL(obj);
  }, [file]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      onNotify('Выберите файл изображения.');
      return;
    }
    const saved = await addImageFile(file, title, caption, category);
    if (!saved) {
      onNotify('Изображение пропущено (дубликат).');
      return;
    }
    setFile(null);
    setTitle('');
    setCaption('');
    if (fileRef.current) fileRef.current.value = '';
    setModalOpen(false);
    onNotify('Изображение сохранено в галерею офлайн.');
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-rule pb-8">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.18em] text-saffron font-medium">
            Фотоархив и иллюстрации
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-tight">
            Картинки и галерея
          </h1>
          <p className="text-base text-graphite leading-relaxed prose-measure">
            Добавляйте фотографии Шрилы Прабхупады, изображения Божеств, храмов ИСККОН и памятные снимки.
            Все загруженные картинки хранятся офлайн в памяти приложения.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" />
          Загрузить картинку
        </button>
      </section>

      <nav aria-label="Категории картинок" className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-rule pb-1">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-saffron text-saffron'
                  : 'border-transparent text-graphite hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </nav>

      {visible.length === 0 ? (
        <div className="py-16 text-center space-y-3 border border-dashed border-rule rounded-xl bg-sheet/60">
          <ImageIcon className="w-8 h-8 text-saffron mx-auto" />
          <p className="font-display text-2xl text-ink">В этой категории пока нет изображений</p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Добавить изображение
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((im) => (
            <GalleryCard
              key={im.id}
              item={im}
              highlighted={highlightId === im.id}
              liked={isFavorited(bookmarks, 'img', im.id)}
              onToggleFavorite={(item) => {
                const liked = isFavorited(bookmarks, 'img', item.id);
                void toggleBookmark(favKey('img', item.id));
                onNotify(liked ? 'Фото убрано из избранного.' : 'Фото добавлено в избранное.');
              }}
              onOpen={(item, url) => setLightbox({ item, url })}
              onDelete={(item) => {
                void deleteImage(item.id);
                onNotify('Изображение удалено.');
              }}
            />
          ))}
        </div>
      )}

      {/* Full-Screen Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[110] flex flex-col bg-black text-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.item.title}
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-b from-black/80 to-transparent shrink-0">
            <div className="min-w-0">
              <p className="text-[11px] text-saffron font-medium">{lightbox.item.categoryLabel}</p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white truncate">
                {lightbox.item.title}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {lightbox.url && (
                <a
                  href={lightbox.url}
                  download={lightbox.item.fileName || `${lightbox.item.title}.jpg`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-full hover:bg-saffron-hover"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Скачать</span>
                </a>
              )}
              <button
                type="button"
                aria-label="Закрыть просмотр"
                onClick={() => setLightbox(null)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 flex items-center justify-center p-2 overflow-auto"
            onClick={() => setLightbox(null)}
          >
            {lightbox.url && (
              <img
                src={lightbox.url}
                alt={lightbox.item.title}
                referrerPolicy="no-referrer"
                onClick={(e) => e.stopPropagation()}
                className="max-h-full max-w-full object-contain rounded"
              />
            )}
          </div>

          {lightbox.item.caption && (
            <p className="px-4 py-3 text-xs sm:text-sm text-white/80 text-center bg-gradient-to-t from-black/80 to-transparent shrink-0">
              {lightbox.item.caption}
            </p>
          )}
        </div>
      )}

      {/* Upload Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-ink">Загрузить картинку</h2>
              <button
                type="button"
                aria-label="Закрыть окно"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleUpload(e)} className="space-y-4">
              {previewDataUrl && (
                <div className="aspect-[16/9] rounded-lg overflow-hidden bg-sand border border-rule">
                  <img src={previewDataUrl} alt="Предпросмотр" className="w-full h-full object-cover" />
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                required
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '));
                }}
                className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron hover:file:bg-rule"
              />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название картинки"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GalleryImageItem['category'])}
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
              >
                <option value="prabhupada">Шрила Прабхупада</option>
                <option value="lakshmi">Лакшми-Нараяна</option>
                <option value="iskcon">ИСККОН и храмы</option>
                <option value="personal">Личные</option>
              </select>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Подпись или заметка"
                className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg resize-none"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
                >
                  Сохранить фото
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
