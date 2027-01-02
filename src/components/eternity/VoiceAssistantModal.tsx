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
  onNavigateToHit: (
    tab: EternityTab,
    targetId: string,
    jump?: { chapterNumber?: number; pageNumber?: number }
  ) => void;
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
  chapterNumber?: number;
  pageNumber?: number;
  autoOpen?: boolean;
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
  'Найди и открой Бхагавад-гиту, страница 3',
  'Открой книгу Шримад-Бхагаватам, глава 2',
  'Найди и включи киртан',
  'Найди мантру Лакшми',
  'Найди документ',
  'Открой календарь',
];

const RU_NUMBER_WORDS: Record<string, number> = {
  один: 1, одна: 1, первую: 1, первой: 1, первая: 1, первый: 1,
  два: 2, две: 2, вторую: 2, второй: 2, вторая: 2,
  три: 3, третью: 3, третьей: 3, третья: 3, третий: 3,
  четыре: 4, четвертую: 4, четвертой: 4, четвертая: 4, четвертый: 4,
  пять: 5, пятую: 5, пятой: 5, пятая: 5, пятый: 5,
  шесть: 6, шестую: 6, шестой: 6, шестая: 6,
  семь: 7, седьмую: 7, седьмой: 7, седьмая: 7,
  восемь: 8, восьмую: 8, восьмой: 8, восьмая: 8,
  девять: 9, девятую: 9, девятой: 9, девятая: 9,
  десять: 10, десятую: 10, десятой: 10, десятая: 10,
  одиннадцать: 11, одиннадцатую: 11, одиннадцатой: 11,
  двенадцать: 12, двенадцатую: 12, двенадцатой: 12,
  тринадцать: 13, четырнадцать: 14, пятнадцать: 15,
  шестнадцать: 16, семнадцать: 17, восемнадцать: 18,
  восемнадцатую: 18, восемнадцатой: 18,
  двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, сто: 100,
};

function parseRuNumberToken(token: string | undefined): number | undefined {
  if (!token) return undefined;
  const clean = token.toLowerCase().replace(/ё/g, 'е').trim();
  if (/^\d{1,5}$/.test(clean)) {
    const n = Number(clean);
    return n > 0 ? n : undefined;
  }
  return RU_NUMBER_WORDS[clean];
}

