import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { HomeView } from './components/eternity/HomeView';
import { BooksView } from './components/eternity/BooksView';
import { AudioView } from './components/eternity/AudioView';
import { LakshmiView } from './components/eternity/LakshmiView';
import { DocumentsView } from './components/eternity/DocumentsView';
import { ImagesView } from './components/eternity/ImagesView';
import { HistoryView } from './components/eternity/HistoryView';
import { FavoritesView } from './components/eternity/FavoritesView';
import { AudioPlayerBar } from './components/eternity/AudioPlayerBar';
import { BottomDockNav } from './components/eternity/BottomDockNav';
import { UpdateModal } from './components/eternity/UpdateModal';
import { GreetingAudioManager } from './components/eternity/GreetingAudioManager';
import { FullscreenAudioPlayer } from './components/eternity/FullscreenAudioPlayer';
import { ThemesModal } from './components/eternity/ThemesModal';
import { TelegramGroupModal } from './components/eternity/TelegramGroupModal';
import { AlertsModal } from './components/eternity/AlertsModal';
import { TelegramNotifierManager } from './components/eternity/TelegramNotifierManager';
import { VaishnavaCalendarModal } from './components/eternity/VaishnavaCalendarModal';
import { CalendarNotifierManager } from './components/eternity/CalendarNotifierManager';
import { VoiceAssistantModal } from './components/eternity/VoiceAssistantModal';
import { AudioSettingsModal } from './components/eternity/AudioSettingsModal';
import { AutoUpdateManager } from './components/eternity/AutoUpdateManager';
import { applyOtaUpdateAndReload } from './lib/otaUpdates';
import { RefreshCw, X } from 'lucide-react';
import { EternityProvider, useEternity } from './context/EternityContext';
import type { EternityTab } from './types/eternity';

