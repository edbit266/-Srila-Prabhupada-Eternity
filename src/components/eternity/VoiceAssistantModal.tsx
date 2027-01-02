import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  FileText,
  Headphones,
  Image as ImageIcon,
  Landmark,
  Mic,
  MicOff,
  Pause,
  Play,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import type { EternityAudioItem, EternityTab, UnifiedSearchHit } from '../../types/eternity';

interface VoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
  onNavigateToHit: (tab: EternityTab, targetId: string) => void;
  onSelectTab: (tab: EternityTab) => void;
  onOpenCalendar: () => void;
  onOpenThemes: () => void;
  onOpenTelegramGroup: () => void;
  onOpenAlerts: () => void;
  onNotify: (msg: string) => void;
}

type SearchScope = 'all' | 'books' | 'audio' | 'lakshmi' | 'documents' | 'images' | 'history';

interface VoiceSearchHit extends UnifiedSearchHit {
  score: number;
  audioItem?: EternityAudioItem;
}

interface ParsedIntent {
  kind: 'command' | 'search';
  commandLabel?: string;
  scope: SearchScope;
  query: string;
  autoPlayFirstAudio?: boolean;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onresult: ((ev: {
    resultIndex: number;
    results: ArrayLike<{
      isFinal: boolean;
      0: { transcript: string };
    }>;
  }) => void) | null;
}

const EXAMPLE_PHRASES = [
  'Найди книгу Бхагавад-гита',
  'Найди мантру Лакшми',
  'Включи киртан',
  'Найди документ',
  'Найди историю ИСККОН',
  'Открой календарь',
];

const SCOPE_LABELS: Record<SearchScope, string> = {
  all: 'Всё',
  books: 'Книги',
  audio: 'Аудио',
  lakshmi: 'Мантры',
  documents: 'Файлы',
  images: 'Фото',
  history: 'История',
};

