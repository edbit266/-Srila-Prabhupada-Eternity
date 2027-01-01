import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Heart,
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
  Youtube,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { blobGet } from '../../lib/eternityStore';
import { favKey, isFavorited } from '../../lib/favorites';
import {
  extractYouTubeId,
  getMantraSongInfo,
  LAKSHMI_NARAYANA_OVERVIEW,
  MANTRA_CATEGORIES,
} from '../../data/lakshmiNarayana';
import type {
  EternityAudioItem,
  GalleryImageItem,
  LakshmiTextItem,
  MantraCategory,
} from '../../types/eternity';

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
    addUserAudioUrl,
    addImageFile,
    bookmarks,
    toggleBookmark,
  } = useEternity();

  const [heroFailed, setHeroFailed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'all' | MantraCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>('m-hare-krishna');
  const [activeYouTubeId, setActiveYouTubeId] = useState<string | null>(null);
  const [counters, setCounters] = useState<Record<string, number>>({});

  // Hidden file input to quickly attach an MP3 directly to a specific mantra
  const attachFileRef = useRef<HTMLInputElement | null>(null);
  const [attachTarget, setAttachTarget] = useState<LakshmiTextItem | null>(null);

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
  const [tYoutubeUrl, setTYoutubeUrl] = useState('');
  const [tMp3Url, setTMp3Url] = useState('');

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

  // Map mantra id -> attached MP3 audio items
  const mantraAudioMap = useMemo(() => {
    const map: Record<string, EternityAudioItem[]> = {};
    for (const a of lnAudio) {
      if (a.series.startsWith('mantra:')) {
        const mId = a.series.slice('mantra:'.length);
        if (!map[mId]) map[mId] = [];
        map[mId].push(a);
      }
    }
    return map;
  }, [lnAudio]);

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
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        onNotify('Звук Ом / Тампуры не поддерживается в этом браузере.');
        return;
      }
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(460, ctx.currentTime);
      filter.Q.setValueAtTime(0.9, ctx.currentTime);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, ctx.currentTime);
      lfoGain.gain.setValueAtTime(75, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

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
      item.commentary ? `\nОписание:\n${item.commentary}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join('\n'));
      onNotify('Мантра и описание скопированы.');
    } catch {
      onNotify('Не удалось скопировать текст.');
    }
  };

  const triggerAttachMp3 = (item: LakshmiTextItem) => {
    setAttachTarget(item);
    window.setTimeout(() => attachFileRef.current?.click(), 0);
  };

  const handleAttachFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !attachTarget) return;
    const saved = await addUserAudioFile(file, {
      title: `${attachTarget.title} (${file.name.replace(/\.[^.]+$/, '')})`,
      artistOrSpeaker: 'Прикреплённое MP3',
      series: `mantra:${attachTarget.id}`,
      section: 'lakshmi',
      description: `Аудиозапись, прикреплённая к мантре «${attachTarget.title}».`,
    });
    if (!saved) {
      onNotify('Аудиофайл пропущен (дубликат).');
    } else {
      onNotify(`MP3 прикреплено к мантре «${attachTarget.title}» и сохранено офлайн.`);
    }
    setAttachTarget(null);
  };

  const handlePlayMantraDirectMp3 = (item: LakshmiTextItem) => {
    if (!item.audioMp3Url) return;
    const tempItem: EternityAudioItem = {
      id: `mp3-${item.id}`,
      section: 'lakshmi',
      sectionLabel: 'Мантры',
      title: item.title,
      artistOrSpeaker: 'MP3 запись мантры',
      series: `mantra:${item.id}`,
      durationLabel: 'MP3',
      description: item.subtitle,
      audioUrl: item.audioMp3Url,
      hasLocalBlob: false,
    };
    if (currentAudio?.id === tempItem.id) {
      togglePlayPause();
    } else {
      void playAudioItem(tempItem);
    }
  };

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
    const cleanYt = tYoutubeUrl.trim() || undefined;
    const ytId = extractYouTubeId(cleanYt);
    const cleanMp3 = tMp3Url.trim() || undefined;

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
      youtubeId: ytId,
      youtubeUrl: cleanYt,
      youtubeTitle: cleanYt ? `${tTitle.trim()} (YouTube)` : undefined,
      audioMp3Url: cleanMp3,
    });

    if (cleanMp3) {
      await addUserAudioUrl({
        title: tTitle.trim(),
        artistOrSpeaker: 'MP3 запись мантры',
        series: 'Священные мантры',
        section: 'lakshmi',
        description: `Прямая MP3-ссылка для мантры «${tTitle.trim()}».`,
        audioUrl: cleanMp3,
      });
    }

    setTTitle('');
    setTSubtitle('');
    setTRepeat('108 раз');
    setTSanskrit('');
    setTTranslit('');
    setTTranslation('');
    setTCommentary('');
    setTYoutubeUrl('');
    setTMp3Url('');
    setTextModalOpen(false);
    onNotify('Мантра добавлена вместе со звучанием.');
  };

  const handleAddAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aFile) {
      onNotify('Выберите MP3 или аудиофайл.');
      return;
    }
    const saved = await addUserAudioFile(aFile, {
      title: aTitle || aFile.name.replace(/\.[^.]+$/, ''),
      artistOrSpeaker: aArtist || 'Традиционное исполнение',
      series: 'Священные мантры',
      section: 'lakshmi',
      description: 'Загружено вручную в раздел «Мантры».',
    });
    if (!saved) {
      onNotify('Аудиофайл пропущен (дубликат).');
      return;
    }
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
    const saved = await addImageFile(iFile, iTitle || iFile.name.replace(/\.[^.]+$/, ''), iCaption, 'lakshmi');
    if (!saved) {
      onNotify('Изображение пропущено (дубликат).');
      return;
    }
    setITitle('');
    setICaption('');
    setIFile(null);
    setImgModalOpen(false);
    onNotify('Изображение добавлено в раздел «Мантры».');
  };

  return (
    <div className="space-y-6">
      {/* Hidden quick MP3 attach input */}
      <input
        ref={attachFileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        onChange={(e) => void handleAttachFileSelected(e)}
        className="hidden"
      />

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
              Санскрит · Описание · Песни YouTube и MP3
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
              const songInfo = getMantraSongInfo(txt);
              const isYtPlayerOpen = activeYouTubeId === txt.id && Boolean(songInfo.youtubeId);
              const attachedMp3s = mantraAudioMap[txt.id] || [];
              const directMp3Active = currentAudio?.id === `mp3-${txt.id}`;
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
                    onClick={() => {
                      if (isOpen && activeYouTubeId === txt.id) setActiveYouTubeId(null);
                      setExpandedId(isOpen ? null : txt.id);
                    }}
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
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-xs text-graphite truncate italic flex-1">
                          {firstLinePreview}
                        </p>
                        {(songInfo.youtubeId || attachedMp3s.length > 0 || txt.audioMp3Url) && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-saffron shrink-0">
                            <Play className="w-3 h-3" />
                            <span className="hidden sm:inline">
                              {attachedMp3s.length > 0 || txt.audioMp3Url ? 'MP3' : 'Песня'}
                            </span>
                          </span>
                        )}
                      </div>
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
                    <div className="px-4 pb-5 pt-3.5 sm:px-5 space-y-4 bg-sheet border-t border-rule/70">
                      {/* Sanskrit Block */}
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

                      {/* Transliteration */}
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

                      {/* Translation & Full Description */}
                      <div className="space-y-2 rounded-xl bg-paper/75 border border-rule/80 px-4 py-3">
                        <div className="space-y-0.5">
                          <p className="text-[10px] uppercase tracking-[0.16em] text-maroon font-medium">
                            Перевод на русский
                          </p>
                          <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
                            {txt.translation}
                          </p>
                        </div>
                        <div className="space-y-0.5 pt-2 border-t border-rule/70">
                          <p className="text-[10px] uppercase tracking-[0.16em] text-graphite/85 font-medium">
                            Описание и смысл
                          </p>
                          <p className="text-xs sm:text-sm text-graphite leading-relaxed">
                            {txt.subtitle}
                            {txt.commentary ? ` ${txt.commentary}` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Song / Audio Sound Block right underneath the description */}
                      <div className="rounded-xl border border-rule bg-sand/35 p-3.5 sm:p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] uppercase tracking-[0.14em] text-ink font-semibold inline-flex items-center gap-1.5">
                            <Music className="w-3.5 h-3.5 text-saffron" />
                            Звучание мантры (как песня / MP3)
                          </p>
                          <span className="text-[11px] text-graphite truncate max-w-full">
                            {songInfo.youtubeTitle}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* Inline YouTube Player Toggle (only for verified IDs) */}
                          {songInfo.youtubeId && (
                            <button
                              type="button"
                              onClick={() => setActiveYouTubeId(isYtPlayerOpen ? null : txt.id)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                                isYtPlayerOpen
                                  ? 'bg-maroon-solid text-on-accent'
                                  : 'bg-saffron-solid text-on-accent hover:bg-saffron-hover'
                              }`}
                            >
                              {isYtPlayerOpen ? (
                                <Square className="w-3 h-3" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                              {isYtPlayerOpen ? 'Скрыть плеер песни' : 'Слушать песню здесь (YouTube)'}
                            </button>
                          )}

                          {/* Direct YouTube Link (video or exact song search) */}
                          <a
                            href={songInfo.youtubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                              songInfo.youtubeId
                                ? 'bg-sheet border border-rule text-ink hover:bg-sand'
                                : 'bg-saffron-solid text-on-accent hover:bg-saffron-hover'
                            }`}
                          >
                            <Youtube className="w-3.5 h-3.5" />
                            {songInfo.youtubeId ? 'Открыть на YouTube' : 'Слушать песню на YouTube'}
                          </a>

                          {/* Direct MP3 URL Play Button (if added manually) */}
                          {txt.audioMp3Url && (
                            <button
                              type="button"
                              onClick={() => handlePlayMantraDirectMp3(txt)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-teal-solid text-on-accent rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
                            >
                              {directMp3Active && isPlaying ? (
                                <Pause className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                              {directMp3Active && isPlaying ? 'Пауза MP3' : 'Слушать MP3'}
                            </button>
                          )}

                          {/* Verified Archive.org / Prabhupada Vani MP3 Archive */}
                          {txt.sourcePageUrl && (
                            <a
                              href={txt.sourcePageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sheet border border-rule text-ink rounded-lg hover:bg-sand transition-colors whitespace-nowrap"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-saffron" />
                              {txt.sourcePageLabel || 'Архив MP3'}
                            </a>
                          )}

                          {/* Attach local MP3 directly to this mantra */}
                          <button
                            type="button"
                            onClick={() => triggerAttachMp3(txt)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sheet border border-rule text-ink rounded-lg hover:bg-sand transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-saffron" />
                            Прикрепить MP3
                          </button>
                        </div>

                        {/* Attached offline MP3 tracks for this specific mantra */}
                        {attachedMp3s.length > 0 && (
                          <div className="divide-y divide-rule border border-rule rounded-lg bg-sheet overflow-hidden">
                            {attachedMp3s.map((mp3) => {
                              const active = currentAudio?.id === mp3.id;
                              return (
                                <div
                                  key={mp3.id}
                                  className="px-3 py-2 flex items-center justify-between gap-2"
                                >
                                  <span className="text-xs text-ink truncate">
                                    {mp3.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => (active ? togglePlayPause() : void playAudioItem(mp3))}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-saffron-solid text-on-accent rounded-md hover:bg-saffron-hover cursor-pointer shrink-0"
                                  >
                                    {active && isPlaying ? (
                                      <Pause className="w-3 h-3" />
                                    ) : (
                                      <Play className="w-3 h-3" />
                                    )}
                                    {active && isPlaying ? 'Пауза' : 'MP3'}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Lazy-loaded Embedded YouTube Song Player */}
                        {isYtPlayerOpen && songInfo.youtubeId && (
                          <div className="rounded-xl overflow-hidden border border-rule bg-black aspect-video w-full max-w-2xl">
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${songInfo.youtubeId}?rel=0`}
                              title={songInfo.youtubeTitle}
                              loading="lazy"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              className="w-full h-full border-0"
                            />
                          </div>
                        )}
                      </div>

                      {/* Utility Row: Speech, Repeat Counter, Copy, Delete */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSpeak(txt)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            isSpeaking
                              ? 'bg-maroon-solid text-on-accent'
                              : 'bg-sand text-ink hover:bg-rule'
                          }`}
                        >
                          {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5 text-saffron" />}
                          {isSpeaking ? 'Стоп чтение' : 'Озвучить текст'}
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

                        <button
                          type="button"
                          aria-label={isFavorited(bookmarks, 'mantra', txt.id) ? 'Убрать из избранного' : 'В избранное'}
                          onClick={() => {
                            const liked = isFavorited(bookmarks, 'mantra', txt.id);
                            void toggleBookmark(favKey('mantra', txt.id));
                            onNotify(liked ? 'Мантра убрана из избранного.' : 'Мантра добавлена в избранное.');
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            isFavorited(bookmarks, 'mantra', txt.id)
                              ? 'bg-maroon-solid text-on-accent'
                              : 'bg-paper border border-rule text-ink hover:bg-sand'
                          }`}
                        >
                          <Heart
                            className="w-3.5 h-3.5"
                            fill={isFavorited(bookmarks, 'mantra', txt.id) ? 'currentColor' : 'none'}
                          />
                          {isFavorited(bookmarks, 'mantra', txt.id) ? 'В избранном' : 'В избранное'}
                        </button>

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
                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                  <button
                    type="button"
                    aria-label={isFavorited(bookmarks, 'audio', item.id) ? 'Убрать из избранного' : 'В избранное'}
                    onClick={() => {
                      const liked = isFavorited(bookmarks, 'audio', item.id);
                      void toggleBookmark(favKey('audio', item.id));
                      onNotify(liked ? 'Убрано из избранного.' : 'Аудио добавлено в «Избранное и Моя музыка».');
                    }}
                    className={`p-2 rounded-lg cursor-pointer ${
                      isFavorited(bookmarks, 'audio', item.id)
                        ? 'text-maroon bg-sand'
                        : 'text-graphite hover:text-maroon hover:bg-sand'
                    }`}
                  >
                    <Heart
                      className="w-4 h-4"
                      fill={isFavorited(bookmarks, 'audio', item.id) ? 'currentColor' : 'none'}
                    />
                  </button>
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
                <input type="text" value={tSubtitle} onChange={(e) => setTSubtitle(e.target.value)} placeholder="Источник / краткое описание" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
                <input type="text" value={tRepeat} onChange={(e) => setTRepeat(e.target.value)} placeholder="Повторения (напр. 108 раз)" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              </div>
              <textarea rows={2} value={tSanskrit} onChange={(e) => setTSanskrit(e.target.value)} placeholder="Санскрит (деванагари, необязательно)" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <textarea rows={2} value={tTranslit} onChange={(e) => setTTranslit(e.target.value)} placeholder="Произношение русскими буквами (необязательно)" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <textarea rows={3} required value={tTranslation} onChange={(e) => setTTranslation(e.target.value)} placeholder="Перевод или основной текст" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <textarea rows={2} value={tCommentary} onChange={(e) => setTCommentary(e.target.value)} placeholder="Описание и смысл (необязательно)" className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <input type="url" value={tYoutubeUrl} onChange={(e) => setTYoutubeUrl(e.target.value)} placeholder="Ссылка на YouTube песню (необязательно)" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
              <input type="url" value={tMp3Url} onChange={(e) => setTMp3Url(e.target.value)} placeholder="Прямая ссылка на MP3 (необязательно)" className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink placeholder:text-graphite/70" />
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