function extractChapterAndPage(text: string): {
  cleaned: string;
  chapterNumber?: number;
  pageNumber?: number;
} {
  let cleaned = text;
  let pageNumber: number | undefined;
  let chapterNumber: number | undefined;

  const numWordAlt = `\\d{1,5}|${Object.keys(RU_NUMBER_WORDS).join('|')}`;

  // Match "страница 15", "стр 15", "на 15 странице", "15 страница", "страницу пятую"
  const pageAfter = new RegExp(`(?:на\\s+)?(?:страниц[ауые]|стр)\\s+(${numWordAlt})(?:\\s+|$)`, 'i');
  const pageBefore = new RegExp(`(?:на\\s+)?(${numWordAlt})\\s+(?:й|ой|ей)?\\s*(?:страниц[ауые]|стр)(?:\\s+|$)`, 'i');

  const pm1 = cleaned.match(pageAfter);
  if (pm1) {
    const parsed = parseRuNumberToken(pm1[1]);
    if (parsed) {
      pageNumber = parsed;
      cleaned = cleaned.replace(pm1[0], ' ');
    }
  } else {
    const pm2 = cleaned.match(pageBefore);
    if (pm2) {
      const parsed = parseRuNumberToken(pm2[1]);
      if (parsed) {
        pageNumber = parsed;
        cleaned = cleaned.replace(pm2[0], ' ');
      }
    }
  }

  // Match "глава 3", "главу третью", "3 глава", "песнь 2"
  const chapAfter = new RegExp(`(?:на\\s+)?(?:глав[ауые]|гл|песн[ьяию]|раздел|част[ьи])\\s+(${numWordAlt})(?:\\s+|$)`, 'i');
  const chapBefore = new RegExp(`(?:на\\s+)?(${numWordAlt})\\s+(?:й|ой|ей)?\\s*(?:глав[ауые]|гл|песн[ьяию]|раздел|част[ьи])(?:\\s+|$)`, 'i');

  const cm1 = cleaned.match(chapAfter);
  if (cm1) {
    const parsed = parseRuNumberToken(cm1[1]);
    if (parsed) {
      chapterNumber = parsed;
      cleaned = cleaned.replace(cm1[0], ' ');
    }
  } else {
    const cm2 = cleaned.match(chapBefore);
    if (cm2) {
      const parsed = parseRuNumberToken(cm2[1]);
      if (parsed) {
        chapterNumber = parsed;
        cleaned = cleaned.replace(cm2[0], ' ');
      }
    }
  }

  return {
    cleaned: cleaned.replace(/\s+/g, ' ').trim(),
    chapterNumber,
    pageNumber,
  };
}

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
    .replace(/[-–—]/g, ' ')
    .replace(/[«»"'„“.,!?;:()[\]{}]/g, ' ')
    .replace(/\bбхагават\b/g, 'бхагавад')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Light Russian stemmer to match simple declensions like "бхагавад гиту" -> "бхагавад гит". */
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
  const normHay = clean.toLowerCase().replace(/ё/g, 'е').replace(/[-–—]/g, ' ');
  const normQ = normalizeRu(q);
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

  const autoPlayFirstAudio = /(^|\s)(включи|включить|сыграй|поставь|запусти|проиграй|послушать)(\s|$)/.test(stripped);
  const explicitOpen =
    /(^|\s)(открой|открыть|зайди|перейди|почитай|прочитай|читать)(\s|$)/.test(stripped) ||
    /(найди|найти|поищи).*(открой|включи|поставь|запусти|сыграй)/.test(stripped);

  // Strip search/action prefixes (including compound phrases like "найди мне и открой")
  stripped = stripped
    .replace(
      /^(найди мне и открой|найди и открой|найти и открыть|найди мне и включи|найди и включи|найди мне и поставь|найди и поставь|найди мне и покажи|найди и покажи|найди мне|найти мне|найди|найти|поищи|поискать|покажи мне|покажи|открой мне|открой|включи мне|включи|сыграй мне|сыграй|поставь мне|поставь|запусти|проиграй|прочитай|почитай|ищу|нужна|нужен|нужно|хочу послушать|хочу почитать|где|пожалуйста)\s+/gi,
      ''
    )
    .replace(/^(и\s+)?(открой|включи|покажи|поставь|запусти|сыграй)(\s+мне)?\s+/gi, '')
    .replace(/\b(пожалуйста|в приложении|у меня|тут|здесь|все|всё|сразу|автоматом|мне|ее|её|его)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Extract chapter and page numbers (e.g. "страница 15", "на 3 главе")
  const { cleaned: withoutNums, chapterNumber, pageNumber } = extractChapterAndPage(stripped);
  stripped = withoutNums;

  // Detect optional category keyword
  let scope: SearchScope = autoPlayFirstAudio ? 'audio' : chapterNumber || pageNumber ? 'books' : 'all';

  const categoryRules: Array<{ regex: RegExp; scope: SearchScope }> = [
    { regex: /^(книг[аиуе]|книжк[аиу]|том|писани[ея])\s+/i, scope: 'books' },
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

  // Also strip trailing bare "страница"/"глава" if left over
  stripped = stripped.replace(/\b(страниц[ауые]|глав[ауые]|стр|гл|на)\b/gi, '').replace(/\s+/g, ' ').trim();

  return {
    kind: 'search',
    scope,
    query: stripped,
    chapterNumber,
    pageNumber,
    autoOpen: explicitOpen || Boolean(chapterNumber || pageNumber),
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
  const [micPermission, setMicPermission] = useState<'unknown' | 'prompt' | 'granted' | 'denied'>('unknown');
  const [showPermissionCard, setShowPermissionCard] = useState(false);
  const [requestingMic, setRequestingMic] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const pendingAutoPlayRef = useRef(false);
  const textInputRef = useRef<HTMLInputElement | null>(null);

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
      setShowPermissionCard(false);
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

    // Check current microphone permission state when supported
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          setMicPermission(status.state);
          if (status.state === 'prompt') {
            setShowPermissionCard(true);
          } else if (status.state === 'granted') {
            setShowPermissionCard(false);
          }
          status.onchange = () => {
            setMicPermission(status.state);
            if (status.state === 'granted') {
              setShowPermissionCard(false);
              setSpeechError(null);
            }
          };
        })
        .catch(() => {
          setMicPermission('unknown');
        });
    }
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

      pendingAutoPlayRef.current = Boolean(intent.autoPlayFirstAudio || intent.autoOpen);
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

  // Automatically open book/page/document/mantra or start audio playback on "найди и открой" / "включи" / chapter / page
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
      pendingAutoPlayRef.current = false;
      const topHit = allHits[0];

      // Auto-play audio when user asked to play OR when top hit is audio on explicit open
      if (parsedIntent.autoPlayFirstAudio || (parsedIntent.autoOpen && topHit.audioItem)) {
        const firstAudio = allHits.find((h) => h.audioItem)?.audioItem;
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

      // Auto-open book (jumping straight to chapter/page if requested), mantra, doc, photo or history article
      if (parsedIntent.autoOpen && topHit) {
        const jump =
          topHit.tab === 'books' && (parsedIntent.chapterNumber || parsedIntent.pageNumber)
            ? { chapterNumber: parsedIntent.chapterNumber, pageNumber: parsedIntent.pageNumber }
            : undefined;
        const whereLabel = jump?.pageNumber
          ? `, страница ${jump.pageNumber}`
          : jump?.chapterNumber
            ? `, глава ${jump.chapterNumber}`
            : '';
        const spokenMsg = `Открываю ${topHit.title}${whereLabel}`;
        speak(spokenMsg);
        onNotify(`Открыто: ${topHit.title}${whereLabel}`);
        onClose();
        onNavigateToHit(topHit.tab, topHit.targetId, jump);
        return;
      }
    }

    const msg = `Найдено результатов: ${allHits.length}. Нажмите на нужный материал ниже.`;
    setAssistantReply(msg);
    speak(`Найдено: ${allHits.length}`);
  }, [activePhrase, parsedIntent, allHits.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const startRecognitionNow = useCallback(() => {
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
      setShowPermissionCard(false);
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
        setMicPermission('denied');
        setShowPermissionCard(true);
        setSpeechError('Доступ к микрофону запрещён. Нажмите «Разрешить» выше.');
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
  }, [executePhrase]);

  /** Triggers the real native OS / browser "Allow / Deny" microphone dialog via getUserMedia. */
  const handleAllowMicrophone = useCallback(async () => {
    setRequestingMic(true);
    setSpeechError(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Immediately stop the probe tracks so SpeechRecognition has exclusive access to the mic
        stream.getTracks().forEach((track) => track.stop());
      }
      setMicPermission('granted');
      setShowPermissionCard(false);
      onNotify('Доступ к микрофону разрешён.');
      startRecognitionNow();
    } catch {
      setMicPermission('denied');
      setShowPermissionCard(true);
      setSpeechError(
        'Телефон или браузер заблокировал микрофон. Нажмите «Разрешить» ещё раз или включите микрофон в настройках приложения.'
      );
    } finally {
      setRequestingMic(false);
    }
  }, [onNotify, startRecognitionNow]);

  const handleDenyMicrophone = useCallback(() => {
    setShowPermissionCard(false);
    setSpeechError(null);
    textInputRef.current?.focus();
  }, []);

  const startListening = () => {
    setSpeechError(null);
    if (!speechSupported) {
      setSpeechError('Голосовой ввод не поддерживается в этом браузере. Введите запрос текстом ниже.');
      return;
    }

    if (micPermission === 'granted') {
      startRecognitionNow();
      return;
    }

    // Show the clear in-app Allow / Deny card right inside the modal
    setShowPermissionCard(true);
  };

  if (!open) return null;

  const hasResults = Boolean(activePhrase && parsedIntent.kind === 'search');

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
        <div className="px-4 sm:px-5 py-3 border-b border-rule flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0 shadow-sm">
              <Mic className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-ink leading-tight whitespace-nowrap truncate">
                Голосовой помощник
              </h2>
              <p className="text-[11px] text-graphite truncate">
                Книги, аудио, мантры, файлы и история
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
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
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {/* In-app Microphone Allow / Deny Card */}
          {showPermissionCard && (
            <div
              role="alertdialog"
              aria-label="Запрос доступа к микрофону"
              className="rounded-2xl border-2 border-saffron/70 bg-paper p-4 shadow-md space-y-3"
            >
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-saffron-solid text-on-accent inline-flex items-center justify-center shrink-0">
                  <Mic className="w-5 h-5" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold text-ink leading-snug">
                    Разрешить доступ к микрофону?
                  </p>
                  <p className="text-xs text-graphite leading-relaxed">
                    Нажмите «Разрешить», чтобы искать книги, аудио и мантры голосом прямо в приложении.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDenyMicrophone}
                  disabled={requestingMic}
                  className="h-11 px-3 rounded-xl border border-rule bg-sheet text-sm font-semibold text-ink hover:bg-sand transition-colors cursor-pointer disabled:opacity-60"
                >
                  Запретить
                </button>
                <button
                  type="button"
                  onClick={() => void handleAllowMicrophone()}
                  disabled={requestingMic}
                  className="h-11 px-3 rounded-xl bg-saffron-solid text-on-accent text-sm font-semibold hover:bg-saffron-hover transition-colors cursor-pointer disabled:opacity-60"
                >
                  {requestingMic ? 'Запрос…' : 'Разрешить'}
                </button>
              </div>
            </div>
          )}

          {/* Microphone Hero Control (compact row when showing search results) */}
          <div
            className={
              hasResults
                ? 'flex items-center gap-3.5 bg-paper border border-rule rounded-2xl p-3'
                : 'flex flex-col items-center text-center gap-3 pt-1'
            }
          >
            <div className="relative shrink-0">
              {listening && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -m-2.5 rounded-full bg-saffron/25 animate-ping"
                />
              )}
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                aria-label={listening ? 'Остановить прослушивание' : 'Начать голосовой поиск'}
                className={`relative rounded-full inline-flex items-center justify-center shadow-lg transition-all cursor-pointer ${
                  hasResults ? 'w-14 h-14' : 'w-20 h-20'
                } ${
                  listening
                    ? 'bg-maroon-solid text-on-accent scale-105'
                    : 'bg-saffron-solid text-on-accent hover:bg-saffron-hover'
                }`}
              >
                {listening ? (
                  <MicOff className={hasResults ? 'w-6 h-6' : 'w-8 h-8'} />
                ) : (
                  <Mic className={hasResults ? 'w-6 h-6' : 'w-8 h-8'} />
                )}
              </button>
            </div>

            <div className={hasResults ? 'min-w-0 flex-1 space-y-0.5' : 'space-y-1 max-w-md'}>
              <p className="text-sm font-semibold text-ink leading-snug">
                {listening
                  ? 'Слушаю вас… говорите'
                  : speechSupported
                    ? hasResults
                      ? 'Нажмите микрофон для нового запроса'
                      : 'Нажмите на микрофон и скажите запрос'
                    : 'Введите запрос в поле ниже'}
              </p>
              {interimText ? (
                <p className="text-sm text-saffron font-medium">«{interimText}»</p>
              ) : assistantReply ? (
                <p className="text-xs text-graphite">{assistantReply}</p>
              ) : (
                <p className="text-xs text-graphite">
                  Например: «Найди книгу Бхагавад-гита» или «Включи киртан»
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
                ref={textInputRef}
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
                    const bookJump =
                      hit.tab === 'books' && (parsedIntent.chapterNumber || parsedIntent.pageNumber)
                        ? { chapterNumber: parsedIntent.chapterNumber, pageNumber: parsedIntent.pageNumber }
                        : undefined;
                    const openHit = () => {
                      onClose();
                      onNavigateToHit(hit.tab, hit.targetId, bookJump);
                    };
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
                          onClick={openHit}
                          className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                        >
                          <p className="text-[11px] text-graphite flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-saffron">{hit.kindLabel}</span>
                            <span>· {hit.subtitle}</span>
                            {bookJump?.chapterNumber && (
                              <span className="text-teal font-semibold">· Гл. {bookJump.chapterNumber}</span>
                            )}
                            {bookJump?.pageNumber && (
                              <span className="text-teal font-semibold">· Стр. {bookJump.pageNumber}</span>
                            )}
                          </p>
                          <p className="text-sm font-semibold text-ink leading-snug">{hit.title}</p>
                          {hit.snippet && (
                            <p className="text-xs text-graphite line-clamp-2">{hit.snippet}</p>
                          )}
                        </button>

                        {hit.audioItem ? (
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
                        ) : (
                          <button
                            type="button"
                            onClick={openHit}
                            className="h-9 px-3 rounded-lg bg-sand text-ink hover:bg-saffron-solid hover:text-on-accent inline-flex items-center text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                          >
                            Открыть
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