function EternityShell() {
  const { ready, currentAudio } = useEternity();
  const [activeTab, setActiveTab] = useState<EternityTab>('home');
  const [updateOpen, setUpdateOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [tgGroupOpen, setTgGroupOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [audioPlayerOpen, setAudioPlayerOpen] = useState(false);
  const [otaUpdateAvailable, setOtaUpdateAvailable] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingTarget, setPendingTarget] = useState<{
    tab: EternityTab;
    id: string;
    chapterNumber?: number;
    pageNumber?: number;
    nonce?: number;
  } | null>(null);

  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleSelectTab = (tab: EternityTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToHit = (
    tab: EternityTab,
    targetId: string,
    jump?: { chapterNumber?: number; pageNumber?: number }
  ) => {
    setPendingTarget({
      tab,
      id: targetId,
      chapterNumber: jump?.chapterNumber,
      pageNumber: jump?.pageNumber,
      nonce: Date.now(),
    });
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeHighlight = pendingTarget && pendingTarget.tab === activeTab ? pendingTarget.id : null;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) {
      touchStartXRef.current = null;
      touchStartYRef.current = null;
      return;
    }
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const diffX = endX - touchStartXRef.current;
    const diffY = endY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    // Swipe left (significant horizontal left motion and minimal vertical deviation)
    if (diffX < -75 && Math.abs(diffX) > Math.abs(diffY) * 1.3) {
      setAudioPlayerOpen(true);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="min-h-dvh w-full max-w-full overflow-x-clip vedic-canvas text-ink flex flex-col"
    >
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenUpdates={() => setUpdateOpen(true)}
        onOpenThemes={() => setThemesOpen(true)}
        onOpenTelegramGroup={() => setTgGroupOpen(true)}
        onOpenAlerts={() => setAlertsOpen(true)}
        onOpenCalendar={() => setCalendarOpen(true)}
        onOpenAudioSettings={() => setAudioSettingsOpen(true)}
      />
      <OfflineBanner />
      {otaUpdateAvailable && (
        <div
          role="status"
          className="bg-teal-solid text-on-accent px-3 py-2 text-xs font-medium"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Доступно новое обновление по воздуху</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void applyOtaUpdateAndReload()}
                className="px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-on-accent text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Обновить
              </button>
              <button
                type="button"
                aria-label="Скрыть уведомление об обновлении"
                onClick={() => setOtaUpdateAvailable(false)}
                className="w-6 h-6 inline-flex items-center justify-center rounded-md hover:bg-white/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main
        className={`flex-1 max-w-6xl w-full min-w-0 mx-auto px-3 sm:px-6 pt-4 sm:pt-8 ${
          currentAudio
            ? 'pb-[calc(env(safe-area-inset-bottom)+13.5rem)] sm:pb-44'
            : 'pb-[calc(env(safe-area-inset-bottom)+8.75rem)] sm:pb-32'
        }`}
      >
        {!ready ? (
          <div className="py-24 text-center text-sm text-graphite">
            Загрузка офлайн-библиотеки…
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                onSelectTab={handleSelectTab}
                onOpenBhagavadGita={() => handleNavigateToHit('books', 'bg-as-it-is')}
              />
            )}
            {activeTab === 'books' && (
              <BooksView
                openBookId={activeHighlight}
                openBookJump={
                  pendingTarget && pendingTarget.tab === 'books' && (pendingTarget.chapterNumber || pendingTarget.pageNumber)
                    ? {
                        chapterNumber: pendingTarget.chapterNumber,
                        pageNumber: pendingTarget.pageNumber,
                        nonce: pendingTarget.nonce,
                      }
                    : null
                }
                onClearOpenBook={() => setPendingTarget(null)}
                onNotify={notify}
              />
            )}
            {activeTab === 'audio' && (
              <AudioView
                highlightId={activeHighlight}
                onOpenAudioSettings={() => setAudioSettingsOpen(true)}
                onNotify={notify}
              />
            )}
            {activeTab === 'lakshmi' && (
              <LakshmiView highlightId={activeHighlight} onNotify={notify} />
            )}
            {activeTab === 'documents' && (
              <DocumentsView highlightId={activeHighlight} onNotify={notify} />
            )}
            {activeTab === 'images' && (
              <ImagesView highlightId={activeHighlight} onNotify={notify} />
            )}
            {activeTab === 'history' && (
              <HistoryView highlightId={activeHighlight} onNotify={notify} />
            )}
            {activeTab === 'favorites' && (
              <FavoritesView
                onNavigateToHit={handleNavigateToHit}
                onSelectTab={handleSelectTab}
                onNotify={notify}
              />
            )}
          </>
        )}

        <footer className="mt-16 pt-6 border-t border-rule flex flex-wrap items-center justify-between gap-4 text-xs text-graphite">
          <span>Шрила Прабхупада Вечность · Офлайн-архив книг, аудио и истории ИСККОН</span>
          <div className="flex items-center gap-4">
            <PWAInstallButton variant="footer" />
            <button
              type="button"
              onClick={() => setUpdateOpen(true)}
              className="text-saffron hover:underline cursor-pointer whitespace-nowrap"
            >
              Обновление по воздуху / JSON
            </button>
          </div>
        </footer>
      </main>

      <AudioPlayerBar onOpenFullscreen={() => setAudioPlayerOpen(true)} />
      <GreetingAudioManager />
      <TelegramNotifierManager />
      <CalendarNotifierManager onOpenCalendar={() => setCalendarOpen(true)} />
      <BottomDockNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNavigateToHit={handleNavigateToHit}
        onOpenVoiceAssistant={() => setVoiceOpen(true)}
      />
      <UpdateModal open={updateOpen} onClose={() => setUpdateOpen(false)} onNotify={notify} />
      <ThemesModal open={themesOpen} onClose={() => setThemesOpen(false)} onNotify={notify} />
      <TelegramGroupModal
        open={tgGroupOpen}
        onClose={() => setTgGroupOpen(false)}
        onOpenAlerts={() => setAlertsOpen(true)}
        onNotify={notify}
      />
      <AlertsModal open={alertsOpen} onClose={() => setAlertsOpen(false)} onNotify={notify} />
      <VaishnavaCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        onOpenAlerts={() => setAlertsOpen(true)}
        onNotify={notify}
      />
      <VoiceAssistantModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onNavigateToHit={handleNavigateToHit}
        onSelectTab={handleSelectTab}
        onOpenCalendar={() => setCalendarOpen(true)}
        onOpenThemes={() => setThemesOpen(true)}
        onOpenTelegramGroup={() => setTgGroupOpen(true)}
        onOpenAlerts={() => setAlertsOpen(true)}
        onNotify={notify}
      />
      <AudioSettingsModal
        open={audioSettingsOpen}
        onClose={() => setAudioSettingsOpen(false)}
        onNotify={notify}
      />
      <AutoUpdateManager
        onUpdateAvailable={() => setOtaUpdateAvailable(true)}
        onNotify={notify}
      />
      <FullscreenAudioPlayer
        open={audioPlayerOpen}
        onClose={() => setAudioPlayerOpen(false)}
        onBackToAudio={() => {
          setAudioPlayerOpen(false);
          setActiveTab('audio');
        }}
        onNotify={notify}
      />

      {toast && (
        <div
          role="status"
          className="fixed top-[calc(env(safe-area-inset-top)+4.25rem)] left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-24px)] text-center px-4 py-2.5 text-xs font-medium bg-player text-on-accent rounded-lg shadow-xl border border-player-border"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EternityProvider>
        <EternityShell />
      </EternityProvider>
    </ErrorBoundary>
  );
}
