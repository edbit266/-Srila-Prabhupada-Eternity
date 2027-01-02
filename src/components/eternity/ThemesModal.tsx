import { Check, Moon, Palette, Sun, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { VEDIC_THEMES, type VedicThemeId } from '../../lib/vedicThemes';

interface ThemesModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function ThemesModal({ open, onClose, onNotify }: ThemesModalProps) {
  const { vedicTheme, setVedicTheme, theme, toggleTheme } = useEternity();

  if (!open) return null;

  const handleSelect = (id: VedicThemeId, name: string) => {
    setVedicTheme(id);
    onNotify(`Применена тема «${name}».`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Темы оформления"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-t-3xl sm:rounded-2xl bg-sheet border border-rule shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1.5 bg-rule rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-rule flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0 mt-0.5">
              <Palette className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink leading-tight">
                Ведические темы
              </h2>
              <p className="text-xs sm:text-sm text-graphite mt-0.5">
                Выберите палитру — оформление сразу изменится во всём приложении.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Закрыть темы"
            onClick={onClose}
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-graphite hover:text-ink hover:bg-sand cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Theme cards grid */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {VEDIC_THEMES.map((item) => {
              const active = vedicTheme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id, item.name)}
                  aria-pressed={active}
                  className={`group text-left rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col focus-visible:outline-2 ${
                    active
                      ? 'border-saffron ring-2 ring-saffron/30 bg-sand/50 shadow-md'
                      : 'border-rule bg-paper hover:border-saffron/60 hover:shadow-sm'
                  }`}
                >
                  {/* Visual palette preview band */}
                  <div
                    className="relative h-24 w-full p-3.5 flex flex-col justify-between overflow-hidden"
                    style={{ background: item.previewBg }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-medium tracking-wide truncate"
                        style={{ color: item.previewMuted }}
                      >
                        {item.defaultMode === 'dark' ? 'Ночная палитра' : 'Светлая палитра'}
                      </span>
                      {active ? (
                        <span
                          className="w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 shadow-sm"
                          style={{ backgroundColor: item.previewAccent, color: '#FFFFFF' }}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                        </span>
                      ) : null}
                    </div>

                    {/* Mini UI mock preview inside swatch */}
                    <div
                      className="rounded-lg px-3 py-2 flex items-center justify-between gap-2 shadow-xs"
                      style={{ backgroundColor: item.previewCard }}
                    >
                      <div className="min-w-0">
                        <div
                          className="font-display text-base font-semibold leading-none truncate"
                          style={{ color: item.previewInk }}
                        >
                          Ом Намо Нараяная
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                        {item.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Theme description */}
                  <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-xl font-semibold text-ink leading-snug">
                          {item.name}
                        </h3>
                        {active && (
                          <span className="text-[11px] font-medium text-saffron shrink-0">
                            Активна
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-saffron">
                        {item.subtitle}
                      </p>
                    </div>
                    <p className="text-xs text-graphite leading-relaxed pt-1">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Light / Dark quick variant toggle */}
          {vedicTheme !== 'vrindavan' && (
            <div className="rounded-xl border border-rule bg-paper px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  Оттенок выбранной темы
                </p>
                <p className="text-xs text-graphite">
                  Переключите светлый или вечерний режим для текущей палитры.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-sand text-ink hover:bg-rule transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-saffron" />
                    Светлый
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-saffron" />
                    Тёмный
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-rule flex items-center justify-end bg-paper/60 shrink-0 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover transition-colors cursor-pointer min-h-[44px]"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
