import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Search,
  Settings,
  Sparkles,
  Sunrise,
  Trash2,
  X,
} from 'lucide-react';
import {
  CITY_PRESETS,
  COUNTRY_SUGGESTIONS,
  MONTH_NAMES_RU,
  WEEKDAYS_SHORT_RU,
  buildMonthGrid,
  dateKeyFromParts,
  loadCalendarNotes,
  loadCalendarSettings,
  saveCalendarNote,
  saveCalendarSettings,
  type CalendarDayCell,
  type CalendarSettings,
  type CityPreset,
} from '../../lib/vaishnavaCalendar';
import { getAlertSoundMeta, loadTelegramGroupSettings } from '../../lib/vedicAlerts';

interface VaishnavaCalendarModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAlerts: () => void;
  onNotify: (msg: string) => void;
}

type ModalTab = 'grid' | 'list' | 'settings';
type ListFilter = 'all' | 'ekadashi' | 'festival' | 'notes';

export function VaishnavaCalendarModal({
  open,
  onClose,
  onOpenAlerts,
  onNotify,
}: VaishnavaCalendarModalProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [tab, setTab] = useState<ModalTab>('grid');
  const [listFilter, setListFilter] = useState<ListFilter>('all');
  const [settings, setSettings] = useState<CalendarSettings>(() => loadCalendarSettings());
  const [notes, setNotes] = useState<Record<string, string>>(() => loadCalendarNotes());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    dateKeyFromParts(now.getFullYear(), now.getMonth(), now.getDate())
  );
  const [noteDraft, setNoteDraft] = useState('');

  // City search state
  const [countryInput, setCountryInput] = useState(settings.country);
  const [cityInput, setCityInput] = useState(settings.city);
  const [searchingCity, setSearchingCity] = useState(false);
  const [cityResults, setCityResults] = useState<CityPreset[]>([]);
  const [citySearchError, setCitySearchError] = useState<string | null>(null);
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);

  useEffect(() => {
    if (!open) return;
    const latest = loadCalendarSettings();
    setSettings(latest);
    setCountryInput(latest.country);
    setCityInput(latest.city);
    setCityResults([]);
    setCitySearchError(null);
    setHasSearchedOnce(false);
    setNotes(loadCalendarNotes());
  }, [open]);

  // Live debounced search for Country + City inside Settings tab
  useEffect(() => {
    if (!open || tab !== 'settings') return;
    const cityTrim = cityInput.trim();
    const countryTrim = countryInput.trim();

    if (cityTrim.length < 2) {
      if (countryTrim.length >= 2) {
        const lowerCountry = countryTrim.toLowerCase().replace(/ё/g, 'е');
        const byCountry = CITY_PRESETS.filter((p) =>
          p.country.toLowerCase().replace(/ё/g, 'е').includes(lowerCountry)
        );
        setCityResults(byCountry);
        setCitySearchError(null);
      } else {
        setCityResults([]);
      }
      return;
    }

    // Avoid auto-fetching immediately for the already saved exact city+country pair
    if (
      !hasSearchedOnce &&
      cityTrim.toLowerCase() === settings.city.toLowerCase() &&
      countryTrim.toLowerCase() === settings.country.toLowerCase()
    ) {
      return;
    }

    const lowerCity = cityTrim.toLowerCase().replace(/ё/g, 'е');
    const lowerCountry = countryTrim.toLowerCase().replace(/ё/g, 'е');
    const localHits = CITY_PRESETS.filter((p) => {
      const mc = p.city.toLowerCase().replace(/ё/g, 'е').includes(lowerCity);
      const mCountry = !lowerCountry || p.country.toLowerCase().replace(/ё/g, 'е').includes(lowerCountry);
      return mc && mCountry;
    });

    if (localHits.length > 0) {
      setCityResults(localHits);
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingCity(true);
      setCitySearchError(null);
      try {
        const params = new URLSearchParams({ city: cityTrim, country: countryTrim });
        const resp = await fetch(`/api/calendar/geocode?${params.toString()}`);
        const data = (await resp.json()) as { results?: CityPreset[]; error?: string };
        if (cancelled) return;
        if (resp.ok && Array.isArray(data.results) && data.results.length > 0) {
          setCityResults(data.results);
          setCitySearchError(null);
        } else if (localHits.length > 0) {
          setCityResults(localHits);
        } else {
          setCityResults([]);
          setCitySearchError(data?.error || 'Город не найден. Проверьте написание или выберите из списка.');
        }
      } catch {
        if (cancelled) return;
        if (localHits.length > 0) {
          setCityResults(localHits);
        } else {
          setCitySearchError('Нет связи для онлайн-поиска — выберите город из списка ниже.');
        }
      } finally {
        if (!cancelled) setSearchingCity(false);
      }
    }, 380);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, tab, cityInput, countryInput, settings.city, settings.country, hasSearchedOnce]);

  const monthCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, settings),
    [viewYear, viewMonth, settings]
  );

  const selectedCell: CalendarDayCell | null = useMemo(() => {
    return (
      monthCells.find((c) => c.dateKey === selectedDateKey) ??
      monthCells.find((c) => c.isToday) ??
      monthCells.find((c) => c.inCurrentMonth) ??
      null
    );
  }, [monthCells, selectedDateKey]);

  useEffect(() => {
    if (selectedCell) {
      setNoteDraft(notes[selectedCell.dateKey] || '');
    }
  }, [selectedCell, notes]);

  const monthStats = useMemo(() => {
    const inMonth = monthCells.filter((c) => c.inCurrentMonth);
    const ekadashiCount = inMonth.reduce(
      (sum, c) => sum + c.events.filter((e) => e.kind === 'ekadashi').length,
      0
    );
    const festivalCount = inMonth.reduce(
      (sum, c) => sum + c.events.filter((e) => e.kind === 'festival').length,
      0
    );
    return { ekadashiCount, festivalCount };
  }, [monthCells]);

  const filteredListCells = useMemo(() => {
    return monthCells.filter((c) => {
      if (!c.inCurrentMonth) return false;
      const hasNote = Boolean(notes[c.dateKey]);
      if (listFilter === 'ekadashi') return c.events.some((e) => e.kind === 'ekadashi' || e.kind === 'parana');
      if (listFilter === 'festival') return c.events.some((e) => e.kind === 'festival' || e.kind === 'lunar');
      if (listFilter === 'notes') return hasNote;
      return c.events.length > 0 || hasNote;
    });
  }, [monthCells, notes, listFilter]);

  if (!open) return null;

  const currentAlertSound = getAlertSoundMeta(loadTelegramGroupSettings().soundId).name;

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
    setSelectedDateKey(dateKeyFromParts(t.getFullYear(), t.getMonth(), t.getDate()));
  };

  const updateSettings = (patch: Partial<CalendarSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveCalendarSettings(next);
  };

  const handleApplyCity = (preset: CityPreset) => {
    updateSettings({
      country: preset.country,
      city: preset.city,
      lat: preset.lat,
      lon: preset.lon,
      utcOffsetHours: preset.utcOffsetHours,
      timezone: preset.timezone,
    });
    setCountryInput(preset.country);
    setCityInput(preset.city);
    setCityResults([]);
    setCitySearchError(null);
    setHasSearchedOnce(false);
    const regionPart = preset.admin1 && preset.admin1 !== preset.city ? `, ${preset.admin1}` : '';
    onNotify(`Календарь пересчитан для: ${preset.city}${regionPart}${preset.country ? `, ${preset.country}` : ''}.`);
  };

  const handleSearchCityOnline = async (e: React.FormEvent) => {
    e.preventDefault();
    const cityTrim = cityInput.trim();
    const countryTrim = countryInput.trim();
    if (cityTrim.length < 2) {
      setCitySearchError('Введите название города (минимум 2 буквы).');
      return;
    }

    setHasSearchedOnce(true);
    const lowerCity = cityTrim.toLowerCase().replace(/ё/g, 'е');
    const lowerCountry = countryTrim.toLowerCase().replace(/ё/g, 'е');
    const localHits = CITY_PRESETS.filter(
      (p) =>
        p.city.toLowerCase().replace(/ё/g, 'е').includes(lowerCity) &&
        (!lowerCountry || p.country.toLowerCase().replace(/ё/g, 'е').includes(lowerCountry))
    );

    setSearchingCity(true);
    setCitySearchError(null);
    try {
      const params = new URLSearchParams({ city: cityTrim, country: countryTrim });
      const resp = await fetch(`/api/calendar/geocode?${params.toString()}`);
      const data = (await resp.json()) as { results?: CityPreset[]; error?: string };
      if (resp.ok && Array.isArray(data.results) && data.results.length > 0) {
        setCityResults(data.results);
        if (data.results.length === 1) {
          handleApplyCity(data.results[0]);
        }
      } else if (localHits.length > 0) {
        setCityResults(localHits);
        if (localHits.length === 1) {
          handleApplyCity(localHits[0]);
        }
      } else {
        setCityResults([]);
        setCitySearchError(data?.error || 'Город не найден. Попробуйте ввести иначе или выберите из списка.');
      }
    } catch {
      if (localHits.length > 0) {
        setCityResults(localHits);
      } else {
        setCitySearchError('Нет связи для онлайн-поиска — выберите город из списка ниже.');
      }
    } finally {
      setSearchingCity(false);
    }
  };

  const handleSaveNote = () => {
    if (!selectedCell) return;
    const nextNotes = saveCalendarNote(selectedCell.dateKey, noteDraft);
    setNotes({ ...nextNotes });
    onNotify(noteDraft.trim() ? 'Заметка сохранена в календаре.' : 'Заметка удалена.');
  };

  const formatSelectedDateTitle = (cell: CalendarDayCell) => {
    return `${cell.day} ${MONTH_NAMES_RU[cell.monthZero].toLowerCase()} ${cell.year}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Вайшнавский календарь"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-t-3xl sm:rounded-2xl bg-sheet border border-rule shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-rule rounded-full mx-auto mt-3 shrink-0" />

        {/* Top Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-rule flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-amber-500 text-white inline-flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
              <CalendarDays className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink leading-tight">
                Вайшнавский календарь
              </h2>
              <p className="text-xs text-graphite mt-0.5 flex flex-wrap items-center gap-1.5">
                <MapPin className="w-3 h-3 text-saffron shrink-0" />
                <span>{settings.city}{settings.country ? `, ${settings.country}` : ''}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {monthStats.ekadashiCount} экадаши · {monthStats.festivalCount} праздн.
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Закрыть календарь"
            onClick={onClose}
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-graphite hover:text-ink hover:bg-sand cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-rule bg-paper/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-sand">
            <button
              type="button"
              onClick={() => setTab('grid')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'grid' ? 'bg-sheet text-ink shadow-xs' : 'text-graphite hover:text-ink'
              }`}
            >
              Месяц
            </button>
            <button
              type="button"
              onClick={() => setTab('list')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'list' ? 'bg-sheet text-ink shadow-xs' : 'text-graphite hover:text-ink'
              }`}
            >
              Список событий
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'settings' ? 'bg-sheet text-ink shadow-xs' : 'text-graphite hover:text-ink'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Город и сигналы
            </button>
          </div>

          {tab !== 'settings' && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Предыдущий месяц"
                onClick={goPrevMonth}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-paper border border-rule text-ink hover:bg-sand cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="px-3 h-9 rounded-lg text-xs font-semibold bg-paper border border-rule text-ink hover:bg-sand whitespace-nowrap cursor-pointer"
              >
                {MONTH_NAMES_RU[viewMonth]} {viewYear}
              </button>
              <button
                type="button"
                aria-label="Следующий месяц"
                onClick={goNextMonth}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-paper border border-rule text-ink hover:bg-sand cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {tab === 'grid' && (
            <>
              {/* Legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-graphite">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-400/50 border border-amber-500" />
                  <strong className="text-ink font-medium">Экадаши (пост)</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-maroon/25 border border-maroon/70" />
                  Праздник / явление
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal" />
                  Парана / луна
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-saffron" />
                  Заметка
                </span>
              </div>

              {/* Calendar Grid */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-7 gap-1 text-center">
                  {WEEKDAYS_SHORT_RU.map((wd, idx) => (
                    <div
                      key={wd}
                      className={`text-[11px] font-semibold py-1 ${
                        idx >= 5 ? 'text-maroon' : 'text-graphite'
                      }`}
                    >
                      {wd}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                  {monthCells.map((cell) => {
                    const hasEkadashi = cell.events.some((e) => e.kind === 'ekadashi');
                    const hasFestival = cell.events.some((e) => e.kind === 'festival');
                    const hasParana = cell.events.some((e) => e.kind === 'parana');
                    const hasLunar = cell.events.some((e) => e.kind === 'lunar');
                    const hasNote = Boolean(notes[cell.dateKey]);
                    const isSelected = selectedCell?.dateKey === cell.dateKey;

                    let cellStyle = 'bg-paper border-rule text-ink hover:bg-sand/70';
                    if (hasEkadashi) {
                      cellStyle =
                        'bg-amber-400/28 dark:bg-amber-500/28 border-amber-500/80 dark:border-amber-400/80 text-amber-950 dark:text-amber-100 hover:bg-amber-400/40';
                    } else if (hasFestival) {
                      cellStyle =
                        'bg-maroon/16 dark:bg-maroon/25 border-maroon/55 text-ink hover:bg-maroon/24';
                    } else if (hasParana) {
                      cellStyle = 'bg-teal/10 border-teal/35 text-ink hover:bg-teal/16';
                    }

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() => {
                          setSelectedDateKey(cell.dateKey);
                          if (!cell.inCurrentMonth) {
                            setViewYear(cell.year);
                            setViewMonth(cell.monthZero);
                          }
                        }}
                        className={`relative min-h-[50px] sm:min-h-[68px] p-1 sm:p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${cellStyle} ${
                          !cell.inCurrentMonth ? 'opacity-40' : ''
                        } ${
                          isSelected ? 'ring-2 ring-saffron ring-offset-1 ring-offset-sheet shadow-sm' : ''
                        } ${cell.isToday && !isSelected ? 'border-saffron border-2' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-0.5 w-full">
                          <span
                            className={`text-xs sm:text-sm font-mono-tabular leading-none ${
                              hasEkadashi
                                ? 'font-bold'
                                : cell.isToday
                                  ? 'font-bold text-saffron'
                                  : 'font-semibold'
                            }`}
                          >
                            {cell.day}
                          </span>
                          <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                            {hasEkadashi && <span className="w-2 h-2 rounded-full bg-amber-500" />}
                            {hasFestival && <span className="w-2 h-2 rounded-full bg-maroon" />}
                            {(hasParana || hasLunar) && !hasEkadashi && !hasFestival && (
                              <span className="w-1.5 h-1.5 rounded-full bg-teal" />
                            )}
                            {hasNote && <span className="w-1.5 h-1.5 rounded-full bg-saffron" />}
                          </span>
                        </div>

                        {hasEkadashi ? (
                          <span className="hidden sm:block text-[10px] font-semibold leading-tight truncate text-amber-900 dark:text-amber-200">
                            Экадаши
                          </span>
                        ) : hasFestival ? (
                          <span className="hidden sm:block text-[10px] font-semibold leading-tight truncate text-maroon">
                            Праздник
                          </span>
                        ) : hasParana ? (
                          <span className="hidden sm:block text-[10px] font-medium leading-tight truncate text-teal">
                            Парана
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Day Detail Card */}
              {selectedCell && (
                <section className="rounded-2xl border border-rule bg-paper p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule pb-3">
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-ink leading-tight">
                        {formatSelectedDateTitle(selectedCell)}
                      </h3>
                      <p className="text-xs text-graphite mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{selectedCell.tithiName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular">
                          <Sunrise className="w-3.5 h-3.5 text-saffron" />
                          Восход {selectedCell.sunriseLabel}
                        </span>
                      </p>
                    </div>
                    {selectedCell.isToday && (
                      <span className="text-xs font-semibold text-saffron">Сегодня</span>
                    )}
                  </div>

                  {selectedCell.events.length === 0 ? (
                    <p className="text-xs sm:text-sm text-graphite leading-relaxed">
                      Обычный благоприятный день для повторения маха-мантры и чтения священных писаний.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedCell.events.map((ev) => {
                        const isEk = ev.kind === 'ekadashi';
                        const isFest = ev.kind === 'festival';
                        const isParana = ev.kind === 'parana';
                        return (
                          <div
                            key={ev.id}
                            className={`rounded-xl border p-3.5 space-y-1.5 ${
                              isEk
                                ? 'bg-amber-400/20 dark:bg-amber-500/20 border-amber-500/60'
                                : isFest
                                  ? 'bg-maroon/12 border-maroon/40'
                                  : isParana
                                    ? 'bg-teal/10 border-teal/35'
                                    : 'bg-sand/50 border-rule'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-sm sm:text-base font-semibold text-ink leading-snug flex items-center gap-1.5">
                                  {(isEk || isFest) && (
                                    <Sparkles
                                      className={`w-4 h-4 shrink-0 ${
                                        isEk ? 'text-amber-600 dark:text-amber-300' : 'text-maroon'
                                      }`}
                                    />
                                  )}
                                  {ev.title}
                                </h4>
                                <p className="text-xs text-graphite mt-0.5">{ev.subtitle}</p>
                              </div>
                              <span className="text-[11px] font-medium text-graphite shrink-0">
                                {ev.masaName.split(' ')[0]}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-ink/90 leading-relaxed">
                              {ev.description}
                            </p>
                            {ev.fastInfo && (
                              <p className="text-xs font-medium text-saffron pt-0.5">
                                Пост: {ev.fastInfo}
                              </p>
                            )}
                            {ev.paranaWindow && (
                              <p className="text-xs font-medium text-teal flex items-center gap-1.5 pt-0.5">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                {ev.paranaWindow}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Personal Note for this day */}
                  <div className="space-y-2 pt-2 border-t border-rule">
                    <label htmlFor="calendar-day-note" className="block text-xs font-semibold text-ink">
                      Личная заметка или напоминание на этот день
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="calendar-day-note"
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="например, Особый пост / киртан / почитать главу 18"
                        className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-sheet border border-rule rounded-lg text-ink placeholder:text-graphite/60"
                      />
                      <button
                        type="button"
                        onClick={handleSaveNote}
                        className="px-3.5 py-2 text-xs font-semibold bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover whitespace-nowrap cursor-pointer"
                      >
                        Сохранить
                      </button>
                      {notes[selectedCell.dateKey] && (
                        <button
                          type="button"
                          aria-label="Удалить заметку"
                          onClick={() => {
                            setNoteDraft('');
                            const next = saveCalendarNote(selectedCell.dateKey, '');
                            setNotes({ ...next });
                            onNotify('Заметка удалена.');
                          }}
                          className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:text-maroon hover:bg-sand shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              )}
            </>
          )}

          {tab === 'list' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Всё' },
                    { id: 'ekadashi', label: 'Экадаши и парана' },
                    { id: 'festival', label: 'Праздники и луна' },
                    { id: 'notes', label: 'Мои заметки' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setListFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      listFilter === f.id
                        ? 'bg-saffron-solid text-on-accent border-transparent'
                        : 'bg-paper text-ink border-rule hover:bg-sand'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredListCells.length === 0 ? (
                <div className="py-10 text-center text-xs sm:text-sm text-graphite rounded-xl border border-dashed border-rule bg-paper/70">
                  В этом месяце нет записей по выбранному фильтру.
                </div>
              ) : (
                <div className="divide-y divide-rule rounded-2xl border border-rule bg-paper overflow-hidden">
                  {filteredListCells.map((cell) => (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(cell.dateKey);
                        setTab('grid');
                      }}
                      className="w-full px-4 py-3 text-left flex items-start gap-3.5 hover:bg-sand/50 transition-colors cursor-pointer"
                    >
                      <div
                        className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 border ${
                          cell.events.some((e) => e.kind === 'ekadashi')
                            ? 'bg-amber-400/30 border-amber-500/70 text-amber-950 dark:text-amber-100'
                            : cell.events.some((e) => e.kind === 'festival')
                              ? 'bg-maroon/15 border-maroon/50 text-ink'
                              : 'bg-sand border-rule text-ink'
                        }`}
                      >
                        <span className="font-mono-tabular text-base font-bold leading-none">
                          {cell.day}
                        </span>
                        <span className="text-[10px] text-graphite mt-0.5 leading-none">
                          {MONTH_NAMES_RU[cell.monthZero].slice(0, 3)}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        {cell.events.map((ev) => (
                          <div key={ev.id}>
                            <p
                              className={`text-sm font-semibold leading-snug ${
                                ev.kind === 'ekadashi'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : ev.kind === 'festival'
                                    ? 'text-maroon'
                                    : 'text-ink'
                              }`}
                            >
                              {ev.title}
                            </p>
                            <p className="text-xs text-graphite truncate">{ev.subtitle}</p>
                          </div>
                        ))}
                        {notes[cell.dateKey] && (
                          <p className="text-xs text-saffron truncate">
                            Заметка: {notes[cell.dateKey]}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-5">
              {/* Country & City Form */}
              <form onSubmit={(e) => void handleSearchCityOnline(e)} className="rounded-2xl border border-rule bg-paper p-4 sm:p-5 space-y-4">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-saffron shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-xl font-semibold text-ink leading-tight">
                      Страна и город для расчёта постов
                    </h3>
                    <p className="text-xs text-graphite mt-0.5">
                      Сейчас выбрано: <strong className="text-ink">{settings.city}{settings.country ? `, ${settings.country}` : ''}</strong> (UTC{settings.utcOffsetHours >= 0 ? `+${settings.utcOffsetHours}` : settings.utcOffsetHours}).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="cal-country" className="text-xs font-medium text-ink">Страна</label>
                    <input
                      id="cal-country"
                      type="text"
                      list="cal-country-list"
                      value={countryInput}
                      onChange={(e) => {
                        setHasSearchedOnce(true);
                        setCountryInput(e.target.value);
                      }}
                      placeholder="например, Россия, Украина, Индия"
                      className="w-full px-3.5 py-2.5 text-sm bg-sheet border border-rule rounded-xl text-ink"
                    />
                    <datalist id="cal-country-list">
                      {COUNTRY_SUGGESTIONS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cal-city" className="text-xs font-medium text-ink">Город</label>
                    <input
                      id="cal-city"
                      type="text"
                      value={cityInput}
                      onChange={(e) => {
                        setHasSearchedOnce(true);
                        setCityInput(e.target.value);
                      }}
                      placeholder="например, Москва, Киев, Винница, Берлин"
                      className="w-full px-3.5 py-2.5 text-sm bg-sheet border border-rule rounded-xl text-ink"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={searchingCity}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover disabled:opacity-60 cursor-pointer min-h-[42px]"
                  >
                    {searchingCity ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    {searchingCity ? 'Поиск города…' : 'Найти город'}
                  </button>
                  <span className="text-[11px] text-graphite">
                    Подсказки подтягиваются автоматически при вводе
                  </span>
                </div>

                {citySearchError && (
                  <p className="text-xs text-maroon">{citySearchError}</p>
                )}

                {cityResults.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-medium text-graphite">
                      Найденные варианты — нажмите, чтобы применить:
                    </p>
                    <div className="divide-y divide-rule rounded-xl border border-rule bg-sheet overflow-hidden max-h-56 overflow-y-auto">
                      {cityResults.map((res, idx) => {
                        const offsetStr = `UTC${res.utcOffsetHours >= 0 ? `+${res.utcOffsetHours}` : res.utcOffsetHours}`;
                        const isCurrent =
                          res.city.toLowerCase() === settings.city.toLowerCase() &&
                          Math.abs(res.lat - settings.lat) < 0.05;
                        return (
                          <button
                            key={`${res.city}-${res.country}-${res.lat}-${idx}`}
                            type="button"
                            onClick={() => handleApplyCity(res)}
                            className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isCurrent ? 'bg-saffron/15 text-ink' : 'hover:bg-sand/70 text-ink'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate">{res.city}</p>
                              <p className="text-[11px] text-graphite truncate">
                                {[res.admin1 && res.admin1 !== res.city ? res.admin1 : '', res.country]
                                  .filter(Boolean)
                                  .join(', ')}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono-tabular text-graphite shrink-0">
                              {offsetStr}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t border-rule">
                  <p className="text-[11px] font-medium text-graphite">
                    Быстрый выбор города ({COUNTRY_SUGGESTIONS.length} стран, работает офлайн):
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                    {CITY_PRESETS.filter((p) => {
                      const c = countryInput.trim().toLowerCase().replace(/ё/g, 'е');
                      return !c || p.country.toLowerCase().replace(/ё/g, 'е').includes(c) || c === settings.country.toLowerCase().replace(/ё/g, 'е');
                    }).map((preset) => {
                      const active = preset.city === settings.city && preset.country === settings.country;
                      return (
                        <button
                          key={`${preset.country}-${preset.city}`}
                          type="button"
                          onClick={() => handleApplyCity(preset)}
                          className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-saffron-solid text-on-accent border-transparent'
                              : 'bg-sheet text-ink border-rule hover:bg-sand'
                          }`}
                        >
                          {preset.city}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </form>

              {/* Notification Settings for Ekadashi & Fasts */}
              <div className="rounded-2xl border border-rule bg-paper p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Bell className="w-4 h-4 text-saffron shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-display text-xl font-semibold text-ink leading-tight">
                        Уведомления об экадаши и постах
                      </h3>
                      <p className="text-xs text-graphite mt-0.5">
                        Используется мелодия: <strong className="text-ink">{currentAlertSound}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAlerts();
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-sand text-ink hover:bg-rule rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Мелодия
                  </button>
                </div>

                {/* Same day toggle + time */}
                <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-rule">
                  <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.sameDayAlert}
                      onChange={(e) => updateSettings({ sameDayAlert: e.target.checked })}
                      className="w-4 h-4 accent-saffron cursor-pointer"
                    />
                    <span>В день экадаши / поста</span>
                  </label>
                  <input
                    type="time"
                    value={settings.sameDayTime}
                    disabled={!settings.sameDayAlert}
                    onChange={(e) => updateSettings({ sameDayTime: e.target.value })}
                    className="px-2.5 py-1.5 text-xs font-mono-tabular bg-sheet border border-rule rounded-lg text-ink disabled:opacity-40"
                  />
                </div>

                {/* Day before toggle + time */}
                <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-rule">
                  <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.dayBeforeAlert}
                      onChange={(e) => updateSettings({ dayBeforeAlert: e.target.checked })}
                      className="w-4 h-4 accent-saffron cursor-pointer"
                    />
                    <span>За 1 день до экадаши / поста</span>
                  </label>
                  <input
                    type="time"
                    value={settings.dayBeforeTime}
                    disabled={!settings.dayBeforeAlert}
                    onChange={(e) => updateSettings({ dayBeforeTime: e.target.value })}
                    className="px-2.5 py-1.5 text-xs font-mono-tabular bg-sheet border border-rule rounded-lg text-ink disabled:opacity-40"
                  />
                </div>

                {/* Festivals toggle */}
                <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={settings.festivalAlerts}
                    onChange={(e) => updateSettings({ festivalAlerts: e.target.checked })}
                    className="w-4 h-4 accent-saffron cursor-pointer"
                  />
                  <span>Уведомлять о великих праздниках и днях явлений</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-rule flex items-center justify-end bg-paper/60 shrink-0 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover cursor-pointer min-h-[42px]"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
