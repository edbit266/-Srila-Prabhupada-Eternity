import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, ExternalLink, Headphones, Heart, Image as ImageIcon, LogIn, LogOut, Moon, MoreVertical, Palette, RefreshCw, Send, Sun } from 'lucide-react';
import { useEternity } from '../context/EternityContext';
import { getVedicThemeMeta } from '../lib/vedicThemes';
import { loadCalendarSettings, subscribeCalendarSettings, type CalendarSettings } from '../lib/vaishnavaCalendar';
import {
  getAlertSoundMeta,
  loadTelegramGroupSettings,
  loadUnreadTelegramCount,
  normalizeTelegramOpenUrl,
  saveUnreadTelegramCount,
  subscribeTelegramSettings,
  type TelegramGroupSettings,
} from '../lib/vedicAlerts';
import type { EternityTab } from '../types/eternity';

interface HeaderProps {
  activeTab: EternityTab;
  onSelectTab: (tab: EternityTab) => void;
  onOpenUpdates: () => void;
  onOpenThemes: () => void;
  onOpenTelegramGroup: () => void;
  onOpenAlerts: () => void;
  onOpenCalendar: () => void;
  onOpenAudioSettings: () => void;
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

export function Header({
  activeTab,
  onSelectTab,
  onOpenUpdates,
  onOpenThemes,
  onOpenTelegramGroup,
  onOpenAlerts,
  onOpenCalendar,
  onOpenAudioSettings,
}: HeaderProps) {
  const { user, isSigningIn, signIn, signOutUser, theme, toggleTheme, vedicTheme, bookmarks, audioItems, images } = useEternity();
  const [menuOpen, setMenuOpen] = useState(false);
  const [tgSettings, setTgSettings] = useState<TelegramGroupSettings>(() => loadTelegramGroupSettings());
  const [calSettings, setCalSettings] = useState<CalendarSettings>(() => loadCalendarSettings());
  const [unreadTg, setUnreadTg] = useState<number>(() => loadUnreadTelegramCount());
  const menuRef = useRef<HTMLDivElement | null>(null);

  const favCount =
    bookmarks.length +
    audioItems.filter((a) => a.isUserAdded && !bookmarks.includes(`audio:${a.id}`)).length;

  const currentThemeMeta = getVedicThemeMeta(vedicTheme);
  const safeGroupUrl = normalizeTelegramOpenUrl(tgSettings.groupUrl);
  const activeSoundMeta = getAlertSoundMeta(tgSettings.soundId);

  useEffect(() => {
    const unsubSettings = subscribeTelegramSettings((next) => setTgSettings(next));
    const unsubCal = subscribeCalendarSettings((next) => setCalSettings(next));
    const onUnread = (e: Event) => {
      const custom = e as CustomEvent<number>;
      setUnreadTg(typeof custom.detail === 'number' ? custom.detail : loadUnreadTelegramCount());
    };
    window.addEventListener('et-telegram-unread-changed', onUnread);
    return () => {
      unsubSettings();
      unsubCal();
      window.removeEventListener('et-telegram-unread-changed', onUnread);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 w-full bg-paper/95 backdrop-blur-md border-b border-rule pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto h-14 sm:h-16 px-2.5 sm:px-6 flex items-center justify-between gap-2 min-w-0">
        {/* Left zone: Three-dots menu + Brand */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={unreadTg > 0 ? `Открыть меню (новых сообщений в Telegram: ${unreadTg})` : 'Открыть меню'}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              title="Меню"
              className={`relative w-10 h-10 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                menuOpen ? 'bg-saffron-solid text-on-accent' : 'text-ink hover:bg-sand'
              }`}
            >
              <MoreVertical className="w-5 h-5" />
              {unreadTg > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#229ED9] text-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center shadow-sm">
                  {unreadTg}
                </span>
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Главное меню"
                className="absolute left-0 top-full mt-2 w-72 max-w-[calc(100vw-20px)] rounded-2xl bg-sheet border border-rule shadow-2xl py-2 z-50 overflow-hidden"
              >
                {/* 1. FIRST ITEM: Темы */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenThemes();
                  }}
                  className="w-full px-4 py-3 text-left flex items-center gap-3 hover:bg-sand transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-lg bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0">
                    <Palette className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink leading-tight">Темы</p>
                    <p className="text-[11px] text-graphite truncate mt-0.5">{currentThemeMeta.name}</p>
                  </div>
                </button>

                {/* 2. Telegram-группа + direct Open button */}
                <div className="px-4 py-2.5 flex items-center gap-2.5 hover:bg-sand/60 transition-colors">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenTelegramGroup();
                    }}
                    className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#229ED9] text-white inline-flex items-center justify-center shrink-0 relative">
                      <Send className="w-4 h-4" />
                      {unreadTg > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-maroon-solid text-white text-[9px] font-bold font-mono-tabular inline-flex items-center justify-center">
                          {unreadTg}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink leading-tight">Telegram</p>
                      <p className="text-[11px] text-graphite truncate mt-0.5">
                        {tgSettings.groupTitle || (safeGroupUrl ? safeGroupUrl.replace(/^https:\/\//, '') : 'Добавить ссылку на группу')}
                      </p>
                    </div>
                  </button>

                  {safeGroupUrl && (
                    <a
                      href={safeGroupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        saveUnreadTelegramCount(0);
                        setMenuOpen(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#229ED9] text-white rounded-lg hover:opacity-90 whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Открыть
                    </a>
                  )}
                </div>

                {/* 3. Оповещения (Vedic bell melodies submenu) */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAlerts();
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-3 hover:bg-sand transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-lg bg-sand text-saffron inline-flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink leading-tight">Оповещения</p>
                    <p className="text-[11px] text-graphite truncate mt-0.5">
                      {tgSettings.alertsEnabled ? activeSoundMeta.name : 'Выключены'}
                    </p>
                  </div>
                </button>

                {/* 4. Вайшнавский календарь */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenCalendar();
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-3 hover:bg-sand transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-lg bg-amber-500 text-white inline-flex items-center justify-center shrink-0">
                    <CalendarDays className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink leading-tight">Календарь</p>
                    <p className="text-[11px] text-graphite truncate mt-0.5">
                      Экадаши и праздники · {calSettings.city}
                    </p>
                  </div>
                </button>

                {/* 5. Аудио (папки, загрузка MP3, Telegram и настройки) */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAudioSettings();
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-3 hover:bg-sand transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-lg bg-teal-solid text-on-accent inline-flex items-center justify-center shrink-0">
                    <Headphones className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink leading-tight">Аудио</p>
                    <p className="text-[11px] text-graphite truncate mt-0.5">
                      Папки, загрузка MP3 и Telegram · {audioItems.length}
                    </p>
                  </div>
                </button>

                <div className="my-1.5 border-t border-rule" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSelectTab('images');
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-3 text-sm text-ink hover:bg-sand transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-teal shrink-0" />
                  <span className="truncate">Фото</span>
                  {images.length > 0 && (
                    <span className="ml-auto text-xs font-mono-tabular text-graphite">{images.length}</span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSelectTab('favorites');
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-3 text-sm text-ink hover:bg-sand transition-colors cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-maroon shrink-0" />
                  <span className="truncate">Избранное</span>
                  {favCount > 0 && (
                    <span className="ml-auto text-xs font-mono-tabular text-graphite">{favCount}</span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenUpdates();
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-3 text-sm text-ink hover:bg-sand transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-saffron shrink-0" />
                  <span className="truncate">Копия и обновления</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2 text-left min-w-0 overflow-hidden cursor-pointer"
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
        </div>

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
