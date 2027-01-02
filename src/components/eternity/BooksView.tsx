import { useEffect, useRef, useState } from 'react';
import { BookOpen, FileText, Heart, Plus, Send, Upload, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { parseBookUpload } from '../../lib/eternityFileParser';
import { favKey, isFavorited } from '../../lib/favorites';
import { BookReader } from './BookReader';
import { TelegramImportModal } from './TelegramImportModal';
import type { BookSeriesCategory, EternityBookVolume } from '../../types/eternity';

interface BooksViewProps {
  openBookId?: string | null;
  openBookJump?: { chapterNumber?: number; pageNumber?: number; nonce?: number } | null;
  onClearOpenBook?: () => void;
  onNotify: (msg: string) => void;
}

type BookFilter = 'all' | BookSeriesCategory;

const FILTERS: { id: BookFilter; label: string }[] = [
  { id: 'all', label: 'Все книги' },
  { id: 'bg', label: 'Бхагавад-гита' },
  { id: 'sb', label: 'Шримад-Бхагаватам (1–12)' },
  { id: 'cc', label: 'Чайтанья-чаритамрита' },
  { id: 'essential', label: 'Ключевые труды' },
  { id: 'user', label: 'Мои книги' },
];

export function BooksView({ openBookId, openBookJump, onClearOpenBook, onNotify }: BooksViewProps) {
  const {
    books,
    bookmarks,
    readingPositions,
    addUserBook,
    deleteUserBook,
    setBookProgress,
    setBookPosition,
    toggleBookmark,
  } = useEternity();

  const [filter, setFilter] = useState<BookFilter>('all');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [activeJump, setActiveJump] = useState<{ chapterNumber?: number; pageNumber?: number; nonce?: number } | null>(null);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [shelfImgFailed, setShelfImgFailed] = useState(false);

  // Add Book modal
  const [modalOpen, setModalOpen] = useState(false);
  const [telegramOpen, setTelegramOpen] = useState(false);
  const [addMode, setAddMode] = useState<'file' | 'text'>('file');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('Шрила Прабхупада');
  const [newText, setNewText] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedBook = selectedBookId ? books.find((b) => b.id === selectedBookId) ?? null : null;

  // Sync open request from global search or voice assistant
  useEffect(() => {
    if (!openBookId) return;
    const found = books.find((b) => b.id === openBookId);
    if (found) {
      setSelectedBookId(found.id);
      if (openBookJump && (openBookJump.chapterNumber || openBookJump.pageNumber)) {
        setActiveJump({ ...openBookJump, nonce: openBookJump.nonce ?? Date.now() });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    onClearOpenBook?.();
  }, [openBookId, openBookJump, books, onClearOpenBook]);

  const sortedBooks = [...books].sort((a, b) => a.order - b.order);
  const visibleBooks = sortedBooks.filter((b) => (filter === 'all' ? true : b.category === filter));
  const bgCount = books.filter((b) => b.category === 'bg').length;
  const sbCount = books.filter((b) => b.category === 'sb').length;

  const openBook = (book: EternityBookVolume) => {
    setSelectedBookId(book.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (addMode === 'file') {
        if (!uploadFile) {
          onNotify('Выберите файл книги (FB2, PDF, TXT, MD или HTML).');
          setSaving(false);
          return;
        }
        const { volume, blob } = await parseBookUpload(uploadFile, newTitle, newAuthor);
        const saved = await addUserBook(volume, blob);
        if (!saved) {
          onNotify('Книга пропущена (дубликат).');
          setSaving(false);
          return;
        }
        setSelectedBookId(saved.id);
        onNotify(`Книга «${saved.title}» сохранена (${saved.chapters.length} разд.) и открыта.`);
      } else {
        if (!newTitle.trim() || !newText.trim()) {
          onNotify('Введите название и текст книги или главы.');
          setSaving(false);
          return;
        }
        const id = `ubook-note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const volume: EternityBookVolume = {
          id,
          order: 900,
          category: 'user',
          categoryLabel: 'Мои книги',
          volumeBadge: 'ТЕКСТ',
          title: newTitle.trim(),
          author: newAuthor.trim() || 'Загружено вручную',
          summary: newText.replace(/\s+/g, ' ').trim().slice(0, 220),
          chapters: [{ title: newTitle.trim(), content: newText.trim() }],
          isUserAdded: true,
          fileFormat: 'note',
          hasLocalBlob: false,
          progressPercent: 0,
          addedAtMs: Date.now(),
        };
        const saved = await addUserBook(volume);
        if (!saved) {
          onNotify('Текст пропущен (дубликат).');
          setSaving(false);
          return;
        }
        setSelectedBookId(saved.id);
        onNotify(`Текст «${saved.title}» добавлен и открыт.`);
      }
      setUploadFile(null);
      setNewTitle('');
      setNewAuthor('Шрила Прабхупада');
      setNewText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setModalOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      onNotify('Не удалось прочитать файл книги. Попробуйте TXT, FB2, MD, HTML или PDF.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {selectedBook ? (
        <BookReader
          book={selectedBook}
          isBookmarked={bookmarks.includes(selectedBook.id)}
          initialPosition={readingPositions[selectedBook.id]}
          jumpRequest={activeJump}
          onClearJump={() => setActiveJump(null)}
          onBack={() => {
            setActiveJump(null);
            setSelectedBookId(null);
          }}
          onToggleBookmark={() => void toggleBookmark(selectedBook.id)}
          onSavePosition={(pos) => void setBookPosition(selectedBook.id, pos, selectedBook.chapters.length)}
          onMarkFinished={() => {
            void setBookProgress(selectedBook.id, 100);
            onNotify('Книга отмечена как прочитанная.');
          }}
          onDeleteBook={
            selectedBook.isUserAdded
              ? () => {
                  void deleteUserBook(selectedBook.id);
                  setSelectedBookId(null);
                  onNotify('Книга удалена из локальной библиотеки.');
                }
              : undefined
          }
          onUpdateBook={async (updated) => {
            await addUserBook(updated, undefined, { skipDuplicateCheck: true });
          }}
          onUploadFullBook={() => {
            setAddMode('file');
            setNewTitle(selectedBook.title);
            setNewAuthor(selectedBook.author);
            setModalOpen(true);
          }}
          onNotify={onNotify}
        />
      ) : (
        <div className="space-y-9">
          {/* Editorial Hero Split */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-rule pb-9">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs uppercase tracking-[0.18em] text-saffron font-medium">
                Ведическая библиотека · Офлайн-архив
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold leading-[1.06] tracking-tight text-ink">
                Бхагавад-гита и все тома Шримад-Бхагаватам
              </h1>
              <p className="text-base sm:text-lg text-graphite leading-relaxed prose-measure">
                Полное оглавление «Бхагавад-гиты как она есть» (18 глав), все 12 Песен «Шримад-Бхагаватам»,
                прямые ссылки на официальную библиотеку Vedabase.io и удобная офлайн-читалка с листанием страниц и
                поиском по главам и стихам для ваших загруженных книг (FB2, PDF, TXT, MD, HTML).
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const first = sortedBooks[0];
                    if (first) openBook(first);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Начать с Бхагавад-гиты
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('file');
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-saffron" />
                  Загрузить свою книгу
                </button>
                <button
                  type="button"
                  onClick={() => setTelegramOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#229ED9] text-white rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Из Telegram
                </button>
              </div>
              <p className="text-xs text-graphite font-mono-tabular">
                {books.length} томов · {bgCount} Бхагавад-гита · {sbCount} Песен Бхагаватам · {bookmarks.length} в закладках
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 gap-4">
              <div className="aspect-[16/9] rounded-xl overflow-hidden bg-sand border border-rule">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_prabhupada_eternity_1798739827310.jpg"
                    alt="Открытое священное писание при мягком свете светильника и цветах жасмина"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-saffron font-display text-2xl">
                    Шрила Прабхупада Вечность
                  </div>
                )}
              </div>
              <div className="hidden sm:block aspect-[16/7] rounded-xl overflow-hidden bg-sand border border-rule">
                {!shelfImgFailed ? (
                  <img
                    src="/src/assets/images/books_bhagavatam_shelf_1798739828651.jpg"
                    alt="Собрание томов Бхагавад-гиты и Шримад-Бхагаватам"
                    referrerPolicy="no-referrer"
                    onError={() => setShelfImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
            </div>
          </section>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-1">
            <nav aria-label="Разделы книг" className="flex items-center gap-2 overflow-x-auto no-scrollbar">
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

            <button
              type="button"
              onClick={() => {
                setAddMode('text');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-saffron hover:underline whitespace-nowrap shrink-0 py-2 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Внести текст вручную
            </button>
          </div>

          {/* Books Grid */}
          {visibleBooks.length === 0 ? (
            <div className="py-16 text-center space-y-3 border border-dashed border-rule rounded-xl bg-sheet/60">
              <FileText className="w-8 h-8 text-saffron mx-auto" />
              <p className="font-display text-2xl text-ink">Ваша полка пока пуста</p>
              <p className="text-sm text-graphite max-w-md mx-auto">
                Загрузите любую книгу целиком в формате FB2, PDF, TXT, MD или HTML — она сохранится без обрезки
                с удобным листанием страниц, оглавлением и поиском по тексту.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('file');
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Загрузить книгу
                </button>
                <button
                  type="button"
                  onClick={() => setTelegramOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#229ED9] text-white rounded-lg hover:opacity-90 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Из Telegram
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleBooks.map((book) => {
                const bookmarked = isFavorited(bookmarks, 'book', book.id);
                const savedPos = readingPositions[book.id];
                return (
                  <article
                    key={book.id}
                    onClick={() => openBook(book)}
                    className="group rounded-xl border border-rule bg-sheet p-6 flex flex-col justify-between gap-4 hover:border-saffron/50 hover:shadow-sm transition-all cursor-pointer"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono-tabular uppercase tracking-[0.12em] text-saffron">
                          {book.volumeBadge}
                        </span>
                        <button
                          type="button"
                          aria-label={bookmarked ? 'Убрать из избранного' : 'Добавить в избранное'}
                          onClick={(e) => {
                            e.stopPropagation();
                            const key = bookmarks.includes(book.id) ? book.id : favKey('book', book.id);
                            void toggleBookmark(key);
                            onNotify(bookmarked ? 'Убрано из избранного.' : 'Книга добавлена в избранное.');
                          }}
                          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                            bookmarked ? 'text-maroon bg-sand' : 'text-graphite hover:bg-sand'
                          }`}
                        >
                          <Heart className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <h2 className="font-display text-2xl font-semibold text-ink group-hover:text-saffron transition-colors leading-snug">
                          {book.title}
                        </h2>
                        {book.sanskritOrOriginal && (
                          <p className="text-xs italic text-graphite">{book.sanskritOrOriginal}</p>
                        )}
                      </div>

                      <p className="text-sm text-graphite leading-relaxed line-clamp-3">
                        {book.summary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-rule flex items-center justify-between text-xs text-graphite">
                      <span className="font-mono-tabular">
                        {book.chapters.length} {book.chapters.length === 1 ? 'раздел' : 'разд.'}
                        {book.isSummaryOnly ? ' · обзор + полный текст' : ''}
                        {book.progressPercent ? ` · ${book.progressPercent}%` : ''}
                      </span>
                      <span className="text-saffron font-medium">
                        {savedPos && (savedPos.chapterIdx > 0 || savedPos.pageIdx > 0)
                          ? 'Продолжить →'
                          : 'Читать →'}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Book Modal — available both from the shelf and from inside BookReader */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Добавить книгу"
        >
          <div className="w-full max-w-lg rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-semibold text-ink">Добавить полную книгу</h2>
                <p className="text-xs text-graphite mt-1">
                  Книги любого объёма (FB2, PDF, TXT, MD, HTML) загружаются целиком без обрезки глав,
                  с постраничной читалкой, оглавлением и поиском внутри текста.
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

            <div className="flex border-b border-rule">
              <button
                type="button"
                onClick={() => setAddMode('file')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  addMode === 'file' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Загрузить файл
              </button>
              <button
                type="button"
                onClick={() => setAddMode('text')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  addMode === 'text' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Вставить текст
              </button>
            </div>

            <form onSubmit={(e) => void handleAddBook(e)} className="space-y-4">
              {addMode === 'file' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink">Файл книги (.fb2, .pdf до 500 МБ, .txt, .md, .html)</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".fb2,.pdf,.txt,.md,.html,.htm,text/plain,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setUploadFile(f);
                      if (f && !newTitle.trim()) {
                        setNewTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '));
                      }
                    }}
                    className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron hover:file:bg-rule cursor-pointer"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label htmlFor="book-paste-text" className="text-xs font-medium text-ink">Текст книги или главы</label>
                  <textarea
                    id="book-paste-text"
                    rows={6}
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Вставьте сюда полный текст, главы, стихи или комментарии..."
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="book-title-input" className="text-xs font-medium text-ink">Название</label>
                  <input
                    id="book-title-input"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Определится из файла"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="book-author-input" className="text-xs font-medium text-ink">Автор</label>
                  <input
                    id="book-author-input"
                    type="text"
                    value={newAuthor}
                    onChange={(e) => setNewAuthor(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                  />
                </div>
              </div>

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
                  disabled={saving}
                  className="px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Сохранение…' : 'Сохранить и открыть'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <TelegramImportModal
        open={telegramOpen}
        kind="books"
        onClose={() => setTelegramOpen(false)}
        onNotify={onNotify}
        onImportFile={async (file, meta) => {
          try {
            const { volume, blob } = await parseBookUpload(
              file,
              meta.title || file.name.replace(/\.[^.]+$/, ''),
              meta.authorOrArtist || meta.channelName || 'Telegram'
            );
            const saved = await addUserBook(volume, blob);
            if (!saved) {
              onNotify('Книга пропущена (дубликат).');
              return false;
            }
            setFilter('user');
            setSelectedBookId(saved.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return true;
          } catch {
            onNotify('Не удалось прочитать этот файл как книгу. Поддерживаются PDF, FB2, TXT, MD, HTML.');
            return false;
          }
        }}
      />
    </>
  );
}
