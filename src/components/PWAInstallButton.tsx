import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'footer';
}

export function PWAInstallButton({ variant = 'hero' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowIOSGuide(true);
    }
  };

  if (!isInstallable && !isIOS) {
    return null;
  }

  const buttonClass =
    variant === 'hero'
      ? 'inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-saffron bg-sand hover:bg-rule rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 text-xs font-medium text-saffron hover:underline whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isIOS && !isInstallable ? (
          <Share className="w-3.5 h-3.5" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        Установить на устройство
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Как установить Шрила Прабхупада Вечность на iPhone или iPad"
        >
          <div className="w-full max-w-sm rounded-xl bg-sheet border border-rule p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-2xl font-semibold text-ink">
                Установка на iPhone и iPad
              </h3>
              <button
                type="button"
                aria-label="Закрыть инструкцию"
                onClick={() => setShowIOSGuide(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="text-sm text-ink space-y-2.5 leading-relaxed list-decimal list-inside">
              <li>Откройте приложение в браузере <strong>Safari</strong>.</li>
              <li>Нажмите кнопку <strong>«Поделиться»</strong> на нижней панели.</li>
              <li>Выберите пункт <strong>«На экран „Домой“»</strong> и нажмите <strong>«Добавить»</strong>.</li>
            </ol>
            <p className="text-xs text-graphite leading-relaxed">
              После этого иконка <strong>«Шрила Прабхупада Вечность»</strong> появится на рабочем столе,
              а книги, документы и сохранённые аудиозаписи будут открываться офлайн.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 text-xs font-semibold bg-saffron-solid text-white rounded-lg hover:bg-saffron-hover transition-colors cursor-pointer"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
}
