import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-[calc(env(safe-area-inset-top)+4rem)] left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-24px)] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-maroon-solid text-on-accent rounded-lg shadow-lg text-center"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Нет сети — работает офлайн</span>
    </div>
  );
}
