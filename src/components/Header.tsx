import { Heart, LogIn, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import { useEternity } from '../context/EternityContext';
import type { EternityTab } from '../types/eternity';

interface HeaderProps {
  activeTab: EternityTab;
  onSelectTab: (tab: EternityTab) => void;
  onOpenUpdates: () => void;
}

const TAB_TITLES: Record<EternityTab, string> = {
  home: 'Титульная',
  books: 'Книги и тома',
  audio: 'Аудиоархив',
  lakshmi: 'Мантры',
  documents: 'Документы',
  images: 'Галерея',
  history: 'История и ИСККОН',
  favorites: 'Избранное и Моя музыка',
};

export function Header({ activeTab, onSelectTab, onOpenUpdates }: HeaderProps) {
  const { user, isSigningIn, signIn, signOutUser, theme, toggleTheme, bookmarks, audioItems } = useEternity();
  const favCount =
    bookmarks.length +
    audioItems.filter((a) => a.isUserAdded && !bookmarks.includes(`audio:${a.id}`)).length;

  return (
    <header className="sticky top-0 z-30 w-full bg-paper/95 backdrop-blur-md border-b border-rule pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-2 min-w-0">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2 text-left min-w-0 flex-1 overflow-hidden cursor-pointer"
        >
          <span className="w-7 h-7 rounded-md bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
              <path d="M12 3c2.5 3.5 5 5.5 5 9a5 5 0 1 1-10 0c0-3.5 2.5-5.5 5-9Z" />
              <path d="M12 17v4M8 20c1.3-.8 2.6-1 4-1s2.7.2 4 1" strokeLinecap="round" />
            </svg>
          </span>
          <span className="font-display text-base sm:text-2xl font-semibold tracking-tight text-ink truncate block">
            <span className="sm:hidden">Прабхупада</span>
            <span className="hidden sm:inline">Шрила Прабхупада Вечность</span>
          </span>
        </button>

        <span className="hidden lg:inline-block text-xs uppercase tracking-[0.14em] text-graphite whitespace-nowrap shrink-0">
          {TAB_TITLES[activeTab]}
        </span>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('favorites')}
            aria-label="Избранное и Моя музыка"
            title="Избранное и Моя музыка"
            className={`relative h-8 sm:h-9 px-2 sm:px-3 inline-flex items-center justify-center gap-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'favorites'
                ? 'bg-maroon-solid text-on-accent'
                : 'text-ink bg-sand hover:bg-rule'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${activeTab === 'favorites' ? 'text-on-accent fill-current' : 'text-maroon'}`}
              fill={favCount > 0 ? 'currentColor' : 'none'}
            />
            <span className="hidden md:inline">Избранное</span>
            {favCount > 0 && (
              <span className="font-mono-tabular text-[10px] sm:text-[11px]">{favCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center text-ink bg-sand hover:bg-rule rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-saffron" />
            ) : (
              <Moon className="w-4 h-4 text-saffron" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenUpdates}
            aria-label="Обновления"
            title="Обновления"
            className="w-8 h-8 sm:w-auto sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-ink bg-sand hover:bg-rule rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-saffron" />
            <span className="hidden sm:inline">Обновления</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              aria-label="Выйти"
              title={user.displayName || user.email || 'Выйти'}
              className="w-8 h-8 sm:w-auto sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-graphite hover:text-ink hover:bg-sand rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline max-w-[104px] truncate">
                {user.displayName?.split(' ')[0] || 'Выйти'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSigningIn}
              aria-label="Войти"
              onClick={() => void signIn()}
              className="w-8 h-8 sm:w-auto sm:h-9 sm:px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-on-accent bg-saffron-solid hover:bg-saffron-hover rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Войти</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
