import type { EternityBookVolume } from '../types/eternity';

export type BookSearchMatchKind = 'page' | 'chapter' | 'verse' | 'text';

export interface BookSearchMatch {
  kind: BookSearchMatchKind;
  chapterIdx: number;
  pageIdx: number; // 0-based page within chapter (or 0-based PDF page)
  globalPage: number; // 1-based global page number
  chapterTitle: string;
  snippet: string;
  score: number;
}

export interface IndexedBookPage {
  chapterIdx: number;
  pageIdx: number;
  globalPage: number;
  chapterTitle: string;
  rawText: string;
  normText: string;
}

export interface IndexedBookChapter {
  chapterIdx: number;
  title: string;
  normTitle: string;
  firstGlobalPage: number;
  pageCount: number;
  chapterNumbers: number[]; // single or expanded range numbers extracted from title
}

export interface BookSearchIndex {
  chapters: IndexedBookChapter[];
  pages: IndexedBookPage[];
  totalPages: number;
}

const RUSSIAN_ORDINALS: Array<[RegExp, number]> = [
  [/(^|[^а-яa-z0-9])перв(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 1],
  [/(^|[^а-яa-z0-9])втор(?:ая|ой|ую|ое)(?=$|[^а-яa-z0-9])/g, 2],
  [/(^|[^а-яa-z0-9])трет(?:ья|ьей|ью|ий|ье)(?=$|[^а-яa-z0-9])/g, 3],
  [/(^|[^а-яa-z0-9])четверт(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 4],
  [/(^|[^а-яa-z0-9])пят(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 5],
  [/(^|[^а-яa-z0-9])шест(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 6],
  [/(^|[^а-яa-z0-9])седьм(?:ая|ой|ую|ое)(?=$|[^а-яa-z0-9])/g, 7],
  [/(^|[^а-яa-z0-9])восьм(?:ая|ой|ую|ое)(?=$|[^а-яa-z0-9])/g, 8],
  [/(^|[^а-яa-z0-9])девят(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 9],
  [/(^|[^а-яa-z0-9])десят(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 10],
  [/(^|[^а-яa-z0-9])одиннадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 11],
  [/(^|[^а-яa-z0-9])двенадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 12],
  [/(^|[^а-яa-z0-9])тринадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 13],
  [/(^|[^а-яa-z0-9])четырнадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 14],
  [/(^|[^а-яa-z0-9])пятнадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 15],
  [/(^|[^а-яa-z0-9])шестнадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 16],
  [/(^|[^а-яa-z0-9])семнадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 17],
  [/(^|[^а-яa-z0-9])восемнадцат(?:ая|ой|ую|ый|ое)(?=$|[^а-яa-z0-9])/g, 18],
];

/**
 * Normalizes text for fast, forgiving Russian + Sanskrit/IAST book search:
 * - lowercases
 * - folds ё -> е
 * - strips combining diacritics (so "krsna" matches "Kṛṣṇa", "gita" matches "gītā")
 * - strips soft hyphens & normalizes dashes/spaces
 */
export function normalizeSearchText(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/[\u00a0\t\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function replaceOrdinalsWithDigits(norm: string): string {
  let out = norm;
  for (const [re, num] of RUSSIAN_ORDINALS) {
    out = out.replace(re, `$1${num}`);
  }
  return out;
}

function extractChapterNumbersFromTitle(title: string): number[] {
  const norm = replaceOrdinalsWithDigits(normalizeSearchText(title));
  const nums = new Set<number>();

  // Match ranges like "главы 1-6", "гл. 7-12"
  const rangeRe = /(?:глав[аыи]|гл\.?|песн[ьия]|раздел[аы]?|часть|ch(?:apter)?\.?)\s*(\d{1,3})\s*-\s*(\d{1,3})/g;
  let m: RegExpExecArray | null;
  while ((m = rangeRe.exec(norm)) !== null) {
    const a = parseInt(m[1], 10);
    const b = parseInt(m[2], 10);
    if (a >= 1 && b >= a && b - a <= 40) {
      for (let i = a; i <= b; i += 1) nums.add(i);
    }
  }

  // Match single "глава 2", "гл. 2", "песнь 1", "раздел 3"
  const singleRe = /(?:глав[аыи]|гл\.?|песн[ьия]|раздел[аы]?|часть|ch(?:apter)?\.?)\s*(\d{1,3})\b/g;
  while ((m = singleRe.exec(norm)) !== null) {
    nums.add(parseInt(m[1], 10));
  }

  // Leading numbering like "2. Краткое изложение..." or "18 — Совершенство..."
  const lead = /^(\d{1,3})\s*[.\-):]/.exec(norm);
  if (lead) {
    nums.add(parseInt(lead[1], 10));
  }

  return Array.from(nums);
}

export function buildBookSearchIndex(
  book: EternityBookVolume,
  paginatedChapters: string[][]
): BookSearchIndex {
  const chapters: IndexedBookChapter[] = [];
  const pages: IndexedBookPage[] = [];
  let globalPage = 1;

  for (let cIdx = 0; cIdx < book.chapters.length; cIdx += 1) {
    const ch = book.chapters[cIdx];
    const chPages = paginatedChapters[cIdx] || [''];
    const firstGlobalPage = globalPage;

    chapters.push({
      chapterIdx: cIdx,
      title: ch.title,
      normTitle: normalizeSearchText(ch.title),
      firstGlobalPage,
      pageCount: chPages.length,
      chapterNumbers: extractChapterNumbersFromTitle(ch.title),
    });

    for (let pIdx = 0; pIdx < chPages.length; pIdx += 1) {
      const rawText = chPages[pIdx] || '';
      pages.push({
        chapterIdx: cIdx,
        pageIdx: pIdx,
        globalPage,
        chapterTitle: ch.title,
        rawText,
        normText: normalizeSearchText(rawText),
      });
      globalPage += 1;
    }
  }

  return {
    chapters,
    pages,
    totalPages: Math.max(1, globalPage - 1),
  };
}

export function buildPdfSnippet(rawText: string, query: string): string {
  const clean = rawText.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!clean) return '';
  const normClean = normalizeSearchText(clean);
  const normQ = normalizeSearchText(query);

  let hitIdx = normQ ? normClean.indexOf(normQ) : -1;
  if (hitIdx < 0 && normQ) {
    const tokens = normQ.split(' ').filter((t) => t.length >= 2);
    for (const t of tokens) {
      const i = normClean.indexOf(t);
      if (i >= 0) {
        hitIdx = i;
        break;
      }
    }
  }

  if (hitIdx < 0) return clean.slice(0, 155) + (clean.length > 155 ? '…' : '');
  const start = Math.max(0, hitIdx - 48);
  const end = Math.min(clean.length, hitIdx + Math.max(normQ.length, 16) + 100);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export interface ParsedBookQuery {
  raw: string;
  norm: string;
  tokens: string[];
  pageNum: number | null;
  chapterNum: number | null;
  verseRef: {
    parts: number[];
    dotted: string;
    colon: string;
    dash: string;
    space: string;
    explicitVerseWord: boolean;
  } | null;
  singleVerseNum: number | null;
  isPureNumber: boolean;
}

export function parseBookQuery(rawQuery: string): ParsedBookQuery {
  const raw = rawQuery.trim();
  const norm = normalizeSearchText(raw);
  const normWithNums = replaceOrdinalsWithDigits(norm);
  const tokens = norm.split(/\s+/).filter((t) => t.length > 0);

  const isPureNumber = /^\d{1,5}$/.test(norm);
  let pageNum: number | null = null;
  let chapterNum: number | null = null;
  let singleVerseNum: number | null = null;
  let verseRef: ParsedBookQuery['verseRef'] = null;

  // Explicit page query: "стр15", "стр 15", "страница 15", "с. 15", "page 15"
  const pageMatch = /^(?:стр\.?|страниц[аые]?|с\.?|page|p\.?)\s*(\d{1,5})$/.exec(norm) ||
    /^(?:стр\.?|страниц[аые]?|с\.?|page|p\.?)(\d{1,5})$/.exec(norm);
  if (pageMatch) {
    pageNum = parseInt(pageMatch[1], 10);
  } else if (isPureNumber) {
    pageNum = parseInt(norm, 10);
  }

  // Explicit chapter query: "глава 2", "глава2", "гл2", "2 глава", "вторая глава"
  const chMatch =
    /(?:глав[аыи]|гл\.?|песн[ьия]|раздел[аы]?|часть|ch(?:apter)?\.?)\s*(\d{1,3})(?=$|[^0-9])/.exec(
      normWithNums
    ) ||
    /(?:глав[аыи]|гл\.?|песн[ьия]|раздел[аы]?|часть|ch(?:apter)?\.?)(\d{1,3})(?=$|[^0-9])/.exec(
      normWithNums
    ) ||
    /(?:^|[^0-9])(\d{1,3})\s*(?:глав[аыи]|гл\.?|песн[ьия]|раздел[аы]?|часть)(?=$|[^а-яa-z0-9])/.exec(
      normWithNums
    );
  if (chMatch) {
    chapterNum = parseInt(chMatch[1], 10);
  } else if (isPureNumber) {
    chapterNum = parseInt(norm, 10);
  }

  // Explicit verse/text word + single number: "стих 13", "ст. 13", "текст 13", "шлока 13", "13 стих"
  const singleVerseMatch =
    /^(?:стих|ст\.?|текст|шлока|verse|text)\s*(\d{1,3})$/.exec(norm) ||
    /^(\d{1,3})\s*(?:стих|ст\.?|текст|шлока)$/.exec(norm);
  if (singleVerseMatch) {
    singleVerseNum = parseInt(singleVerseMatch[1], 10);
  }

  // Dotted/colon/dash/spaced verse reference: "2.13", "2:13", "2-13", "18.66", "2.9.33", "стих 2.13", "бг 2.13"
  const verseRe = /(?:^|[\s,(])(?:бг|bg|шб|sb|чч|cc|стих|ст\.?|текст)?\s*(\d{1,3})\s*[.:\-\s/]\s*(\d{1,3})(?:\s*[.:\-\s/]\s*(\d{1,3}))?(?:$|[\s),.!?;])/;
  const vMatch = verseRe.exec(norm);
  if (vMatch && pageNum === null && chMatch === null) {
    const parts = [parseInt(vMatch[1], 10), parseInt(vMatch[2], 10)];
    if (vMatch[3]) parts.push(parseInt(vMatch[3], 10));
    verseRef = {
      parts,
      dotted: parts.join('.'),
      colon: parts.join(':'),
      dash: parts.join('-'),
      space: parts.join(' '),
      explicitVerseWord: /(?:стих|ст\.?|текст|бг|bg|шб|sb|чч|cc)/.test(norm),
    };
  } else if (chMatch) {
    // Also handle "глава 2 стих 13"
    const tailVerse = /(?:стих|ст\.?|текст|verse|text)\s*(\d{1,3})\b/.exec(norm);
    if (tailVerse) {
      const chN = parseInt(chMatch[1], 10);
      const vN = parseInt(tailVerse[1], 10);
      verseRef = {
        parts: [chN, vN],
        dotted: `${chN}.${vN}`,
        colon: `${chN}:${vN}`,
        dash: `${chN}-${vN}`,
        space: `${chN} ${vN}`,
        explicitVerseWord: true,
      };
    }
  }

  return {
    raw,
    norm,
    tokens,
    pageNum,
    chapterNum,
    verseRef,
    singleVerseNum,
    isPureNumber,
  };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFlexiblePattern(token: string): string {
  let out = '';
  for (const ch of token) {
    if (ch === 'е' || ch === 'ё') {
      out += '[её]';
    } else if (ch === '-') {
      out += '[\\-–—−]';
    } else {
      out += escapeRegExp(ch);
    }
  }
  return out;
}

/**
 * Safely returns highlight token list (case/ё/punctuation aware) for React <mark> rendering.
 */
export function buildHighlightRegex(rawQuery: string): RegExp | null {
  const parsed = parseBookQuery(rawQuery);
  if (!parsed.norm) return null;

  const patterns: string[] = [];
  if (parsed.verseRef) {
    patterns.push(
      escapeRegExp(parsed.verseRef.dotted),
      escapeRegExp(parsed.verseRef.colon),
      escapeRegExp(parsed.verseRef.dash)
    );
  }
  if (parsed.singleVerseNum !== null) {
    patterns.push(`(?:текст|стих|ст\\.?)\\s*${parsed.singleVerseNum}\\b`);
  }
  const cleanTokens = parsed.tokens
    .map((t) => t.replace(/^[«"'(\s]+|[»"'),.!?;:\s]+$/g, ''))
    .filter((t) => t.length >= 2);

  if (parsed.norm.length >= 2 && !parsed.isPureNumber && cleanTokens.length > 1) {
    patterns.push(buildFlexiblePattern(parsed.norm));
  }
  for (const t of cleanTokens) {
    if (!['стр', 'страница', 'page', 'глава', 'гл', 'стих', 'ст', 'текст'].includes(t)) {
      patterns.push(buildFlexiblePattern(t));
    }
  }

  if (patterns.length === 0) return null;
  const unique = Array.from(new Set(patterns)).sort((a, b) => b.length - a.length);
  return new RegExp(`(${unique.join('|')})`, 'gi');
}

/**
 * Instant ranked search over a pre-indexed text/chapter book.
 */
export function searchIndexedBook(
  index: BookSearchIndex,
  rawQuery: string,
  limit = 150
): BookSearchMatch[] {
  const parsed = parseBookQuery(rawQuery);
  if (!parsed.norm) return [];

  // Avoid noisy matches for a single non-numeric letter
  if (parsed.norm.length < 2 && !parsed.isPureNumber) return [];

  const results: BookSearchMatch[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (m: BookSearchMatch) => {
    const key = `${m.kind}:${m.chapterIdx}:${m.pageIdx}`;
    if (seenKeys.has(key)) return;
    // Allow page/chapter + text separately only if they differ in destination or kind is higher
    const destKey = `dest:${m.chapterIdx}:${m.pageIdx}`;
    if (m.kind === 'text' && seenKeys.has(destKey)) return;
    seenKeys.add(key);
    seenKeys.add(destKey);
    results.push(m);
  };

  // 1) Direct page jump (e.g., "42", "стр 42", "страница 42")
  if (parsed.pageNum !== null && parsed.pageNum >= 1 && parsed.pageNum <= index.totalPages) {
    const targetPage = index.pages.find((p) => p.globalPage === parsed.pageNum);
    if (targetPage) {
      pushUnique({
        kind: 'page',
        chapterIdx: targetPage.chapterIdx,
        pageIdx: targetPage.pageIdx,
        globalPage: targetPage.globalPage,
        chapterTitle: targetPage.chapterTitle,
        snippet: buildPdfSnippet(targetPage.rawText, '') || `Перейти на страницу ${parsed.pageNum}`,
        score: 1000,
      });
    }
  }

  // 2) Chapter lookup (e.g., "глава 2", "гл 18", "вторая глава", "2", or title match)
  const isChapterWordQuery = /(?:глав|гл\.?|песн|раздел|часть|ch(?:apter)?)/.test(parsed.norm);
  if (parsed.chapterNum !== null) {
    for (const ch of index.chapters) {
      if (ch.chapterNumbers.includes(parsed.chapterNum)) {
        const firstPage = index.pages.find(
          (p) => p.chapterIdx === ch.chapterIdx && p.pageIdx === 0
        );
        pushUnique({
          kind: 'chapter',
          chapterIdx: ch.chapterIdx,
          pageIdx: 0,
          globalPage: ch.firstGlobalPage,
          chapterTitle: ch.title,
          snippet: buildPdfSnippet(firstPage?.rawText || '', '') || `Перейти к началу раздела`,
          score: isChapterWordQuery ? 980 : 920,
        });
      }
    }
  }

  // 3) Verse lookup (e.g. "2.13", "2:13", "18.66", "стих 13", "текст 66")
  if (parsed.verseRef) {
    const { dotted, colon, dash, space, parts } = parsed.verseRef;
    const chNum = parts[0];
    const vNum = parts[parts.length - 1];

    // Exact formatted verse hits across the whole book
    let exactVerseHits = 0;
    for (const p of index.pages) {
      const hit =
        p.normText.includes(dotted) ||
        p.normText.includes(colon) ||
        p.normText.includes(dash) ||
        (parsed.verseRef.explicitVerseWord && p.normText.includes(space));
      if (hit) {
        exactVerseHits += 1;
        const matchToken = p.normText.includes(dotted)
          ? dotted
          : p.normText.includes(colon)
          ? colon
          : dash;
        pushUnique({
          kind: 'verse',
          chapterIdx: p.chapterIdx,
          pageIdx: p.pageIdx,
          globalPage: p.globalPage,
          chapterTitle: p.chapterTitle,
          snippet: buildPdfSnippet(p.rawText, matchToken),
          score: 960,
        });
      }
    }

    // Fallback: look inside chapter `chNum` for "текст vNum", "стих vNum", "(vNum)"
    const verseInsideRe = new RegExp(`(?:текст[ыа]?|стих[иа]?|ст\\.?|шлока|verse|text|\\()\\s*${vNum}(?:\\D|$)`);
    const targetChapters = index.chapters.filter((ch) => ch.chapterNumbers.includes(chNum));
    for (const ch of targetChapters) {
      let foundInChapter = false;
      for (const p of index.pages) {
        if (p.chapterIdx !== ch.chapterIdx) continue;
        if (verseInsideRe.test(p.normText)) {
          foundInChapter = true;
          pushUnique({
            kind: 'verse',
            chapterIdx: p.chapterIdx,
            pageIdx: p.pageIdx,
            globalPage: p.globalPage,
            chapterTitle: p.chapterTitle,
            snippet: buildPdfSnippet(p.rawText, String(vNum)),
            score: 880,
          });
        }
      }
      if (!foundInChapter && exactVerseHits === 0 && !seenKeys.has(`dest:${ch.chapterIdx}:0`)) {
        const firstPage = index.pages.find(
          (p) => p.chapterIdx === ch.chapterIdx && p.pageIdx === 0
        );
        pushUnique({
          kind: 'chapter',
          chapterIdx: ch.chapterIdx,
          pageIdx: 0,
          globalPage: ch.firstGlobalPage,
          chapterTitle: ch.title,
          snippet: `Перейти к главе ${chNum} (стих ${dotted} не найден в этом тексте). ${buildPdfSnippet(firstPage?.rawText || '', '')}`,
          score: 700,
        });
      }
    }
  } else if (parsed.singleVerseNum !== null) {
    const vRe = new RegExp(`(?:текст[ыа]?|стих[иа]?|ст\\.?|шлока|verse|text)\\s*${parsed.singleVerseNum}\\b`);
    for (const p of index.pages) {
      if (vRe.test(p.normText)) {
        pushUnique({
          kind: 'verse',
          chapterIdx: p.chapterIdx,
          pageIdx: p.pageIdx,
          globalPage: p.globalPage,
          chapterTitle: p.chapterTitle,
          snippet: buildPdfSnippet(p.rawText, String(parsed.singleVerseNum)),
          score: 900,
        });
      }
    }
  }

  // 4) Chapter title text match
  const significantTokens = parsed.tokens.filter(
    (t) =>
      t.length >= 2 &&
      !['стр', 'страница', 'page', 'глава', 'гл', 'стих', 'ст', 'текст'].includes(t)
  );
  if (parsed.norm.length >= 2 && !parsed.isPureNumber) {
    for (const ch of index.chapters) {
      const exactTitle = ch.normTitle.includes(parsed.norm);
      const allTitleTokens =
        significantTokens.length > 0 && significantTokens.every((t) => ch.normTitle.includes(t));
      if (exactTitle || allTitleTokens) {
        const firstPage = index.pages.find(
          (p) => p.chapterIdx === ch.chapterIdx && p.pageIdx === 0
        );
        pushUnique({
          kind: 'chapter',
          chapterIdx: ch.chapterIdx,
          pageIdx: 0,
          globalPage: ch.firstGlobalPage,
          chapterTitle: ch.title,
          snippet: buildPdfSnippet(firstPage?.rawText || '', parsed.norm),
          score: exactTitle ? 910 : 840,
        });
      }
    }
  }

  // 5) Full-text exact phrase & multi-word token search across all pages
  const isExplicitNavOnly =
    /^(?:стр\.?|страниц[аые]?|с\.?|page|p\.?)\s*\d{1,5}$/.test(parsed.norm);
  if (!isExplicitNavOnly && parsed.norm.length >= 2) {
    for (const p of index.pages) {
      if (results.length >= limit) break;
      const exactPhrase = p.normText.includes(parsed.norm);
      if (exactPhrase) {
        pushUnique({
          kind: 'text',
          chapterIdx: p.chapterIdx,
          pageIdx: p.pageIdx,
          globalPage: p.globalPage,
          chapterTitle: p.chapterTitle,
          snippet: buildPdfSnippet(p.rawText, parsed.norm),
          score: 650,
        });
        continue;
      }

      if (significantTokens.length >= 2 && significantTokens.every((t) => p.normText.includes(t))) {
        pushUnique({
          kind: 'text',
          chapterIdx: p.chapterIdx,
          pageIdx: p.pageIdx,
          globalPage: p.globalPage,
          chapterTitle: p.chapterTitle,
          snippet: buildPdfSnippet(p.rawText, significantTokens[0]),
          score: 520,
        });
      }
    }
  }

  results.sort((a, b) => b.score - a.score || a.globalPage - b.globalPage);
  return results.slice(0, limit);
}

/**
 * Helper to search cached PDF pages synchronously once extracted or progressively as pages load.
 */
export interface CachedPdfPage {
  page: number; // 1-based
  rawText: string;
  normText: string;
}

export interface PdfOutlineEntry {
  title: string;
  normTitle: string;
  page: number; // 1-based
  chapterNumbers: number[];
}

export function extractOutlineChapterNumbers(title: string): number[] {
  return extractChapterNumbersFromTitle(title);
}

export function searchPdfPages(
  pages: CachedPdfPage[],
  outline: PdfOutlineEntry[],
  totalPages: number,
  rawQuery: string,
  limit = 150
): BookSearchMatch[] {
  const parsed = parseBookQuery(rawQuery);
  if (!parsed.norm) return [];
  if (parsed.norm.length < 2 && !parsed.isPureNumber) return [];

  const results: BookSearchMatch[] = [];
  const seenPages = new Set<number>();

  const pushUnique = (m: BookSearchMatch) => {
    const key = `${m.kind}:${m.globalPage}`;
    if (seenPages.has(m.globalPage) && m.kind === 'text') return;
    if (results.some((r) => r.kind === m.kind && r.globalPage === m.globalPage)) return;
    seenPages.add(m.globalPage);
    if (key) results.push(m);
  };

  // 1) Direct PDF page jump (works in 0 ms even before scanning!)
  if (parsed.pageNum !== null && parsed.pageNum >= 1 && parsed.pageNum <= totalPages) {
    const cached = pages.find((p) => p.page === parsed.pageNum);
    pushUnique({
      kind: 'page',
      chapterIdx: 0,
      pageIdx: parsed.pageNum - 1,
      globalPage: parsed.pageNum,
      chapterTitle: `Страница ${parsed.pageNum} из ${totalPages}`,
      snippet: cached?.rawText ? buildPdfSnippet(cached.rawText, '') : `Перейти сразу на страницу ${parsed.pageNum} PDF`,
      score: 1000,
    });
  }

  // 2) PDF bookmarks / outline chapters
  const significantTokens = parsed.tokens.filter(
    (t) =>
      t.length >= 2 &&
      !['стр', 'страница', 'page', 'глава', 'гл', 'стих', 'ст', 'текст'].includes(t)
  );
  for (const item of outline) {
    const numMatch = parsed.chapterNum !== null && item.chapterNumbers.includes(parsed.chapterNum);
    const titleMatch = parsed.norm.length >= 2 && item.normTitle.includes(parsed.norm);
    const tokenMatch =
      significantTokens.length > 0 && significantTokens.every((t) => item.normTitle.includes(t));
    if (numMatch || titleMatch || tokenMatch) {
      pushUnique({
        kind: 'chapter',
        chapterIdx: 0,
        pageIdx: Math.max(0, item.page - 1),
        globalPage: item.page,
        chapterTitle: item.title,
        snippet: `Раздел из оглавления PDF · Стр. ${item.page}`,
        score: numMatch ? 970 : titleMatch ? 930 : 860,
      });
    }
  }

  // 3) Verse / chapter heading / full-text scan across indexed PDF pages
  const isExplicitPageOnly =
    /^(?:стр\.?|страниц[аые]?|с\.?|page|p\.?)\s*\d{1,5}$/.test(parsed.norm);
  if (!isExplicitPageOnly) {
    const chHeadingRe =
      parsed.chapterNum !== null && !parsed.isPureNumber
        ? new RegExp(`(?:глав[аыи]|гл\\.?|песн[ьия]|раздел[аы]?|часть|ch(?:apter)?\\.?)\\s*${parsed.chapterNum}\\b`)
        : null;
    const singleVerseRe =
      parsed.singleVerseNum !== null
        ? new RegExp(`(?:текст[ыа]?|стих[иа]?|ст\\.?|шлока|verse|text)\\s*${parsed.singleVerseNum}\\b`)
        : null;

    for (const p of pages) {
      if (results.length >= limit) break;

      if (chHeadingRe && chHeadingRe.test(p.normText)) {
        pushUnique({
          kind: 'chapter',
          chapterIdx: 0,
          pageIdx: p.page - 1,
          globalPage: p.page,
          chapterTitle: `Глава ${parsed.chapterNum} · Стр. ${p.page}`,
          snippet: buildPdfSnippet(p.rawText, String(parsed.chapterNum)),
          score: 910,
        });
        continue;
      }

      if (parsed.verseRef) {
        const { dotted, colon, dash, space } = parsed.verseRef;
        if (
          p.normText.includes(dotted) ||
          p.normText.includes(colon) ||
          p.normText.includes(dash) ||
          (parsed.verseRef.explicitVerseWord && p.normText.includes(space))
        ) {
          const hitTok = p.normText.includes(dotted)
            ? dotted
            : p.normText.includes(colon)
            ? colon
            : dash;
          pushUnique({
            kind: 'verse',
            chapterIdx: 0,
            pageIdx: p.page - 1,
            globalPage: p.page,
            chapterTitle: `Стих ${dotted} · Стр. ${p.page}`,
            snippet: buildPdfSnippet(p.rawText, hitTok),
            score: 950,
          });
          continue;
        }
      }

      if (singleVerseRe && singleVerseRe.test(p.normText)) {
        pushUnique({
          kind: 'verse',
          chapterIdx: 0,
          pageIdx: p.page - 1,
          globalPage: p.page,
          chapterTitle: `Стих ${parsed.singleVerseNum} · Стр. ${p.page}`,
          snippet: buildPdfSnippet(p.rawText, String(parsed.singleVerseNum)),
          score: 890,
        });
        continue;
      }

      if (parsed.norm.length >= 2 && p.normText.includes(parsed.norm)) {
        pushUnique({
          kind: 'text',
          chapterIdx: 0,
          pageIdx: p.page - 1,
          globalPage: p.page,
          chapterTitle: `Стр. ${p.page} из ${totalPages}`,
          snippet: buildPdfSnippet(p.rawText, parsed.norm),
          score: 650,
        });
        continue;
      }

      if (
        significantTokens.length >= 2 &&
        significantTokens.every((t) => p.normText.includes(t))
      ) {
        pushUnique({
          kind: 'text',
          chapterIdx: 0,
          pageIdx: p.page - 1,
          globalPage: p.page,
          chapterTitle: `Стр. ${p.page} из ${totalPages}`,
          snippet: buildPdfSnippet(p.rawText, significantTokens[0]),
          score: 520,
        });
      }
    }
  }

  results.sort((a, b) => b.score - a.score || a.globalPage - b.globalPage);
  return results.slice(0, limit);
}
