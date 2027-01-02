import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Check, Music, Play, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import {
  ALERT_SOUNDS,
  clearCustomAlertFile,
  hasCustomAlertBlob,
  loadCustomAlertName,
  loadTelegramGroupSettings,
  playNotificationChime,
  saveCustomAlertFile,
  saveTelegramGroupSettings,
  type AlertSoundId,
} from '../../lib/vedicAlerts';

interface AlertsModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function AlertsModal({ open, onClose, onNotify }: AlertsModalProps) {
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [soundId, setSoundId] = useState<AlertSoundId>('temple-bell');
  const [volume, setVolume] = useState(0.75);
  const [hasCustom, setHasCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const s = loadTelegramGroupSettings();
    setAlertsEnabled(s.alertsEnabled);
    setSoundId(s.soundId);
    setVolume(s.volume);
    setCustomName(loadCustomAlertName());
    void hasCustomAlertBlob().then((yes) => {
      if (active) setHasCustom(yes);
    });
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    } else {
      setPermission('unsupported');
    }
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const persist = (patch: Partial<{ alertsEnabled: boolean; soundId: AlertSoundId; volume: number }>) => {
    const current = loadTelegramGroupSettings();
    saveTelegramGroupSettings({ ...current, ...patch });
  };

  const handleToggleAlerts = async () => {
    const next = !alertsEnabled;
    setAlertsEnabled(next);
    persist({ alertsEnabled: next });
    if (next && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        const res = await Notification.requestPermission();
        setPermission(res);
      } catch {
        // ignore permission prompt error
      }
    }
    onNotify(next ? 'Оповещения включены.' : 'Оповещения выключены.');
  };

  const handleSelectSound = (id: AlertSoundId) => {
    setSoundId(id);
    persist({ soundId: id });
    playNotificationChime(id, volume);
  };

  const handleUploadCustomMelody = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      onNotify('Для мелодии оповещения выберите файл меньше 20 МБ.');
      return;
    }
    try {
      await saveCustomAlertFile(file);
      setHasCustom(true);
      setCustomName(file.name);
      setSoundId('custom');
      persist({ soundId: 'custom' });
      playNotificationChime('custom', volume);
      onNotify(`Мелодия «${file.name.replace(/\.[^.]+$/, '')}» добавлена и выбрана для оповещений!`);
    } catch {
      onNotify('Не удалось сохранить аудиофайл на устройстве.');
    }
  };

  const handleDeleteCustomMelody = async () => {
    await clearCustomAlertFile();
    setHasCustom(false);
    setCustomName('');
    if (soundId === 'custom') {
      setSoundId('temple-bell');
      persist({ soundId: 'temple-bell' });
    }
    onNotify('Своя мелодия удалена. Выбран «Храмовый колокольчик».');
  };

  const handleRequestBrowserPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setPermission(res);
      if (res === 'granted') {
        onNotify('Системные уведомления разрешены!');
      } else if (res === 'denied') {
        onNotify('Уведомления заблокированы в настройках браузера или телефона.');
      }
    } catch {
      onNotify('Не удалось запросить разрешение на уведомления.');
    }
  };

  const handleTestAlert = () => {
    playNotificationChime(soundId, volume);
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Шрила Прабхупада Вечность', {
          body: 'Проверка оповещения: новое сообщение или день экадаши.',
          icon: '/pwa-192x192.png',
        });
      } catch {
        // ignore on restricted environments
      }
    }
    onNotify('Тестовое оповещение проиграно.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Оповещения и ведические мелодии"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-t-3xl sm:rounded-2xl bg-sheet border border-rule shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-rule rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-rule flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0 mt-0.5">
              <Bell className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink leading-tight">
                Оповещения
              </h2>
              <p className="text-xs text-graphite mt-0.5 leading-relaxed">
                Выберите ведическую мелодию с колокольчиками или загрузите свою прямо с телефона.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Закрыть окно"
            onClick={onClose}
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-graphite hover:text-ink hover:bg-sand cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Master Toggle */}
          <div className="rounded-xl border border-rule bg-paper p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {alertsEnabled ? (
                <Bell className="w-5 h-5 text-saffron shrink-0" />
              ) : (
                <BellOff className="w-5 h-5 text-graphite shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  Звуковые уведомления
                </p>
                <p className="text-xs text-graphite">
                  {alertsEnabled ? 'Для Telegram-группы, экадаши и праздников' : 'Выключены'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={alertsEnabled}
              onClick={() => void handleToggleAlerts()}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                alertsEnabled ? 'bg-saffron-solid' : 'bg-rule'
              }`}
            >
              <span
                className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  alertsEnabled ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          {/* Add Custom Melody from Phone */}
          <div className="rounded-2xl border border-saffron/35 bg-sand/45 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Music className="w-4 h-4 text-saffron shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink leading-tight">
                    Своя мелодия с телефона
                  </p>
                  <p className="text-xs text-graphite mt-0.5 leading-relaxed">
                    {hasCustom && customName
                      ? `Сохранена офлайн: ${customName}`
                      : 'Загрузите короткий MP3, WAV, M4A или OGG — мелодия сохранится офлайн.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover cursor-pointer min-h-[40px]"
              >
                <Upload className="w-3.5 h-3.5" />
                {hasCustom ? 'Заменить мелодию' : 'Добавить мелодию'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus"
                onChange={(e) => void handleUploadCustomMelody(e)}
                className="hidden"
              />

              {hasCustom && (
                <>
                  <button
                    type="button"
                    onClick={() => handleSelectSound('custom')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border cursor-pointer min-h-[40px] ${
                      soundId === 'custom'
                        ? 'bg-teal-solid text-on-accent border-transparent'
                        : 'bg-paper text-ink border-rule hover:bg-sand'
                    }`}
                  >
                    {soundId === 'custom' ? <Check className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-saffron" />}
                    {soundId === 'custom' ? 'Выбрана' : 'Выбрать'}
                  </button>
                  <button
                    type="button"
                    aria-label="Удалить свою мелодию"
                    onClick={() => void handleDeleteCustomMelody()}
                    className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-graphite hover:text-maroon hover:bg-paper cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Browser / Phone notification permission */}
          {permission !== 'unsupported' && permission !== 'granted' && (
            <div className="rounded-xl border border-rule bg-paper px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink leading-relaxed flex-1 min-w-[180px]">
                {permission === 'denied'
                  ? 'Системные уведомления отключены в настройках браузера — баннер внутри приложения продолжит работать.'
                  : 'Разрешите системные уведомления, чтобы получать напоминания поверх других вкладок.'}
              </p>
              {permission === 'default' && (
                <button
                  type="button"
                  onClick={() => void handleRequestBrowserPermission()}
                  className="px-3.5 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer whitespace-nowrap min-h-[38px]"
                >
                  Разрешить
                </button>
              )}
            </div>
          )}

          {/* Melody Selection */}
          <div className="space-y-2.5">
            <h3 className="font-display text-xl font-semibold text-ink">
              Ведические мелодии
            </h3>
            <div className="divide-y divide-rule rounded-2xl border border-rule bg-paper overflow-hidden">
              {hasCustom && (
                <div
                  className={`px-4 py-3 flex items-center gap-3 transition-colors ${
                    soundId === 'custom' ? 'bg-sand/70' : 'hover:bg-sand/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectSound('custom')}
                    className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer"
                  >
                    <span
                      className={`w-6 h-6 rounded-full border inline-flex items-center justify-center shrink-0 ${
                        soundId === 'custom'
                          ? 'bg-saffron-solid border-saffron-solid text-on-accent'
                          : 'border-rule bg-sheet'
                      }`}
                    >
                      {soundId === 'custom' && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${soundId === 'custom' ? 'text-saffron' : 'text-ink'}`}>
                        {customName ? customName.replace(/\.[^.]+$/, '') : 'Своя мелодия'}
                      </p>
                      <p className="text-[11px] text-graphite truncate">
                        Загружена с телефона · Офлайн
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Прослушать свою мелодию"
                    onClick={() => playNotificationChime('custom', volume)}
                    className="w-10 h-10 rounded-xl bg-sand hover:bg-rule text-saffron inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4 ml-0.5" />
                  </button>
                </div>
              )}

              {ALERT_SOUNDS.map((sound) => {
                const selected = soundId === sound.id;
                const isSilent = sound.id === 'silent';
                return (
                  <div
                    key={sound.id}
                    className={`px-4 py-3 flex items-center gap-3 transition-colors ${
                      selected ? 'bg-sand/70' : 'hover:bg-sand/30'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSound(sound.id)}
                      className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer"
                    >
                      <span
                        className={`w-6 h-6 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-saffron-solid border-saffron-solid text-on-accent'
                            : 'border-rule bg-sheet'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${selected ? 'text-saffron' : 'text-ink'}`}>
                          {sound.name}
                        </p>
                        <p className="text-[11px] text-graphite leading-snug">
                          {sound.description} · <span className="font-mono-tabular">{sound.durationLabel}</span>
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Прослушать: ${sound.name}`}
                      onClick={() => {
                        if (isSilent) {
                          onNotify('Выбран беззвучный режим.');
                        } else {
                          playNotificationChime(sound.id, volume);
                        }
                      }}
                      className="w-10 h-10 rounded-xl bg-sand hover:bg-rule text-saffron inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      {isSilent ? <VolumeX className="w-4 h-4 text-graphite" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Volume Slider */}
          <div className="space-y-2 rounded-xl border border-rule bg-paper px-4 py-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-ink">
                <Volume2 className="w-4 h-4 text-saffron" />
                Громкость мелодии
              </span>
              <span className="font-mono-tabular text-graphite">
                {Math.round(volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                persist({ volume: v });
              }}
              aria-label="Громкость оповещения"
              className="w-full accent-saffron cursor-pointer"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-rule flex flex-wrap items-center justify-between gap-2 bg-paper/60 shrink-0 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5">
          <button
            type="button"
            onClick={handleTestAlert}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-sand text-ink rounded-xl hover:bg-rule cursor-pointer min-h-[42px]"
          >
            <Bell className="w-4 h-4 text-saffron" />
            Проверить уведомление
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover cursor-pointer min-h-[42px]"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
