import { useState } from 'react';
import { Heart, Plus, Trash2, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { favKey, isFavorited } from '../../lib/favorites';
import type { HistoryArticle } from '../../types/eternity';

interface HistoryViewProps {
  highlightId?: string | null;
  onNotify: (msg: string) => void;
}

type HistoryFilter = 'all' | HistoryArticle['category'];

const FILTERS: { id: HistoryFilter; label: string }[] = [
  { id: 'all', label: 'Все разделы' },
  { id: 'biography', label: 'Биография' },
  { id: 'iskcon', label: 'История ИСККОН' },
  { id: 'principles', label: 'Принципы' },
  { id: 'glossary', label: 'Словарь' },
  { id: 'user', label: 'Мои статьи' },
];

const CAT_LABELS: Record<HistoryArticle['category'], string> = {
  biography: 'Биография Шрилы Прабхупады',
  iskcon: 'История ИСККОН',
  principles: 'Цели и принципы',
  glossary: 'Словарь терминов',
  user: 'Мои статьи',
};

export function HistoryView({ highlightId, onNotify }: HistoryViewProps) {
  const { historyArticles, addHistoryArticle, deleteHistoryArticle, bookmarks, toggleBookmark } = useEternity();

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [imgFailed, setImgFailed] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [year, setYear] = useState('');
  const [category, setCategory] = useState<HistoryArticle['category']>('user');
  const [body, setBody] = useState('');
  const [quote, setQuote] = useState('');

  const visible = historyArticles.filter((a) => (filter === 'all' ? true : a.category === filter));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      onNotify('Введите заголовок и текст статьи.');
      return;
    }
    const paragraphs = body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    await addHistoryArticle({
      title: title.trim(),
      subtitle: subtitle.trim() || CAT_LABELS[category],
      year: year.trim() || undefined,
      category,
      categoryLabel: CAT_LABELS[category],
      paragraphs: paragraphs.length > 0 ? paragraphs : [body.trim()],
      keyQuote: quote.trim() || undefined,
    });
    setTitle('');
    setSubtitle('');
    setYear('');
    setBody('');
    setQuote('');
    setModalOpen(false);
    onNotify('Статья добавлена в раздел истории.');
  };

  return (
    <div className="space-y-9">
      {/* Editorial Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-rule pb-9">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs uppercase tracking-[0.18em] text-saffron font-medium">
            Летопись 1896–1977 и наследие ИСККОН
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-[1.06]">
            История Шрилы Прабхупады и ИСККОН
          </h1>
          <p className="text-base text-graphite leading-relaxed prose-measure">
            Жизненный путь А.Ч. Бхактиведанты Свами Прабхупады от Калькутты до Вриндавана и Нью-Йорка,
            семь целей Международного общества сознания Кришны, четыре регулирующих принципа, словарь
            вайшнавских понятий и ваши собственные заметки.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Добавить статью или главу
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-sand border border-rule">
            {!imgFailed ? (
              <img
                src="/src/assets/images/history_heritage_courtyard_1798739827985.jpg"
                alt="Тихий двор ведического храма на рассвете"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-display text-2xl text-saffron">
                1896 — 1977
              </div>
            )}
          </div>
        </div>
      </section>

      <nav aria-label="Фильтр истории" className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-rule pb-1">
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

      {/* Chronological Articles */}
      <div className="space-y-8">
        {visible.map((art) => {
          const highlighted = highlightId === art.id;
          return (
            <article
              key={art.id}
              className={`rounded-xl border border-rule bg-sheet p-6 sm:p-9 space-y-5 ${
                highlighted ? 'ring-2 ring-saffron' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-4 border-b border-rule pb-4">
                <div className="space-y-1.5">
                  <p className="text-xs text-graphite flex flex-wrap items-center gap-x-2">
                    <span className="text-saffron font-medium">{art.categoryLabel}</span>
                    {art.year && (
                      <>
                        <span>·</span>
                        <span className="font-mono-tabular">{art.year}</span>
                      </>
                    )}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
                    {art.title}
                  </h2>
                  <p className="text-sm text-graphite italic">{art.subtitle}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={isFavorited(bookmarks, 'hist', art.id) ? 'Убрать из избранного' : 'В избранное'}
                    onClick={() => {
                      const liked = isFavorited(bookmarks, 'hist', art.id);
                      void toggleBookmark(favKey('hist', art.id));
                      onNotify(liked ? 'Статья убрана из избранного.' : 'Статья добавлена в избранное.');
                    }}
                    className={`p-2 rounded-lg cursor-pointer ${
                      isFavorited(bookmarks, 'hist', art.id)
                        ? 'text-maroon bg-sand'
                        : 'text-graphite hover:text-maroon hover:bg-sand'
                    }`}
                  >
                    <Heart
                      className="w-4 h-4"
                      fill={isFavorited(bookmarks, 'hist', art.id) ? 'currentColor' : 'none'}
                    />
                  </button>
                  {art.isUserAdded && (
                    <button
                      type="button"
                      aria-label={`Удалить ${art.title}`}
                      onClick={() => {
                        void deleteHistoryArticle(art.id);
                        onNotify('Статья удалена.');
                      }}
                      className="p-2 text-graphite hover:text-maroon hover:bg-sand rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-4 text-base text-ink leading-[1.72] prose-measure">
                {art.paragraphs.map((p, idx) => (
                  <p key={idx} className={idx === 0 ? 'drop-cap' : undefined}>
                    {p}
                  </p>
                ))}
              </div>

              {art.keyQuote && (
                <blockquote className="pt-4 border-t border-rule font-display text-2xl italic text-maroon leading-snug prose-measure">
                  «{art.keyQuote}»
                </blockquote>
              )}
            </article>
          );
        })}
      </div>

      {/* Add Article Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-ink">Добавить статью</h2>
              <button
                type="button"
                aria-label="Закрыть окно"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleAdd(e)} className="space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Заголовок статьи или события"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="Год или период (например: 1974)"
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as HistoryArticle['category'])}
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
                >
                  <option value="biography">Биография</option>
                  <option value="iskcon">История ИСККОН</option>
                  <option value="principles">Принципы</option>
                  <option value="glossary">Словарь</option>
                  <option value="user">Мои статьи</option>
                </select>
              </div>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Краткий подзаголовок"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
              />
              <textarea
                rows={5}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Основной текст (разделяйте абзацы пустой строкой)..."
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
              />
              <input
                type="text"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Ключевая цитата (необязательно)"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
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
                  Сохранить статью
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
