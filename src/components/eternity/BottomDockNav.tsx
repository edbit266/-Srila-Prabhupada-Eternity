import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Headphones,
  Home,
  Landmark,
  Mic,
  Pin,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import type { EternityTab, UnifiedSearchHit } from '../../types/eternity';

interface BottomDockNavProps {
  activeTab: EternityTab;
  onSelectTab: (tab: EternityTab) => void;
  onNavigateToHit: (tab: EternityTab, targetId: string) => void;
  onOpenVoiceAssistant: () => void;
}

type NavEntry =
  | { kind: 'tab'; id: EternityTab; label: string; icon: typeof BookOpen }
  | { kind: 'voice'; id: 'voice'; label: string; desktopLabel: string; icon: typeof Mic };

const NAV_ITEMS: NavEntry[] = [
  { kind: 'tab', id: 'home', label: 'Домой', icon: Home },
  { kind: 'tab', id: 'books', label: 'Книги', icon: BookOpen },
  { kind: 'tab', id: 'audio', label: 'Аудио', icon: Headphones },
  { kind: 'tab', id: 'lakshmi', label: 'Мантры', icon: Sparkles },
  { kind: 'tab', id: 'documents', label: 'Файлы', icon: FileText },
  { kind: 'voice', id: 'voice', label: 'Голос', desktopLabel: 'Помощник', icon: Mic },
  { kind: 'tab', id: 'history', label: 'История', icon: Landmark },
];

