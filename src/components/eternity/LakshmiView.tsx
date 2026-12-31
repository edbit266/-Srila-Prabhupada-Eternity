import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { blobGet } from '../../lib/eternityStore';
import { LAKSHMI_NARAYANA_OVERVIEW, MANTRA_CATEGORIES } from '../../data/lakshmiNarayana';
import type { GalleryImageItem, LakshmiTextItem, MantraCategory } from '../../types/eternity';

interface LakshmiViewProps {
  highlightId?: string | null;
  onNotify: (msg: string) => void;
}

function MiniGalleryThumb({ item }: { item: GalleryImageItem }) {
  const [url, setUrl] = useState<string | null>(item.srcUrl || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (item.hasLocalBlob) {
      void blobGet(`img:${item.id}`).then((blob) => {
        if (!active || !blob) return;
        objUrl = URL.createObjectURL(blob);
        setUrl(objUrl);
      });
    } else {
      setUrl(item.srcUrl || null);
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [item]);

  if (!url || failed) {
    return (
      <div className="aspect-[4/3] bg-sand flex items-center justify-center text-graphite">
        <ImageIcon className="w-6 h-6 text-saffron" />
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={item.title}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full aspect-[4/3] object-cover"
    />
  );
}

function getMantraCategory(item: LakshmiTextItem): MantraCategory {
  if (item.isUserAdded && !item.category) return 'user';
  return item.category || 'lakshmi';
}

function getMantraCategoryLabel(item: LakshmiTextItem): string {
  if (item.categoryLabel) return item.categoryLabel;
  const cat = getMantraCategory(item);
  return MANTRA_CATEGORIES.find((c) => c.id === cat)?.label || 'Лакшми-Нараяна';
}

export function LakshmiView({ highlightId, onNotify }: LakshmiViewProps) {
  const {
    lakshmiTexts,
    audioItems,
    images,
    currentAudio,
    isPlaying,
    playAudioItem,
    togglePlayPause,
    addLakshmiText,
    deleteLakshmiText,
    addUserAudioFile,
    addImageFile,
  } = useEternity();

  const [heroFailed, setHeroFailed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'all' | MantraCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>('m-hare-krishna');
  const [counters, setCounters] = useState<Record<string, number>>({});

  // Offline Om / Tanpura drone state
  const [droneOn, setDroneOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);

  // Web Speech API state
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Modals
  const [textModalOpen, setTextModalOpen] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [imgModalOpen, setImgModalOpen] = useState(false);

  // Mantra form
  const [tCategory, setTCategory] = useState<MantraCategory>('krishna');
  const [tTitle, setTTitle] = useState('');
  const [tSubtitle, setTSubtitle] = useState('');
  const [tRepeat, setTRepeat] = useState('108 раз');
  const [tSanskrit, setTSanskrit] = useState('');
  const [tTranslit, setTTranslit] = useState('');
  const [tTranslation, setTTranslation] = useState('');
  const [tCommentary, setTCommentary] = useState('');

  // Audio form
  const [aTitle, setATitle] = useState('');
  const [aArtist, setAArtist] = useState('');
  const [aFile, setAFile] = useState<File | null>(null);

  // Image form
  const [iTitle, setITitle] = useState('');
  const [iCaption, setICaption] = useState('');
  const [iFile, setIFile] = useState<File | null>(null);

  const lnAudio = audioItems.filter((a) => a.section === 'lakshmi');
  const lnImages = images.filter((im) => im.category === 'lakshmi');

  // Stop Web Speech and Web Audio drone on unmount
  const stopDrone = () => {
    const ctx = audioCtxRef.current;
    const gain = masterGainRef.current;
    if (ctx && gain) {
      try {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
        window.setTimeout(() => {
          void ctx.close().catch(() => {});
        }, 420);
      } catch {
        void ctx.close().catch(() => {});
      }
    }
    audioCtxRef.current = null;
    masterGainRef.current = null;
    setDroneOn(false);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        masterGainRef.current = null;
      }
    };
  }, []);

  const toggleDrone = () => {
    if (droneOn) {
      stopDrone();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        onNotify('Звук Ом / Тампуры не поддерживается в этом браузере.');
        return;
      }
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      // Gentle low-pass filter for a warm meditative tanpura/Om tone
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(460, ctx.currentTime);
      filter.Q.setValueAtTime(0.9, ctx.currentTime);

      // Slow subtle breathing LFO on filter cutoff
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, ctx.currentTime);
      lfoGain.gain.setValueAtTime(75, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      // Sa (136.1 Hz — traditional Om pitch), Pa (204.15 Hz), Sa octave (272.2 Hz)
      const voices: { freq: number; type: OscillatorType; level: number; detune?: number }[] = [
        { freq: 136.1, type: 'sine', level: 0.24 },
        { freq: 136.1, type: 'triangle', level: 0.06, detune: 2.5 },
        { freq: 204.15, type: 'sine', level: 0.1 },
        { freq: 272.2, type: 'sine', level: 0.08, detune: -2 },
        { freq: 68.05, type: 'sine', level: 0.14 },
      ];

      for (const v of voices) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = v.type;
        osc.frequency.setValueAtTime(v.freq, ctx.currentTime);
        if (v.detune) osc.detune.setValueAtTime(v.detune, ctx.currentTime);
        g.gain.setValueAtTime(v.level, ctx.currentTime);
        osc.connect(g);
        g.connect(filter);
        osc.start();
      }

      filter.connect(master);
      master.connect(ctx.destination);
      master.gain.setTargetAtTime(0.22, ctx.currentTime, 0.35);

      audioCtxRef.current = ctx;
      masterGainRef.current = master;
      setDroneOn(true);
      onNotify('Включён мягкий фон Ом / Тампуры (работает офлайн).');
    } catch {
      onNotify('Не удалось запустить звук Ом / Тампуры.');
    }
  };

  const handleSpeak = (item: LakshmiTextItem) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onNotify('Голосовое чтение не поддерживается в этом браузере.');
      return;
    }
    const synth = window.speechSynthesis;
    if (speakingId === item.id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const spokenText = [item.title, item.transliteration || '', item.translation]
      .filter(Boolean)
      .join('. ');
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.lang = 'ru-RU';
    utter.rate = 0.86;
    utter.pitch = 0.96;
    const voices = synth.getVoices();
    const ruVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
    if (ruVoice) utter.voice = ruVoice;
    utter.onend = () => setSpeakingId((cur) => (cur === item.id ? null : cur));
    utter.onerror = () => setSpeakingId((cur) => (cur === item.id ? null : cur));
    setSpeakingId(item.id);
    synth.speak(utter);
  };

  const handleCopy = async (item: LakshmiTextItem) => {
    const parts = [
      item.title,
      item.sanskrit ? `\n${item.sanskrit}` : '',
      item.transliteration ? `\n${item.transliteration}` : '',
      `\nПеревод:\n${item.translation}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join('\n'));
      onNotify('Мантра скопирована.');
    } catch {
      onNotify('Не удалось скопировать текст.');
    }
  };

  // Auto-expand and scroll to highlighted mantra when navigated from bottom search
  useEffect(() => {
    if (!highlightId) return;
    const exists = lakshmiTexts.some((t) => t.id === highlightId);
    if (!exists) return;
    setSelectedCategory('all');
    setSearchQuery('');
    setExpandedId(highlightId);
    window.setTimeout(() => {
      const el = document.getElementById(`mantra-${highlightId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  }, [highlightId, lakshmiTexts]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: lakshmiTexts.length, user: 0 };
    for (const item of lakshmiTexts) {
      const cat = getMantraCategory(item);
      counts[cat] = (counts[cat] || 0) + 1;
      if (item.isUserAdded && cat !== 'user') {
        counts.user = (counts.user || 0) + 1;
      }
    }
    return counts;
  }, [lakshmiTexts]);

  const filteredMantras = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lakshmiTexts.filter((item) => {
      if (selectedCategory !== 'all') {
        if (selectedCategory === 'user') {
          if (!item.isUserAdded && item.category !== 'user') return false;
        } else if (getMantraCategory(item) !== selectedCategory) {
          return false;
        }
      }
      if (!q) return true;
      const haystack = [
        item.title,
        item.subtitle,
        getMantraCategoryLabel(item),
        item.sanskrit || '',
        item.transliteration || '',
        item.translation,
        item.commentary,
        item.repeatCount || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [lakshmiTexts, selectedCategory, searchQuery]);

  const handleAddText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim() || !tTranslation.trim()) {
      onNotify('Укажите название и перевод или основной текст.');
      return;
    }
    const catLabel = MANTRA_CATEGORIES.find((c) => c.id === tCategory)?.label || 'Мои мантры';
    await addLakshmiText({
      category: tCategory,
      categoryLabel: catLabel,
      title: tTitle.trim(),
      subtitle: tSubtitle.trim() || 'Добавлено вручную',
      repeatCount: tRepeat.trim() || undefined,
      sanskrit: tSanskrit.trim() || undefined,
      transliteration: tTranslit.trim() || undefined,
      translation: tTranslation.trim(),
      commentary: tCommentary.trim() || '',
    });
    setTTitle('');
    setTSubtitle('');
    setTRepeat('108 раз');
    setTSanskrit('');
    setTTranslit('');
    setTTranslation('');
    setTCommentary('');
    setTextModalOpen(false);
    onNotify('Мантра добавлена в раздел.');
  };

  const handleAddAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aFile) {
      onNotify('Выберите MP3 или аудиофайл.');
      return;
    }
    await addUserAudioFile(aFile, {
      title: aTitle || aFile.name.replace(/\.[^.]+$/, ''),
      artistOrSpeaker: aArtist || 'Традиционное исполнение',
      series: 'Священные мантры',
      section: 'lakshmi',
      description: 'Загружено вручную в раздел «Мантры».',
    });
    setATitle('');
    setAArtist('');
    setAFile(null);
    setAudioModalOpen(false);
    onNotify('Аудио добавлено в раздел «Мантры».');
  };

  const handleAddImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!iFile) {
      onNotify('Выберите изображение.');
      return;
    }
    await addImageFile(iFile, iTitle || iFile.name.replace(/\.[^.]+$/, ''), iCaption, 'lakshmi');
    setITitle('');
    setICaption('');
    setIFile(null);
    setImgModalOpen(false);
    onNotify('Изображение добавлено в раздел «Мантры».');
  };

  return (
    <div className="space-y-6">
      {/* Compact Editorial Banner */}
      <section className="rounded-2xl border border-rule bg-sheet overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-4 bg-sand min-h-[160px] md:min-h-0">
          {!heroFailed ? (
            <img
              src="/src/assets/images/lakshmi_narayana_lotus_1798739827555.jpg"
              alt="Священный лотос — собрание мантр"
              referrerPolicy="no-referrer"
              onError={() => setHeroFailed(true)}
              className="w-full h-full max-h-[210px] md:max-h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-saffron font-display text-2xl p-6">
              ॐ Священные мантры
            </div>
          )}
        </div>

        <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-maroon font-medium">
              Санскрит (деванагари) · Транслитерация · Перевод · Аудио
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-ink">
              {LAKSHMI_NARAYANA_OVERVIEW.title}
            </h1>
            <p className="text-xs sm:text-sm text-graphite leading-relaxed max-w-2xl">
              {LAKSHMI_NARAYANA_OVERVIEW.paragraphs[0]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleDrone}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                droneOn
                  ? 'bg-teal-solid text-on-accent'
                  : 'bg-saffron-solid text-on-accent hover:bg-saffron-hover'
              }`}
            >
              {droneOn ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {droneOn ? 'Выключить Ом / Тампуру' : 'Фон Ом / Тампура'}
            </button>

            <button
              type="button"
              onClick={() => setTextModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-saffron" />
              Добавить мантру
            </button>
            <button
              type="button"
              onClick={() => setAudioModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap cursor-pointer"
            >
              <Music className="w-3.5 h-3.5 text-saffron" />
              Загрузить MP3
            </button>
            <button
              type="button"
              onClick={() => setImgModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-saffron" />
              Добавить фото
            </button>
          </div>
        </div>
      </section>

      {/* Dedicated Search + Category Filter Tabs */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-graphite absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск мантры: Харе Кришна, Шива, Нрисимха, Хануман, Гаятри, санскрит…"
              className="w-full h-10 pl-10 pr-9 text-sm bg-sheet border border-rule rounded-xl text-ink placeholder:text-graphite/75 focus:border-saffron"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Очистить поиск мантр"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-graphite hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <span className="text-xs font-mono-tabular text-graphite shrink-0 px-1">
            Найдено: <strong className="text-ink">{filteredMantras.length}</strong> из {lakshmiTexts.length}
          </span>
        </div>

        {/* Scrollable Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          {MANTRA_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] || 0;
            if (cat.id === 'user' && count === 0 && !active) return null;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-saffron-solid text-on-accent'
                    : 'bg-sheet border border-rule text-graphite hover:text-ink hover:bg-sand'
                }`}
              >
                {cat.label}
                <span className={`ml-1.5 font-mono-tabular text-[11px] ${active ? 'opacity-90' : 'text-graphite/80'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Accordion Mantra Directory */}
      <section aria-label="Список мантр" className="space-y-2.5">
        {filteredMantras.length === 0 ? (
          <div className="rounded-xl border border-rule bg-sheet p-8 text-center space-y-2">
            <p className="font-display text-2xl text-ink">Мантры не найдены</p>
            <p className="text-xs text-graphite">
              Попробуйте изменить запрос, выбрать «Все мантры» или добавьте свою мантру вручную.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule cursor-pointer"
            >
              Сбросить фильтр
            </button>
          </div>
        ) : (
          <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
            {filteredMantras.map((txt) => {
              const isOpen = expandedId === txt.id;
              const isHighlighted = highlightId === txt.id;
              const isSpeaking = speakingId === txt.id;
              const count = counters[txt.id] || 0;
              const firstLinePreview =
                txt.transliteration?.split('\n')[0] ||
                txt.sanskrit?.split('\n')[0] ||
                txt.translation.slice(0, 90);

              return (
                <article
                  key={txt.id}
                  id={`mantra-${txt.id}`}
                  className={isHighlighted ? 'ring-2 ring-inset ring-saffron/55' : ''}
                >
                  {/* Collapsible Compact Row Header */}
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId(isOpen ? null : txt.id)}
                    className={`w-full text-left px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isOpen ? 'bg-sand/55' : 'hover:bg-paper/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-display text-lg sm:text-xl font-semibold text-ink leading-snug">
                          {txt.title}
                        </span>
                        <span className="text-[11px] font-medium text-maroon">
                          {getMantraCategoryLabel(txt)}
                        </span>
                        {txt.repeatCount && (
                          <span className="text-[11px] font-mono-tabular text-graphite">
                            · {txt.repeatCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-graphite truncate italic">
                        {firstLinePreview}
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-graphite shrink-0">
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-saffron" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {/* Expanded Mantra Content */}
                  {isOpen && (
                    <div className="px-4 pb-5 pt-3 sm:px-5 space-y-3.5 bg-sheet border-t border-rule/70">
                      <p className="text-xs text-graphite">{txt.subtitle}</p>

                      {txt.sanskrit && (
                        <div className="bg-paper border border-rule rounded-xl px-4 py-3.5 space-y-1">
                          <p className="text-[10px] uppercase tracking-[0.16em] text-graphite/80">
                            Санскрит (деванагари)
                          </p>
                          <p className="font-display text-xl sm:text-2xl text-saffron whitespace-pre-line leading-relaxed">
                            {txt.sanskrit}
                          </p>
                        </div>
                      )}

                      {txt.transliteration && (
                        <div className="space-y-0.5">
                          <p className="text-[10px] uppercase tracking-[0.16em] text-graphite/80">
                            Произношение (русскими буквами)
                          </p>
                          <p className="text-sm sm:text-[15px] italic text-ink whitespace-pre-line leading-relaxed">
                            {txt.transliteration}
                          </p>
                        </div>
                      )}

                      <div className="space-y-0.5">
                        <p className="text-[10px] uppercase tracking-[0.16em] text-graphite/80">
                          Перевод на русский
                        </p>
                        <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
                          {txt.translation}
                        </p>
                      </div>

                      {txt.commentary && (
                        <p className="text-xs text-graphite leading-relaxed pt-2 border-t border-rule/70">
                          {txt.commentary}
                        </p>
                      )}

                      {/* Compact Action & Sound Bar */}
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleSpeak(txt)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            isSpeaking
                              ? 'bg-maroon-solid text-on-accent'
                              : 'bg-saffron-solid text-on-accent hover:bg-saffron-hover'
                          }`}
                        >
                          {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                          {isSpeaking ? 'Стоп' : 'Озвучить'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setCounters((prev) => ({ ...prev, [txt.id]: (prev[txt.id] || 0) + 1 }))
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap cursor-pointer font-mono-tabular"
                        >
                          <span>Повторы: {count}</span>
                          <span className="text-saffron font-semibold">+1</span>
                        </button>

                        {count > 0 && (
                          <button
                            type="button"
                            aria-label="Сбросить счётчик повторов"
                            onClick={() => setCounters((prev) => ({ ...prev, [txt.id]: 0 }))}
                            className="p-1.5 text-graphite hover:text-ink hover:bg-sand rounded-lg cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleCopy(txt)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-paper border border-rule text-ink rounded-lg hover:bg-sand transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5 text-saffron" />
                          Копировать
                        </button>

                        {txt.sourcePageUrl && (
                          <a
                            href={txt.sourcePageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-paper border border-rule text-ink rounded-lg hover:bg-sand transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-saffron" />
                            {txt.sourcePageLabel || 'Открыть аудио MP3'}
                          </a>
                        )}

                        {txt.isUserAdded && (
                          <button
                            type="button"
                            onClick={() => {
                              void deleteLakshmiText(txt.id);
                              onNotify('Мантра удалена.');
                            }}
                            aria-label={`Удалить ${txt.title}`}
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-maroon hover:bg-sand rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Удалить
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Audio Recordings Section */}
      <section className="space-y-3 pt-2">
        <div className="flex items-baseline justify-between gap-4 border-b border-rule pb-2">
          <h2 className="font-display text-2xl font-semibold text-ink">Аудиозаписи мантр и стотр</h2>
          <span className="text-xs font-mono-tabular text-graphite">{lnAudio.length} записей</span>
        </div>

        <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
          {lnAudio.map((item) => {
            const playable = Boolean(item.hasLocalBlob || item.audioUrl);
            const active = currentAudio?.id === item.id;
            return (
              <div key={item.id} className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] text-graphite">
                    {item.artistOrSpeaker} · <span className="font-mono-tabular">{item.durationLabel}</span>
                  </p>
                  <h3 className="font-display text-xl font-semibold text-ink leading-snug">{item.title}</h3>
                  <p className="text-xs text-graphite prose-measure">{item.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {playable && (
                    <button
                      type="button"
                      onClick={() => (active ? togglePlayPause() : void playAudioItem(item))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {active && isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {active && isPlaying ? 'Пауза' : 'Слушать'}
                    </button>
                  )}
                  {item.sourcePageUrl && (
                    <a
                      href={item.sourcePageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-saffron" />
                      {item.sourcePageLabel || 'Открыть Archive.org'}
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Gallery Preview */}
      {lnImages.length > 0 && (
        <section className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between gap-4 border-b border-rule pb-2">
            <h2 className="font-display text-2xl font-semibold text-ink">Изображения раздела</h2>
            <span className="text-xs font-mono-tabular text-graphite">{lnImages.length} фото</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {lnImages.map((im) => (
              <figure key={im.id} className="rounded-xl border border-rule bg-sheet overflow-hidden">
                <MiniGalleryThumb item={im} />
                <figcaption className="p-3.5 space-y-0.5">
                  <div className="font-display text-lg font-semibold text-ink">{im.title}</div>
                  {im.caption && <p className="text-xs text-graphite leading-relaxed">{im.caption}</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Modal: Add Mantra */}
      {textModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-ink">Добавить мантру</h2>
              <button type="button" onClick={() => setTextModalOpen(false)} className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-graphite hover:bg-sand cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleAddText(e)} className="space-y-3">
              <select
                value={tCategory}
                onChange={(e) => setTCategory(e.target.value as MantraCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
              >
                {MANTRA_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input type="text" required value={tTitle} onChange={(e) => setTTitle(e.target.value)} placeholder="Название (например: Шри Суктам)" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" value={tSubtitle} onChange={(e) => setTSubtitle(e.target.value)} placeholder="Источник / описание" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
                <input type="text" value={tRepeat} onChange={(e) => setTRepeat(e.target.value)} placeholder="Повторения (напр. 108 раз)" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              </div>
              <textarea rows={2} value={tSanskrit} onChange={(e) => setTSanskrit(e.target.value)} placeholder="Санскрит (деванагари, необязательно)" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <textarea rows={2} value={tTranslit} onChange={(e) => setTTranslit(e.target.value)} placeholder="Произношение русскими буквами (необязательно)" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <textarea rows={3} required value={tTranslation} onChange={(e) => setTTranslation(e.target.value)} placeholder="Перевод или основной текст" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <textarea rows={2} value={tCommentary} onChange={(e) => setTCommentary(e.target.value)} placeholder="Комментарий или заметка (необязательно)" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTextModalOpen(false)} className="px-4 py-2 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer">Отмена</button>
                <button type="submit" className="px-5 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Audio */}
      {audioModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-ink">Загрузить аудио мантры</h2>
              <button type="button" onClick={() => setAudioModalOpen(false)} className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-graphite hover:bg-sand cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleAddAudio(e)} className="space-y-3">
              <input
                type="file"
                required
                accept="audio/*,.mp3,.wav,.m4a,.ogg"
                onChange={(e) => setAFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron"
              />
              <input type="text" value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="Название мантры или стотры" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <input type="text" value={aArtist} onChange={(e) => setAArtist(e.target.value)} placeholder="Исполнитель" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAudioModalOpen(false)} className="px-4 py-2 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer">Отмена</button>
                <button type="submit" className="px-5 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer">Загрузить</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Image */}
      {imgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-ink">Фото раздела «Мантры»</h2>
              <button type="button" onClick={() => setImgModalOpen(false)} className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-graphite hover:bg-sand cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleAddImage(e)} className="space-y-3">
              <input
                type="file"
                required
                accept="image/*"
                onChange={(e) => setIFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron"
              />
              <input type="text" value={iTitle} onChange={(e) => setITitle(e.target.value)} placeholder="Название изображения" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <textarea rows={2} value={iCaption} onChange={(e) => setICaption(e.target.value)} placeholder="Подпись (необязательно)" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setImgModalOpen(false)} className="px-4 py-2 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer">Отмена</button>
                <button type="submit" className="px-5 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