function normalizeRu(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»"'„“.,!?;:()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Light Russian stemmer to match simple declensions like "бхагавад-гиту" -> "бхагавад-гит". */
function stemWordRu(word: string): string {
  if (word.length <= 4) return word;
  return word.replace(/(ами|ями|ого|его|ому|ему|ими|ыми|ою|ею|ия|ию|ие|ей|ой|ая|яя|ую|юю|ом|ем|ах|ях|ов|ев|ы|и|а|я|у|ю|е|о)$/i, '');
}

function tokenizeQuery(q: string): string[] {
  return normalizeRu(q)
    .split(' ')
    .filter((w) => w.length >= 2);
}

function snippetAround(haystack: string, q: string): string {
  const clean = haystack.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const normHay = clean.toLowerCase().replace(/ё/g, 'е');
  const normQ = q.toLowerCase().replace(/ё/g, 'е').trim();
  const idx = normQ ? normHay.indexOf(normQ) : -1;
  if (idx < 0) {
    const firstToken = tokenizeQuery(q)[0];
    const tIdx = firstToken ? normHay.indexOf(stemWordRu(firstToken)) : -1;
    if (tIdx < 0) return clean.slice(0, 140);
    const start = Math.max(0, tIdx - 42);
    const end = Math.min(clean.length, tIdx + 98);
    return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
  }
  const start = Math.max(0, idx - 42);
  const end = Math.min(clean.length, idx + normQ.length + 98);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

function parseRussianPhrase(rawPhrase: string): ParsedIntent {
  const norm = normalizeRu(rawPhrase);
  if (!norm) return { kind: 'search', scope: 'all', query: '' };

  // Strip polite fillers and leading verbs
  let stripped = norm
    .replace(/^(пожалуйста|слушай|эй|приложение|помощник|скажи|подскажи)\s+/g, '')
    .trim();

  // Direct quick commands check (before stripping verbs)
  if (/^(пауза|стоп|останови|остановить|хватит|выключи музыку|тише)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'pause', scope: 'all', query: '' };
  }
  if (/^(продолжи|продолжить|играй|пуск|возобнови|дальше играй)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'resume', scope: 'all', query: '' };
  }
  if (/^(следующ\w*\s*(трек|песн\w*|мелоди\w*|аудио)?|вперед|далее)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'next', scope: 'all', query: '' };
  }
  if (/^(предыдущ\w*\s*(трек|песн\w*|мелоди\w*|аудио)?|прошл\w*\s*трек|назад)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'prev', scope: 'all', query: '' };
  }
  if (/(открой|покажи|перейди|где)?\s*(календар|экадаш|праздник|пост)/.test(stripped) && stripped.split(' ').length <= 4) {
    return { kind: 'command', commandLabel: 'calendar', scope: 'all', query: '' };
  }
  if (/(открой|покажи|смени|поменяй)?\s*(тем[ауы]|оформлен|цвет)/.test(stripped) && stripped.split(' ').length <= 3) {
    return { kind: 'command', commandLabel: 'themes', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(телеграм|telegram|групп[уа]|чат)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'telegram', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(оповещен\w*|уведомлен\w*|колокольчик\w*|мелодии уведомлен\w*)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'alerts', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(избранн\w*|моя музыка|мою музыку|любим\w*)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:favorites', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(фото|фотограф\w*|галере\w*|картинк\w*)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:images', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(главн\w*|домой|титульн\w*)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:home', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(книги|библиотеку|раздел книг)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:books', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(аудио|музыку|аудиоархив|раздел аудио)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:audio', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(мантры|раздел мантр)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:lakshmi', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(документы|файлы|раздел файлов)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:documents', scope: 'all', query: '' };
  }
  if (/^(открой\s+)?(историю|раздел истории)$/.test(stripped)) {
    return { kind: 'command', commandLabel: 'tab:history', scope: 'all', query: '' };
  }

  const autoPlayFirstAudio = /^(включи|сыграй|поставь|запусти|проиграй)\b/.test(stripped);

  // Strip search/action prefixes
  stripped = stripped
    .replace(
      /^(найди мне|найти мне|найди|найти|поищи|поискать|покажи мне|покажи|открой мне|открой|включи мне|включи|сыграй мне|сыграй|поставь мне|поставь|запусти|проиграй|прочитай|ищу|нужна|нужен|нужно|хочу послушать|хочу почитать|где|пожалуйста)\s+/gi,
      ''
    )
    .replace(/\b(пожалуйста|в приложении|у меня|тут|здесь|все|всё)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Detect optional category keyword
  let scope: SearchScope = autoPlayFirstAudio ? 'audio' : 'all';

  const categoryRules: Array<{ regex: RegExp; scope: SearchScope }> = [
    { regex: /^(книг[аиуе]|книжк[аиу]|том|глав[аиу]|писани[ея])\s+/i, scope: 'books' },
    { regex: /^(мелоди[юяи]|песн[юяи]|музык[уаи]|аудио|трек|композици[юяи]|запис[ьи])\s+/i, scope: 'audio' },
    { regex: /^(мантр[ауы]|молитв[ауы]|шлок[ауи])\s+/i, scope: 'lakshmi' },
    { regex: /^(документ|файл|пдф|pdf|doc|docx)\s+/i, scope: 'documents' },
    { regex: /^(фото|фотографи[юяи]|картинк[ауи]|изображени[ея])\s+/i, scope: 'images' },
    { regex: /^(истори[юяи]|стать[юяи]|биографи[юяи])\s+/i, scope: 'history' },
  ];

  for (const rule of categoryRules) {
    if (rule.regex.test(stripped)) {
      scope = rule.scope;
      stripped = stripped.replace(rule.regex, '').trim();
      break;
    }
  }

  // Handle single-word nouns like "киртан", "бхаджан", "лекцию" without stripping them so they still match
  if (scope === 'all' && /^(киртан|бхаджан|лекци)/i.test(stripped)) {
    scope = 'audio';
  }
  if (scope === 'all' && /^(бхагавад|бхагаватам|гит[ауе]|нектар)/i.test(stripped)) {
    scope = 'books';
  }

  // If stripping category left nothing (e.g. "найди документ" or "включи мелодию"), keep empty query to show all items in that category
  return {
    kind: 'search',
    scope,
    query: stripped,
    autoPlayFirstAudio,
  };
}

function scoreMatch(haystack: string, title: string, query: string): number {
  if (!query) return 1;
  const normHay = normalizeRu(haystack);
  const normTitle = normalizeRu(title);
  const normQ = normalizeRu(query);

  let score = 0;
  if (normTitle === normQ) score += 200;
  else if (normTitle.includes(normQ)) score += 120;
  else if (normHay.includes(normQ)) score += 70;

  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return score;

  let matchedCount = 0;
  for (const t of tokens) {
    const stem = stemWordRu(t);
    if (normTitle.includes(t) || (stem.length >= 3 && normTitle.includes(stem))) {
      score += 45;
      matchedCount += 1;
    } else if (normHay.includes(t) || (stem.length >= 3 && normHay.includes(stem))) {
      score += 20;
      matchedCount += 1;
    }
  }

  if (matchedCount === 0) return 0;
  if (matchedCount === tokens.length) score += 40;
  return score;
}

function getKindIcon(tab: EternityTab) {
  switch (tab) {
    case 'books':
      return BookOpen;
    case 'audio':
      return Headphones;
    case 'lakshmi':
      return Sparkles;
    case 'documents':
      return FileText;
    case 'images':
      return ImageIcon;
    case 'history':
      return Landmark;
    default:
      return Search;
  }
}

export function VoiceAssistantModal({
  open,
  onClose,
  onNavigateToHit,
  onSelectTab,
  onOpenCalendar,
  onOpenThemes,
  onOpenTelegramGroup,
  onOpenAlerts,
  onNotify,
}: VoiceAssistantModalProps) {
  const {
    books,
    audioItems,
    lakshmiTexts,
    documents,
    images,
    historyArticles,
    currentAudio,
    isPlaying,
    playAudioItem,
    togglePlayPause,
    playNextAudio,
    playPrevAudio,
    recordSearchQuery,
  } = useEternity();

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [inputText, setInputText] = useState('');
  const [activePhrase, setActivePhrase] = useState('');
  const [scopeFilter, setScopeFilter] = useState<SearchScope>('all');
  const [assistantReply, setAssistantReply] = useState<string>('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [speakEnabled, setSpeakEnabled] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const pendingAutoPlayRef = useRef(false);

  const speak = useCallback(
    (text: string) => {
      if (!speakEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'ru-RU';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore TTS failures on restricted browsers
      }
    },
    [speakEnabled]
  );

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopListening();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    setSpeechError(null);
    setInterimText('');
  }, [open, stopListening]);

  const parsedIntent = useMemo<ParsedIntent>(() => {
    return parseRussianPhrase(activePhrase);
  }, [activePhrase]);

  const effectiveScope: SearchScope = scopeFilter !== 'all' ? scopeFilter : parsedIntent.scope;

  const allHits = useMemo<VoiceSearchHit[]>(() => {
    if (!activePhrase.trim() || parsedIntent.kind === 'command') return [];
    const q = parsedIntent.query;
    const results: VoiceSearchHit[] = [];

    // Include everything in a category when user says e.g. "найди документ" with empty q
    const allowEmptyCategoryBrowse = !q && effectiveScope !== 'all';
    if (!q && !allowEmptyCategoryBrowse) return [];

    if (effectiveScope === 'all' || effectiveScope === 'books') {
      for (const b of books) {
        const chapText = b.chapters.map((c) => `${c.title} ${c.content}`).join(' ');
        const hay = `${b.title} ${b.sanskritOrOriginal || ''} ${b.summary} ${b.author} ${b.categoryLabel} ${chapText}`;
        const score = q ? scoreMatch(hay, b.title, q) : 10;
        if (score > 0) {
          results.push({
            id: `book-${b.id}`,
            tab: 'books',
            kindLabel: 'Книга',
            title: b.title,
            subtitle: `${b.volumeBadge} · ${b.categoryLabel}`,
            snippet: snippetAround(chapText || b.summary, q),
            targetId: b.id,
            score: score + (b.isUserAdded ? 5 : 0),
          });
        }
      }
    }

    if (effectiveScope === 'all' || effectiveScope === 'audio') {
      for (const a of audioItems) {
        const hay = `${a.title} ${a.artistOrSpeaker} ${a.series} ${a.description} ${a.sectionLabel} ${a.fileName || ''}`;
        const score = q ? scoreMatch(hay, a.title, q) : 10;
        if (score > 0) {
          results.push({
            id: `audio-${a.id}`,
            tab: 'audio',
            kindLabel: 'Аудио',
            title: a.title,
            subtitle: `${a.sectionLabel} · ${a.artistOrSpeaker}`,
            snippet: snippetAround(a.description, q),
            targetId: a.id,
            score: score + (a.isUserAdded ? 12 : 0),
            audioItem: a,
          });
        }
      }
    }

    if (effectiveScope === 'all' || effectiveScope === 'lakshmi') {
      for (const t of lakshmiTexts) {
        const hay = `${t.title} ${t.subtitle} ${t.sanskrit || ''} ${t.transliteration || ''} ${t.translation} ${t.commentary} ${t.categoryLabel || ''}`;
        const score = q ? scoreMatch(hay, t.title, q) : 10;
        if (score > 0) {
          results.push({
            id: `ln-${t.id}`,
            tab: 'lakshmi',
            kindLabel: 'Мантра',
            title: t.title,
            subtitle: t.categoryLabel || t.subtitle,
            snippet: snippetAround(t.translation, q),
            targetId: t.id,
            score,
          });
        }
      }
    }

    if (effectiveScope === 'all' || effectiveScope === 'documents') {
      for (const d of documents) {
        const hay = `${d.title} ${d.category} ${d.description} ${d.fileName} ${d.extractedText || ''}`;
        const score = q ? scoreMatch(hay, d.title, q) : 10;
        if (score > 0) {
          results.push({
            id: `doc-${d.id}`,
            tab: 'documents',
            kindLabel: 'Документ',
            title: d.title,
            subtitle: `${d.fileFormat} · ${d.category}`,
            snippet: snippetAround(d.extractedText || d.description, q),
            targetId: d.id,
            score,
          });
        }
      }
    }

    if (effectiveScope === 'all' || effectiveScope === 'images') {
      for (const im of images) {
        const hay = `${im.title} ${im.caption} ${im.categoryLabel}`;
        const score = q ? scoreMatch(hay, im.title, q) : 10;
        if (score > 0) {
          results.push({
            id: `img-${im.id}`,
            tab: 'images',
            kindLabel: 'Фото',
            title: im.title,
            subtitle: im.categoryLabel,
            snippet: snippetAround(im.caption, q),
            targetId: im.id,
            score,
          });
        }
      }
    }

    if (effectiveScope === 'all' || effectiveScope === 'history') {
      for (const h of historyArticles) {
        const body = h.paragraphs.join(' ');
        const hay = `${h.title} ${h.subtitle} ${h.year || ''} ${body} ${h.keyQuote || ''}`;
        const score = q ? scoreMatch(hay, h.title, q) : 10;
        if (score > 0) {
          results.push({
            id: `hist-${h.id}`,
            tab: 'history',
            kindLabel: 'История',
            title: h.title,
            subtitle: `${h.categoryLabel}${h.year ? ` · ${h.year}` : ''}`,
            snippet: snippetAround(body, q),
            targetId: h.id,
            score,
          });
        }
      }
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, 45);
  }, [activePhrase, parsedIntent, effectiveScope, books, audioItems, lakshmiTexts, documents, images, historyArticles]);

  const executePhrase = useCallback(
    (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;
      setInputText(cleaned);
      setInterimText('');
      setScopeFilter('all');
      setSpeechError(null);

      const intent = parseRussianPhrase(cleaned);
      if (intent.kind === 'command') {
        setActivePhrase(cleaned);
        switch (intent.commandLabel) {
          case 'calendar':
            speak('Открываю вайшнавский календарь');
            onClose();
            onOpenCalendar();
            return;
          case 'themes':
            speak('Открываю темы оформления');
            onClose();
            onOpenThemes();
            return;
          case 'telegram':
            speak('Открываю настройки Telegram');
            onClose();
            onOpenTelegramGroup();
            return;
          case 'alerts':
            speak('Открываю оповещения');
            onClose();
            onOpenAlerts();
            return;
          case 'pause':
            if (isPlaying) togglePlayPause();
            setAssistantReply('Воспроизведение приостановлено.');
            speak('Пауза');
            return;
          case 'resume':
            if (!isPlaying && currentAudio) togglePlayPause();
            setAssistantReply('Продолжаю воспроизведение.');
            speak('Продолжаю');
            return;
          case 'next':
            playNextAudio();
            setAssistantReply('Включаю следующий трек.');
            speak('Следующий трек');
            return;
          case 'prev':
            playPrevAudio();
            setAssistantReply('Включаю предыдущий трек.');
            speak('Предыдущий трек');
            return;
          default:
            if (intent.commandLabel?.startsWith('tab:')) {
              const targetTab = intent.commandLabel.replace('tab:', '') as EternityTab;
              speak('Открываю раздел');
              onClose();
              onSelectTab(targetTab);
              return;
            }
        }
      }

      pendingAutoPlayRef.current = Boolean(intent.autoPlayFirstAudio);
      setActivePhrase(cleaned);
      if (intent.query.length >= 2) {
        void recordSearchQuery(intent.query, 0);
      }
    },
    [
      currentAudio,
      isPlaying,
      onClose,
      onOpenAlerts,
      onOpenCalendar,
      onOpenTelegramGroup,
      onOpenThemes,
      onSelectTab,
      playNextAudio,
      playPrevAudio,
      recordSearchQuery,
      speak,
      togglePlayPause,
    ]
  );

  // Give calm spoken/text feedback after search hits compute
  useEffect(() => {
    if (!activePhrase.trim() || parsedIntent.kind === 'command') return;

    if (allHits.length === 0) {
      const msg = parsedIntent.query
        ? `По запросу «${parsedIntent.query}» ничего не найдено.`
        : 'В этом разделе пока нет материалов.';
      setAssistantReply(msg);
      speak(msg);
      pendingAutoPlayRef.current = false;
      return;
    }

    if (pendingAutoPlayRef.current) {
      const firstAudio = allHits.find((h) => h.audioItem)?.audioItem;
      pendingAutoPlayRef.current = false;
      if (firstAudio) {
        const audioQueue = allHits.map((h) => h.audioItem).filter(Boolean) as EternityAudioItem[];
        void playAudioItem(firstAudio, audioQueue.length > 0 ? audioQueue : audioItems);
        const msg = `Включаю: ${firstAudio.title}`;
        setAssistantReply(msg);
        speak(`Включаю ${firstAudio.title}`);
        onNotify(`Включено: ${firstAudio.title}`);
        return;
      }
    }

    const msg = `Найдено результатов: ${allHits.length}. Нажмите на нужный материал ниже.`;
    setAssistantReply(msg);
    speak(`Найдено: ${allHits.length}`);
  }, [activePhrase, parsedIntent, allHits.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const startListening = () => {
    setSpeechError(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      setSpeechError('Голосовой ввод не поддерживается в этом браузере. Введите запрос текстом ниже.');
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    const rec = new SpeechRec();
    rec.lang = 'ru-RU';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    let finalTranscript = '';

    rec.onstart = () => {
      setListening(true);
      setInterimText('');
      setSpeechError(null);
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const chunk = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalTranscript += chunk + ' ';
        } else {
          interim += chunk;
        }
      }
      setInterimText((finalTranscript + interim).trim());
    };

    rec.onerror = (event) => {
      setListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setSpeechError('Нет доступа к микрофону. Разрешите доступ в настройках браузера или введите запрос текстом.');
      } else if (event.error === 'no-speech') {
        setSpeechError('Речь не распознана. Нажмите на микрофон и скажите запрос чуть громче.');
      } else if (event.error !== 'aborted') {
        setSpeechError('Не удалось распознать речь. Попробуйте ещё раз или введите текст.');
      }
    };

    rec.onend = () => {
      setListening(false);
      const captured = finalTranscript.trim();
      if (captured) {
        executePhrase(captured);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
      setSpeechError('Не удалось запустить микрофон. Попробуйте снова.');
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Голосовой помощник"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-t-3xl sm:rounded-2xl bg-sheet border border-rule shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-rule rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-rule flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0 shadow-sm">
              <Mic className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-semibold text-ink leading-tight">
                Голосовой помощник
              </h2>
              <p className="text-xs text-graphite truncate">
                Поиск по книгам, аудио, мантрам, файлам, фото и истории
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSpeakEnabled((v) => !v)}
              aria-label={speakEnabled ? 'Выключить озвучку ответов' : 'Включить озвучку ответов'}
              title={speakEnabled ? 'Озвучка включена' : 'Озвучка выключена'}
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-graphite hover:text-ink hover:bg-sand cursor-pointer"
            >
              {speakEnabled ? <Volume2 className="w-4 h-4 text-saffron" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Закрыть голосового помощника"
              onClick={onClose}
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-graphite hover:text-ink hover:bg-sand cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* Microphone Hero Control */}
          <div className="flex flex-col items-center text-center gap-3 pt-1">
            <div className="relative">
              {listening && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -m-3 rounded-full bg-saffron/25 animate-ping"
                />
              )}
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                aria-label={listening ? 'Остановить прослушивание' : 'Начать голосовой поиск'}
                className={`relative w-20 h-20 rounded-full inline-flex items-center justify-center shadow-lg transition-all cursor-pointer ${
                  listening
                    ? 'bg-maroon-solid text-on-accent scale-105'
                    : 'bg-saffron-solid text-on-accent hover:bg-saffron-hover'
                }`}
              >
                {listening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
              </button>
            </div>

            <div className="space-y-1 max-w-md">
              <p className="text-sm font-semibold text-ink">
                {listening
                  ? 'Слушаю вас… говорите'
                  : speechSupported
                    ? 'Нажмите на микрофон и скажите запрос'
                    : 'Введите запрос в поле ниже'}
              </p>
              {interimText ? (
                <p className="text-sm text-saffron font-medium">«{interimText}»</p>
              ) : assistantReply ? (
                <p className="text-xs text-graphite">{assistantReply}</p>
              ) : (
                <p className="text-xs text-graphite">
                  Например: «Найди мне книгу Бхагавад-гита» или «Включи киртан»
                </p>
              )}
            </div>
          </div>

          {speechError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-sand border border-rule text-xs text-maroon text-center">
              {speechError}
            </div>
          )}

          {/* Text Fallback Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executePhrase(inputText);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-graphite absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Или напишите: найди мне…"
                className="w-full h-11 pl-9 pr-9 text-sm bg-paper border border-rule rounded-xl text-ink placeholder:text-graphite/70 focus:border-saffron"
              />
              {inputText && (
                <button
                  type="button"
                  aria-label="Очистить запрос"
                  onClick={() => {
                    setInputText('');
                    setActivePhrase('');
                    setAssistantReply('');
                    setScopeFilter('all');
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-graphite hover:text-ink cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-11 px-4 text-xs font-semibold bg-saffron-solid text-on-accent rounded-xl hover:bg-saffron-hover whitespace-nowrap shrink-0 cursor-pointer"
            >
              Найти
            </button>
          </form>

          {/* Example chips (when no active search results yet) */}
          {!activePhrase && (
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-graphite">Попробуйте сказать или нажать:</p>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => executePhrase(phrase)}
                    className="px-3 py-1.5 text-xs font-medium bg-paper border border-rule text-ink hover:bg-sand rounded-lg transition-colors cursor-pointer"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Scope filter tabs when searching */}
          {activePhrase && parsedIntent.kind === 'search' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'books', 'audio', 'lakshmi', 'documents', 'images', 'history'] as SearchScope[]).map(
                  (sc) => {
                    const selected = effectiveScope === sc;
                    return (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setScopeFilter(sc)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-saffron-solid text-on-accent border-transparent'
                            : 'bg-paper text-graphite border-rule hover:text-ink hover:bg-sand'
                        }`}
                      >
                        {SCOPE_LABELS[sc]}
                      </button>
                    );
                  }
                )}
              </div>

              {allHits.length === 0 ? (
                <div className="py-8 text-center text-sm text-graphite rounded-2xl border border-dashed border-rule bg-paper/60">
                  Ничего не найдено по запросу «{activePhrase}». Попробуйте сказать короче или выберите «Всё».
                </div>
              ) : (
                <div className="divide-y divide-rule rounded-2xl border border-rule bg-paper overflow-hidden">
                  {allHits.map((hit) => {
                    const Icon = getKindIcon(hit.tab);
                    const isThisPlaying = hit.audioItem && currentAudio?.id === hit.audioItem.id && isPlaying;
                    return (
                      <div
                        key={hit.id}
                        className="px-3.5 py-3 flex items-start gap-3 hover:bg-sand/50 transition-colors"
                      >
                        <span className="w-9 h-9 rounded-lg bg-sand text-saffron inline-flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateToHit(hit.tab, hit.targetId);
                          }}
                          className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                        >
                          <p className="text-[11px] text-graphite">
                            <span className="font-semibold text-saffron">{hit.kindLabel}</span> · {hit.subtitle}
                          </p>
                          <p className="text-sm font-semibold text-ink leading-snug">{hit.title}</p>
                          {hit.snippet && (
                            <p className="text-xs text-graphite line-clamp-2">{hit.snippet}</p>
                          )}
                        </button>

                        {hit.audioItem && (
                          <button
                            type="button"
                            onClick={() => {
                              if (hit.audioItem) {
                                if (currentAudio?.id === hit.audioItem.id) {
                                  togglePlayPause();
                                } else {
                                  const queue = allHits
                                    .map((h) => h.audioItem)
                                    .filter(Boolean) as EternityAudioItem[];
                                  void playAudioItem(hit.audioItem, queue.length > 0 ? queue : audioItems);
                                }
                              }
                            }}
                            aria-label={isThisPlaying ? 'Пауза' : 'Слушать'}
                            className="h-9 px-3 rounded-lg bg-saffron-solid text-on-accent hover:bg-saffron-hover inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            {isThisPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            <span className="hidden sm:inline">{isThisPlaying ? 'Пауза' : 'Слушать'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-rule flex items-center justify-between gap-2 bg-paper/60 shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <span className="text-[11px] text-graphite">
            Поиск работает по всей офлайн-библиотеке
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-sand text-ink hover:bg-rule rounded-xl cursor-pointer min-h-[38px]"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