function snippetAround(haystack: string, q: string): string {
  const clean = haystack.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const idx = clean.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return clean.slice(0, 140);
  const start = Math.max(0, idx - 45);
  const end = Math.min(clean.length, idx + q.length + 95);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export function BottomDockNav({
  activeTab,
  onSelectTab,
  onNavigateToHit,
  onOpenVoiceAssistant,
}: BottomDockNavProps) {
  const {
    books,
    audioItems,
    lakshmiTexts,
    documents,
    images,
    historyArticles,
    searchHistory,
    recordSearchQuery,
    togglePinSearch,
    deleteSearchEntry,
    clearSearchHistory,
  } = useEternity();

  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineResult, setOnlineResult] = useState<{
    answer: string;
    sources: Array<{ url: string; title: string }>;
  } | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastSavedRef = useRef('');

  const hits = useMemo<UnifiedSearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: UnifiedSearchHit[] = [];

    for (const b of books) {
      const chapText = b.chapters.map((c) => `${c.title} ${c.content}`).join(' ');
      const full = `${b.title} ${b.sanskritOrOriginal || ''} ${b.summary} ${b.author} ${chapText}`;
      if (full.toLowerCase().includes(q)) {
        results.push({
          id: `book-${b.id}`,
          tab: 'books',
          kindLabel: 'Книга',
          title: b.title,
          subtitle: `${b.volumeBadge} · ${b.categoryLabel}`,
          snippet: snippetAround(chapText || b.summary, q),
          targetId: b.id,
        });
      }
    }

    for (const a of audioItems) {
      const full = `${a.title} ${a.artistOrSpeaker} ${a.series} ${a.description} ${a.sectionLabel}`;
      if (full.toLowerCase().includes(q)) {
        results.push({
          id: `audio-${a.id}`,
          tab: 'audio',
          kindLabel: 'Аудио',
          title: a.title,
          subtitle: `${a.sectionLabel} · ${a.artistOrSpeaker}`,
          snippet: snippetAround(a.description, q),
          targetId: a.id,
        });
      }
    }

    for (const t of lakshmiTexts) {
      const full = `${t.title} ${t.subtitle} ${t.sanskrit || ''} ${t.transliteration || ''} ${t.translation} ${t.commentary}`;
      if (full.toLowerCase().includes(q)) {
        results.push({
          id: `ln-${t.id}`,
          tab: 'lakshmi',
          kindLabel: 'Мантра',
          title: t.title,
          subtitle: t.categoryLabel || t.subtitle,
          snippet: snippetAround(t.translation, q),
          targetId: t.id,
        });
      }
    }

    for (const d of documents) {
      const full = `${d.title} ${d.category} ${d.description} ${d.fileName} ${d.extractedText || ''}`;
      if (full.toLowerCase().includes(q)) {
        results.push({
          id: `doc-${d.id}`,
          tab: 'documents',
          kindLabel: 'Документ',
          title: d.title,
          subtitle: `${d.fileFormat} · ${d.category}`,
          snippet: snippetAround(d.extractedText || d.description, q),
          targetId: d.id,
        });
      }
    }

    for (const im of images) {
      const full = `${im.title} ${im.caption} ${im.categoryLabel}`;
      if (full.toLowerCase().includes(q)) {
        results.push({
          id: `img-${im.id}`,
          tab: 'images',
          kindLabel: 'Картинка',
          title: im.title,
          subtitle: im.categoryLabel,
          snippet: snippetAround(im.caption, q),
          targetId: im.id,
        });
      }
    }

    for (const h of historyArticles) {
      const body = h.paragraphs.join(' ');
      const full = `${h.title} ${h.subtitle} ${h.year || ''} ${body} ${h.keyQuote || ''}`;
      if (full.toLowerCase().includes(q)) {
        results.push({
          id: `hist-${h.id}`,
          tab: 'history',
          kindLabel: 'История',
          title: h.title,
          subtitle: `${h.categoryLabel}${h.year ? ` · ${h.year}` : ''}`,
          snippet: snippetAround(body, q),
          targetId: h.id,
        });
      }
    }

    return results.slice(0, 40);
  }, [query, books, audioItems, lakshmiTexts, documents, images, historyArticles]);

  // Automatically save every search query after user finishes typing (1s debounce)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      if (lastSavedRef.current.toLowerCase() !== q.toLowerCase()) {
        lastSavedRef.current = q;
        void recordSearchQuery(q, hits.length);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [query, hits.length, recordSearchQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setDrawerOpen(true);
      return;
    }
    lastSavedRef.current = q;
    void recordSearchQuery(q, hits.length);
    setDrawerOpen(true);
  };

  const handleOnlineSearch = async () => {
    const q = query.trim();
    if (q.length < 2) return;
    lastSavedRef.current = q;
    void recordSearchQuery(q, hits.length);
    setOnlineLoading(true);
    setOnlineError(null);
    setOnlineResult(null);
    try {
      const summary = hits
        .slice(0, 5)
        .map((h) => `• [${h.kindLabel}] ${h.title}`)
        .join('\n');
      const res = await fetch('/api/eternity/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, internalSummary: summary }),
      });
      const data = (await res.json()) as {
        answer?: string;
        sources?: Array<{ url: string; title: string }>;
        error?: string;
      };
      if (!res.ok || !data.answer) {
        setOnlineError(data.error || 'Не удалось выполнить поиск в сети.');
        return;
      }
      setOnlineResult({
        answer: data.answer,
        sources: Array.isArray(data.sources) ? data.sources : [],
      });
    } catch {
      setOnlineError('Нет подключения к сети. Локальные результаты ниже доступны офлайн.');
    } finally {
      setOnlineLoading(false);
    }
  };

  const handleOpenHit = (hit: UnifiedSearchHit) => {
    const q = query.trim();
    if (q.length >= 2) {
      lastSavedRef.current = q;
      void recordSearchQuery(q, hits.length);
    }
    onNavigateToHit(hit.tab, hit.targetId);
    setDrawerOpen(false);
  };

  const runSavedQuery = (saved: string) => {
    setQuery(saved);
    setOnlineResult(null);
    setOnlineError(null);
    setDrawerOpen(true);
    inputRef.current?.focus();
  };

  return (
    <>
      {/* Slide-up Search & History Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px]"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {drawerOpen && (
        <section
          aria-label="Результаты поиска и история запросов"
          className="fixed left-0 right-0 bottom-[calc(env(safe-area-inset-bottom)+104px)] sm:bottom-[104px] z-40 px-2 sm:px-6"
        >
          <div className="max-w-4xl mx-auto max-h-[60vh] bg-paper border border-rule rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-rule bg-sheet flex items-center justify-between gap-3">
              <div className="text-xs text-graphite flex items-center gap-2">
                {query.trim().length >= 2 ? (
                  <span>
                    Найдено офлайн: <strong className="font-mono-tabular text-ink">{hits.length}</strong>
                  </span>
                ) : (
                  <span>Сохранённая история поисков ({searchHistory.length})</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {query.trim().length >= 2 && (
                  <button
                    type="button"
                    disabled={onlineLoading}
                    onClick={() => void handleOnlineSearch()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-teal-solid text-on-accent rounded-lg hover:opacity-90 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {onlineLoading ? 'Поиск в сети…' : 'Найти в сети'}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Закрыть панель поиска"
                  onClick={() => setDrawerOpen(false)}
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-4 space-y-5">
              {/* Online answer */}
              {onlineError && (
                <p className="text-xs text-maroon bg-sand px-4 py-3 rounded-lg">{onlineError}</p>
              )}
              {onlineResult && (
                <div className="rounded-xl bg-sheet border border-rule p-4 space-y-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-teal font-medium">
                    Ответ из проверенных источников сети
                  </p>
                  <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
                    {onlineResult.answer}
                  </p>
                  {onlineResult.sources.length > 0 && (
                    <div className="pt-2 border-t border-rule flex flex-wrap gap-2">
                      {onlineResult.sources.map((s) => (
                        <a
                          key={s.url}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-saffron hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span className="max-w-[220px] truncate">{s.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Offline Search Hits */}
              {query.trim().length >= 2 && (
                <div className="space-y-2">
                  {hits.length === 0 ? (
                    <p className="text-sm text-graphite py-4 text-center">
                      В локальной базе совпадений не найдено. Нажмите «Найти в сети» или сохраните материал вручную.
                    </p>
                  ) : (
                    <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
                      {hits.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => handleOpenHit(h)}
                          className="w-full text-left p-3.5 hover:bg-paper transition-colors space-y-0.5 cursor-pointer"
                        >
                          <p className="text-xs text-graphite">
                            <span className="text-saffron font-medium">{h.kindLabel}</span> · {h.subtitle}
                          </p>
                          <p className="font-display text-xl font-semibold text-ink leading-snug">
                            {h.title}
                          </p>
                          {h.snippet && (
                            <p className="text-xs text-graphite line-clamp-2">{h.snippet}</p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Saved Search History */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-graphite font-medium inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    История поисков (сохраняется автоматически)
                  </p>
                  {searchHistory.some((e) => !e.pinned) && (
                    <button
                      type="button"
                      onClick={() => void clearSearchHistory()}
                      className="text-xs text-graphite hover:text-maroon hover:underline cursor-pointer"
                    >
                      Очистить незакреплённые
                    </button>
                  )}
                </div>

                {searchHistory.length === 0 ? (
                  <p className="text-xs text-graphite py-2">
                    Каждый ваш поиск будет автоматически сохраняться здесь для быстрого возврата.
                  </p>
                ) : (
                  <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
                    {searchHistory.slice(0, 25).map((entry) => (
                      <div key={entry.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => runSavedQuery(entry.query)}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <span className="text-sm font-medium text-ink hover:text-saffron truncate block">
                            {entry.query}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-graphite">
                            {entry.hitsCount} совп. · {entry.dateLabel}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void togglePinSearch(entry.id)}
                            aria-label={entry.pinned ? 'Открепить запрос' : 'Закрепить запрос'}
                            className={`p-1.5 rounded-md cursor-pointer ${
                              entry.pinned ? 'text-saffron bg-sand' : 'text-graphite hover:bg-sand'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" fill={entry.pinned ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteSearchEntry(entry.id)}
                            aria-label="Удалить запрос"
                            className="p-1.5 rounded-md text-graphite hover:text-maroon hover:bg-sand cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Persistent Bottom Bar */}
      <footer
        aria-label="Нижняя панель поиска и разделов"
        className="fixed bottom-0 left-0 right-0 z-40 w-full bg-paper/96 backdrop-blur-md border-t border-rule shadow-[0_-4px_20px_rgba(32,27,22,0.08)] pb-[max(0.45rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-5xl mx-auto px-2 sm:px-6 pt-2 space-y-1.5 min-w-0">
          {/* Unified Search Row */}
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-graphite absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOnlineResult(null);
                  setOnlineError(null);
                  if (!drawerOpen) setDrawerOpen(true);
                }}
                placeholder="Поиск по книгам, мантрам, аудио…"
                className="w-full h-9 sm:h-10 pl-8 sm:pl-9 pr-8 text-[13px] sm:text-sm bg-sheet border border-rule rounded-lg text-ink placeholder:text-graphite/75 focus:border-saffron"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Очистить поиск"
                  onClick={() => {
                    setQuery('');
                    setOnlineResult(null);
                    setOnlineError(null);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-graphite hover:text-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-9 sm:h-10 px-3 sm:px-3.5 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Найти
            </button>
          </form>

          {/* 7 Single-line Navigation Tabs */}
          <nav aria-label="Разделы приложения" className="grid grid-cols-7 gap-0 sm:gap-1 min-w-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              if (item.kind === 'voice') {
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label="Голосовой помощник"
                    title="Голосовой помощник"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenVoiceAssistant();
                    }}
                    className="h-11 min-w-0 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer px-0 sm:px-1 text-saffron hover:bg-sand/70 font-semibold"
                  >
                    <Icon className="w-[17px] h-[17px] sm:w-4 sm:h-4 shrink-0" />
                    <span className="sm:hidden text-[9px] min-[390px]:text-[10px] leading-none tracking-[-0.02em] whitespace-nowrap truncate max-w-full">
                      {item.label}
                    </span>
                    <span className="hidden sm:inline text-[11px] leading-none whitespace-nowrap truncate max-w-full">
                      {item.desktopLabel}
                    </span>
                  </button>
                );
              }
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onSelectTab(item.id);
                  }}
                  className={`h-11 min-w-0 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer px-0 sm:px-1 ${
                    active
                      ? 'bg-sand text-saffron font-semibold'
                      : 'text-graphite hover:text-ink hover:bg-sand/50'
                  }`}
                >
                  <Icon className="w-[17px] h-[17px] sm:w-4 sm:h-4 shrink-0" />
                  <span className="text-[9px] min-[390px]:text-[10px] sm:text-[11px] leading-none tracking-[-0.02em] sm:tracking-normal whitespace-nowrap truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </footer>
    </>
  );
}
