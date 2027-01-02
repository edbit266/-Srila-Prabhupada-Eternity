import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function extractApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Не удалось авторизовать запрос к Gemini API. Проверьте GEMINI_API_KEY в Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Превышен лимит запросов. Попробуйте чуть позже.',
    };
  }
  return {
    status: 500,
    message: 'Ошибка при обработке сетевого запроса. Попробуйте снова.',
  };
}

const app = express();
app.use(express.json({ limit: '16mb' }));

const SERVER_STARTED_AT = new Date().toISOString();

function readAppVersionInfo(): { buildId: string; updatedAt: string } {
  const versionPath = path.resolve(__dirname, 'dist', 'version.json');
  try {
    if (fs.existsSync(versionPath)) {
      const raw = JSON.parse(fs.readFileSync(versionPath, 'utf-8')) as {
        buildId?: unknown;
        updatedAt?: unknown;
      };
      if (typeof raw.buildId === 'string' && raw.buildId.trim().length > 0) {
        return {
          buildId: raw.buildId.trim(),
          updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : SERVER_STARTED_AT,
        };
      }
    }
  } catch {
    // ignore read error and fall back below
  }
  return {
    buildId: process.env.APP_BUILD_ID || 'dev',
    updatedAt: SERVER_STARTED_AT,
  };
}

app.get('/api/app/version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.json(readAppVersionInfo());
});

app.post('/api/eternity/search', async (req, res) => {
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const internalSummary =
      typeof req.body?.internalSummary === 'string' ? req.body.internalSummary.trim().slice(0, 1500) : '';

    if (!query || query.length > 500) {
      res.status(400).json({ error: 'Введите корректный поисковый запрос (до 500 символов).' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Ключ GEMINI_API_KEY не задан. Проверьте панель Settings > Secrets.',
      });
      return;
    }

    const prompt = [
      `Запрос пользователя в приложении «Шрила Прабхупада Вечность»: "${query}".`,
      internalSummary ? `Что уже найдено в локальной базе:\n${internalSummary}\n` : '',
      'Найди достоверную информацию, ссылки на официальные архивы книг, лекций Шрилы Прабхупады, киртанов, священных мантр, материалов о Лакшми-Нараяне или истории ИСККОН. Дай уважительный, ясный, структурированный ответ на русском языке (3–6 коротких абзацев).',
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction:
        'Ты — бережный архивариус библиотеки «Шрила Прабхупада Вечность». Отвечай ясно, уважительно, точно и на русском языке, опираясь на найденные проверенные источники (vanipedia.org, prabhupadavani.org, vedabase.io, archive.org, iskcon.org и др.).',
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const answer = (interaction.output_text ?? '').trim();
    const seen = new Set<string>();
    const sources: Array<{ url: string; title: string }> = [];

    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
                seen.add(ann.url);
                sources.push({
                  url: ann.url,
                  title: ann.title || ann.url,
                });
              }
            }
          }
        }
      }
    }

    res.json({ answer, sources: sources.slice(0, 8) });
  } catch (err) {
    const parsed = extractApiError(err);
    console.error('[POST /api/eternity/search]', err);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

app.post('/api/eternity/extract-pdf', async (req, res) => {
  try {
    const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'application/pdf';
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.slice(0, 140) : 'document.pdf';

    if (!base64Data) {
      res.status(400).json({ error: 'Файл не передан.' });
      return;
    }

    if (base64Data.length > 14_000_000) {
      res.status(400).json({ error: 'Файл слишком большой для автоизвлечения текста (лимит ~10 МБ).' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Ключ GEMINI_API_KEY не задан. Проверьте панель Settings > Secrets.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: [
        { type: 'document', mime_type: mimeType, data: base64Data },
        {
          type: 'text',
          text: `Извлеки читаемый текст из документа "${fileName}" для офлайн-библиотеки. Сохрани заголовки и структуру абзацев.`,
        },
      ],
      store: false,
    });

    const text = (interaction.output_text ?? '').trim();
    if (!text) {
      res.status(422).json({ error: 'Не удалось извлечь текст из этого PDF.' });
      return;
    }
    res.json({ text });
  } catch (err) {
    const parsed = extractApiError(err);
    console.error('[POST /api/eternity/extract-pdf]', err);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

// ── Telegram Public Link Inspector & Media Download Proxy (SSRF-Hardened) ──

const TELEGRAM_CHANNEL_RE = /^[a-zA-Z0-9_]{3,64}$/;
const TELEGRAM_MSG_ID_RE = /^\d{1,12}$/;
const AUDIO_EXT_RE = /\.(mp3|m4a|wav|ogg|flac|opus|aac)(\?.*)?$/i;
const BOOK_EXT_RE = /\.(pdf|fb2|epub|txt|md|html|htm|doc|docx|rtf|djvu)(\?.*)?$/i;
const MAX_TELEGRAM_DOWNLOAD_BYTES = 120 * 1024 * 1024; // 120 MB safety cap
const MAX_TELEGRAM_HTML_BYTES = 2_500_000;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function isAllowedTelegramMediaUrl(rawUrl: string): URL | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    const host = u.hostname.toLowerCase();
    // Reject IP literals (IPv4/IPv6) and loopback/private addresses
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':') || host === 'localhost') {
      return null;
    }
    const allowed =
      host === 't.me' ||
      host === 'telegram.me' ||
      host === 'telegram.org' ||
      host.endsWith('.telegram.org') ||
      host === 'telesco.pe' ||
      host.endsWith('.telesco.pe') ||
      host === 'telegram-cdn.org' ||
      host.endsWith('.telegram-cdn.org');
    return allowed ? u : null;
  } catch {
    return null;
  }
}

function parseTelegramReference(rawInput: string): { channel: string; messageId?: string } | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // @channel_name
  if (trimmed.startsWith('@')) {
    const ch = trimmed.slice(1).split(/[/?#]/)[0];
    return TELEGRAM_CHANNEL_RE.test(ch) ? { channel: ch } : null;
  }

  // bare channel handle
  if (TELEGRAM_CHANNEL_RE.test(trimmed)) {
    return { channel: trimmed };
  }

  // tg://resolve?domain=...&post=...
  if (/^tg:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const ch = (u.searchParams.get('domain') || '').trim();
      const post = (u.searchParams.get('post') || '').trim();
      if (!TELEGRAM_CHANNEL_RE.test(ch)) return null;
      return TELEGRAM_MSG_ID_RE.test(post) ? { channel: ch, messageId: post } : { channel: ch };
    } catch {
      return null;
    }
  }

  // https://t.me/... or t.me/...
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();
    if (host !== 't.me' && host !== 'telegram.me' && host !== 'www.t.me') return null;

    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return null;

    // Skip private invite hashes (+xxx or joinchat/xxx)
    if (parts[0].startsWith('+') || parts[0].toLowerCase() === 'joinchat') return null;

    let channel = parts[0];
    let messageId: string | undefined;

    if (channel.toLowerCase() === 's' && parts[1]) {
      channel = parts[1];
      if (parts[2] && TELEGRAM_MSG_ID_RE.test(parts[2])) messageId = parts[2];
    } else if (parts[1] && TELEGRAM_MSG_ID_RE.test(parts[1])) {
      messageId = parts[1];
    }

    if (!TELEGRAM_CHANNEL_RE.test(channel)) return null;
    return { channel, messageId };
  } catch {
    return null;
  }
}

interface ParsedTelegramItem {
  id: string;
  postId: string;
  postUrl: string;
  kind: 'audio' | 'document';
  title: string;
  performer: string;
  duration?: string;
  sizeLabel?: string;
  fileName: string;
  mimeType: string;
  downloadUrl?: string;
  dateLabel?: string;
}

function guessMimeFromName(name: string, kind: 'audio' | 'document'): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.fb2')) return 'application/x-fictionbook+xml';
  if (lower.endsWith('.epub')) return 'application/epub+zip';
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.md')) return 'text/markdown';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return kind === 'audio' ? 'audio/mpeg' : 'application/octet-stream';
}

function parseTelegramHtml(
  html: string,
  channel: string,
  requestedKind: 'audio' | 'books'
): { channelTitle: string; items: ParsedTelegramItem[]; nextBefore: number | null; isPrivateOrEmpty: boolean } {
  const titleMatch =
    html.match(/class="tgme_channel_info_header_title"[^>]*>([\s\S]*?)<\/div>/i) ||
    html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  const channelTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s*[–—-]\s*Telegram$/i, '').trim() : `@${channel}`;

  const items: ParsedTelegramItem[] = [];
  const seenIds = new Set<string>();
  let minPostNum: number | null = null;

  // Split by data-post="channel/123"
  const postSplit = html.split(/(?=<div[^>]*class="[^"]*tgme_widget_message\s)/i);
  for (const block of postSplit) {
    const postMatch = block.match(/data-post="([a-zA-Z0-9_]{3,64}\/\d{1,12})"/i);
    if (!postMatch) continue;
    const postId = postMatch[1];
    const numMatch = postId.match(/\/(\d+)$/);
    const postNum = numMatch ? Number(numMatch[1]) : null;
    if (postNum && (minPostNum === null || postNum < minPostNum)) {
      minPostNum = postNum;
    }

    const postUrl = `https://t.me/${postId}`;
    const timeMatch = block.match(/<time[^>]*datetime="([^"]+)"[^>]*>([\s\S]*?)<\/time>/i);
    const dateLabel = timeMatch ? decodeHtmlEntities(timeMatch[2]) : undefined;

    // 1. Check for embedded audio / voice tags with direct src
    const audioTagRegex = /<(?:audio|voice)[^>]+src="([^"]+)"[^>]*>/gi;
    let audioTagMatch: RegExpExecArray | null;
    const directAudioUrls: string[] = [];
    while ((audioTagMatch = audioTagRegex.exec(block)) !== null) {
      const candidate = decodeHtmlEntities(audioTagMatch[1]);
      if (isAllowedTelegramMediaUrl(candidate)) {
        directAudioUrls.push(candidate);
      }
    }

    // Check for telegram audio widget metadata
    const audioTitleMatch = block.match(/class="[^"]*tgme_widget_message_audio_title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const audioPerformerMatch = block.match(/class="[^"]*tgme_widget_message_audio_performer[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const audioDurationMatch = block.match(/class="[^"]*tgme_widget_message_audio_duration[^"]*"[^>]*>([\s\S]*?)<\/div>/i);

    if (audioTitleMatch || directAudioUrls.length > 0) {
      const rawTitle = audioTitleMatch ? decodeHtmlEntities(audioTitleMatch[1]) : `Аудиозапись #${postNum ?? items.length + 1}`;
      const performer = audioPerformerMatch ? decodeHtmlEntities(audioPerformerMatch[1]) : channelTitle;
      const duration = audioDurationMatch ? decodeHtmlEntities(audioDurationMatch[1]) : undefined;
      const dlUrl = directAudioUrls[0];
      const safeExt = dlUrl && AUDIO_EXT_RE.test(dlUrl) ? (dlUrl.match(AUDIO_EXT_RE)?.[1] || 'mp3') : 'mp3';
      const fileName = AUDIO_EXT_RE.test(rawTitle) ? rawTitle : `${rawTitle}.${safeExt}`;
      const id = `tg-audio-${postId}`;
      if (requestedKind === 'audio' && !seenIds.has(id)) {
        seenIds.add(id);
        items.push({
          id,
          postId,
          postUrl,
          kind: 'audio',
          title: rawTitle,
          performer,
          duration,
          fileName,
          mimeType: guessMimeFromName(fileName, 'audio'),
          downloadUrl: dlUrl,
          dateLabel,
        });
      }
    }

    // 2. Check for message documents (can be MP3 audio files OR PDF/FB2/TXT/DOC books)
    const docMatches = block.split(/(?=class="[^"]*tgme_widget_message_document_wrap)/i).slice(1);
    docMatches.forEach((docBlock, idx) => {
      const docTitleMatch = docBlock.match(/class="[^"]*tgme_widget_message_document_title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const docExtraMatch = docBlock.match(/class="[^"]*tgme_widget_message_document_extra[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const docHrefMatch = docBlock.match(/<a[^>]+href="(https:\/\/[^"]+)"/i);

      const rawName = docTitleMatch ? decodeHtmlEntities(docTitleMatch[1]) : '';
      if (!rawName) return;

      const sizeLabel = docExtraMatch ? decodeHtmlEntities(docExtraMatch[1]) : undefined;
      const candidateHref = docHrefMatch ? decodeHtmlEntities(docHrefMatch[1]) : '';
      const validDirectUrl =
        candidateHref &&
        isAllowedTelegramMediaUrl(candidateHref) &&
        !/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\/[a-zA-Z0-9_]+\/\d+(?:\?|$)/i.test(candidateHref)
          ? candidateHref
          : undefined;

      const isAudioDoc = AUDIO_EXT_RE.test(rawName);
      const isBookDoc = BOOK_EXT_RE.test(rawName);

      if (requestedKind === 'audio' && isAudioDoc) {
        const id = `tg-doc-audio-${postId}-${idx}`;
        if (!seenIds.has(id)) {
          seenIds.add(id);
          items.push({
            id,
            postId,
            postUrl,
            kind: 'audio',
            title: rawName.replace(/\.[a-z0-9]{2,5}$/i, ''),
            performer: channelTitle,
            sizeLabel,
            fileName: rawName,
            mimeType: guessMimeFromName(rawName, 'audio'),
            downloadUrl: validDirectUrl,
            dateLabel,
          });
        }
      } else if (requestedKind === 'books' && (isBookDoc || !isAudioDoc)) {
        const id = `tg-doc-book-${postId}-${idx}`;
        if (!seenIds.has(id)) {
          seenIds.add(id);
          items.push({
            id,
            postId,
            postUrl,
            kind: 'document',
            title: rawName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' '),
            performer: channelTitle,
            sizeLabel,
            fileName: rawName,
            mimeType: guessMimeFromName(rawName, 'document'),
            downloadUrl: validDirectUrl,
            dateLabel,
          });
        }
      }
    });

    // 3. Also look for direct download links inside message text (e.g. direct .mp3 / .pdf links on Telegram CDN)
    const linkRe = /<a[^>]+href="(https:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let linkMatch: RegExpExecArray | null;
    while ((linkMatch = linkRe.exec(block)) !== null) {
      const href = decodeHtmlEntities(linkMatch[1]);
      if (!isAllowedTelegramMediaUrl(href)) continue;
      if (requestedKind === 'audio' && AUDIO_EXT_RE.test(href)) {
        const label = decodeHtmlEntities(linkMatch[2]) || path.basename(new URL(href).pathname) || 'Аудиофайл.mp3';
        const id = `tg-link-audio-${postId}-${href.slice(-12)}`;
        if (!seenIds.has(id)) {
          seenIds.add(id);
          items.push({
            id,
            postId,
            postUrl,
            kind: 'audio',
            title: label.replace(/\.[a-z0-9]{2,5}$/i, ''),
            performer: channelTitle,
            fileName: AUDIO_EXT_RE.test(label) ? label : `${label}.mp3`,
            mimeType: guessMimeFromName(href, 'audio'),
            downloadUrl: href,
            dateLabel,
          });
        }
      } else if (requestedKind === 'books' && BOOK_EXT_RE.test(href)) {
        const label = decodeHtmlEntities(linkMatch[2]) || path.basename(new URL(href).pathname) || 'Книга.pdf';
        const id = `tg-link-book-${postId}-${href.slice(-12)}`;
        if (!seenIds.has(id)) {
          seenIds.add(id);
          items.push({
            id,
            postId,
            postUrl,
            kind: 'document',
            title: label.replace(/\.[a-z0-9]{2,5}$/i, ''),
            performer: channelTitle,
            fileName: BOOK_EXT_RE.test(label) ? label : `${label}.pdf`,
            mimeType: guessMimeFromName(href, 'document'),
            downloadUrl: href,
            dateLabel,
          });
        }
      }
    }
  }

  const hasMessages = /tgme_widget_message\s/i.test(html);
  return {
    channelTitle,
    items: items.reverse(), // newest first
    nextBefore: minPostNum && minPostNum > 1 ? minPostNum : null,
    isPrivateOrEmpty: !hasMessages,
  };
}

app.post('/api/telegram/inspect', async (req, res) => {
  try {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const kind: 'audio' | 'books' = req.body?.kind === 'books' ? 'books' : 'audio';
    const beforeNum =
      typeof req.body?.before === 'number' && Number.isInteger(req.body.before) && req.body.before > 0
        ? req.body.before
        : undefined;

    if (!rawUrl || rawUrl.length > 400) {
      res.status(400).json({ error: 'Укажите корректную ссылку на Telegram-канал или сообщение.' });
      return;
    }

    const parsed = parseTelegramReference(rawUrl);
    if (!parsed) {
      res.status(400).json({
        error: 'Поддерживаются ссылки на открытые каналы Telegram, например: https://t.me/имя_канала или @имя_канала.',
      });
      return;
    }

    const targetUrl = parsed.messageId
      ? `https://t.me/${parsed.channel}/${parsed.messageId}?embed=1&mode=tme`
      : `https://t.me/s/${parsed.channel}${beforeNum ? `?before=${beforeNum}` : ''}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let response: Response;
    try {
      response = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
        },
        redirect: 'follow',
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      res.status(502).json({
        error: 'Не удалось открыть страницу Telegram. Проверьте ссылку или откройте канал прямо в приложении Telegram.',
      });
      return;
    }

    const rawText = await response.text();
    const html = rawText.length > MAX_TELEGRAM_HTML_BYTES ? rawText.slice(0, MAX_TELEGRAM_HTML_BYTES) : rawText;
    const result = parseTelegramHtml(html, parsed.channel, kind);

    res.json({
      channel: parsed.channel,
      channelUrl: `https://t.me/${parsed.channel}`,
      tgDeepLink: parsed.messageId
        ? `tg://resolve?domain=${parsed.channel}&post=${parsed.messageId}`
        : `tg://resolve?domain=${parsed.channel}`,
      channelTitle: result.channelTitle,
      items: result.items,
      nextBefore: parsed.messageId ? null : result.nextBefore,
      isPrivateOrEmpty: result.isPrivateOrEmpty,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    console.error('[POST /api/telegram/inspect]', err);
    res.status(isAbort ? 504 : 500).json({
      error: isAbort
        ? 'Telegram не ответил вовремя. Попробуйте ещё раз или откройте ссылку в приложении Telegram.'
        : 'Не удалось прочитать Telegram-ссылку. Попробуйте снова.',
    });
  }
});

app.post('/api/telegram/check-latest', async (req, res) => {
  try {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl || rawUrl.length > 400) {
      res.status(400).json({ error: 'Некорректная ссылка Telegram.' });
      return;
    }

    const parsed = parseTelegramReference(rawUrl);
    if (!parsed) {
      res.status(400).json({
        error: 'Автопроверка сообщений доступна для открытых групп и каналов (например, https://t.me/имя или @имя).',
      });
      return;
    }

    const targetUrl = `https://t.me/s/${parsed.channel}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let response: Response;
    try {
      response = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
        },
        redirect: 'follow',
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      res.status(502).json({ error: 'Не удалось проверить обновления группы.' });
      return;
    }

    const rawText = await response.text();
    const html = rawText.length > MAX_TELEGRAM_HTML_BYTES ? rawText.slice(0, MAX_TELEGRAM_HTML_BYTES) : rawText;

    const titleMatch =
      html.match(/class="tgme_channel_info_header_title"[^>]*>([\s\S]*?)<\/div>/i) ||
      html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const channelTitle = titleMatch
      ? decodeHtmlEntities(titleMatch[1]).replace(/\s*[–—-]\s*Telegram$/i, '').trim()
      : `@${parsed.channel}`;

    const recentMessages: Array<{
      postId: string;
      postNum: number;
      postUrl: string;
      text: string;
      dateLabel?: string;
    }> = [];

    const postSplit = html.split(/(?=<div[^>]*class="[^"]*tgme_widget_message\s)/i);
    for (const block of postSplit) {
      const postMatch = block.match(/data-post="([a-zA-Z0-9_]{3,64}\/\d{1,12})"/i);
      if (!postMatch) continue;
      const postId = postMatch[1];
      const numMatch = postId.match(/\/(\d+)$/);
      const postNum = numMatch ? Number(numMatch[1]) : 0;
      if (!postNum) continue;

      const textMatch = block.match(/class="[^"]*tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const audioTitleMatch = block.match(/class="[^"]*tgme_widget_message_audio_title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const docTitleMatch = block.match(/class="[^"]*tgme_widget_message_document_title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const timeMatch = block.match(/<time[^>]*datetime="([^"]+)"[^>]*>([\s\S]*?)<\/time>/i);

      let preview = '';
      if (textMatch) {
        preview = decodeHtmlEntities(textMatch[1]).slice(0, 160);
      } else if (audioTitleMatch) {
        preview = `Аудио: ${decodeHtmlEntities(audioTitleMatch[1]).slice(0, 130)}`;
      } else if (docTitleMatch) {
        preview = `Файл: ${decodeHtmlEntities(docTitleMatch[1]).slice(0, 130)}`;
      } else {
        preview = 'Новое сообщение или медиафайл';
      }

      recentMessages.push({
        postId,
        postNum,
        postUrl: `https://t.me/${postId}`,
        text: preview,
        dateLabel: timeMatch ? decodeHtmlEntities(timeMatch[2]) : undefined,
      });
    }

    recentMessages.sort((a, b) => b.postNum - a.postNum);
    const latest = recentMessages[0] ?? null;

    res.json({
      channel: parsed.channel,
      channelTitle,
      channelUrl: `https://t.me/${parsed.channel}`,
      isPrivateOrEmpty: recentMessages.length === 0,
      latest,
      recentMessages: recentMessages.slice(0, 6),
    });
  } catch (err) {
    console.error('[POST /api/telegram/check-latest]', err);
    res.status(500).json({ error: 'Не удалось получить последние сообщения Telegram.' });
  }
});

function computeUtcOffsetHours(timezone: string | undefined, longitude: number): number {
  if (timezone) {
    try {
      const now = new Date();
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      const parts = fmt.formatToParts(now);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
      const hour = get('hour') === 24 ? 0 : get('hour');
      const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
      const diffHours = (asUtc - now.getTime()) / 3600000;
      return Math.round(diffHours * 2) / 2;
    } catch {
      // fall through to longitude estimate
    }
  }
  return Math.round(longitude / 15);
}

function normalizeCountryTerm(value: string): string {
  const s = value.toLowerCase().trim().replace(/ё/g, 'е');
  const aliases: Record<string, string[]> = {
    россия: ['россия', 'рф', 'российская федерация', 'russia', 'russian federation'],
    украина: ['украина', 'укр', 'ukraine'],
    беларусь: ['беларусь', 'белоруссия', 'belarus'],
    казахстан: ['казахстан', 'kazakhstan'],
    узбекистан: ['узбекистан', 'uzbekistan'],
    индия: ['индия', 'india'],
    сша: ['сша', 'америка', 'соединенные штаты', 'usa', 'united states'],
    великобритания: ['великобритания', 'англия', 'британ', 'uk', 'united kingdom'],
    германия: ['германия', 'germany', 'deutschland'],
    франция: ['франция', 'france'],
    италия: ['италия', 'italy'],
    испания: ['испания', 'spain'],
    польша: ['польша', 'poland'],
    чехия: ['чехия', 'czech', 'czechia'],
    канада: ['канада', 'canada'],
    израиль: ['израиль', 'israel'],
    грузия: ['грузия', 'georgia'],
    армения: ['армения', 'armenia'],
    молдова: ['молдова', 'молдавия', 'moldova'],
    киргизия: ['киргизия', 'кыргызстан', 'kyrgyzstan'],
    турция: ['турция', 'turkey', 'türkiye'],
    оаэ: ['оаэ', 'эмираты', 'uae', 'united arab emirates'],
    болгария: ['болгария', 'bulgaria'],
    латвия: ['латвия', 'latvia'],
    литва: ['литва', 'lithuania'],
    эстония: ['эстония', 'estonia'],
    таиланд: ['таиланд', 'thailand'],
    португалия: ['португалия', 'portugal'],
    австрия: ['австрия', 'austria'],
    швейцария: ['швейцария', 'switzerland'],
    нидерланды: ['нидерланды', 'голландия', 'netherlands'],
  };
  for (const [canonical, list] of Object.entries(aliases)) {
    if (list.some((alias) => s === alias || (s.length >= 3 && alias.includes(s)))) {
      return canonical;
    }
  }
  return s;
}

interface OpenMeteoGeoResult {
  id?: number;
  name: string;
  country?: string;
  country_code?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  population?: number;
}

async function queryOpenMeteo(cityName: string, language: 'ru' | 'en'): Promise<OpenMeteoGeoResult[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', cityName);
  url.searchParams.set('count', '25');
  url.searchParams.set('language', language);
  url.searchParams.set('format', 'json');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url.toString(), { signal: controller.signal });
    if (!response.ok) return [];
    const data = (await response.json()) as { results?: OpenMeteoGeoResult[] };
    return Array.isArray(data.results) ? data.results : [];
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/calendar/geocode', async (req, res) => {
  try {
    let rawCity = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : '';
    let rawCountry = typeof req.query.country === 'string' ? req.query.country.trim().slice(0, 80) : '';

    // Support user entering "City, Country" directly into the city field
    if (rawCity.includes(',') && !rawCountry) {
      const parts = rawCity.split(',').map((p) => p.trim()).filter(Boolean);
      rawCity = parts[0] || '';
      rawCountry = parts.slice(1).join(' ');
    }

    // Strip any unsafe/punctuation chars that break Open-Meteo search
    const cleanCity = rawCity.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const cleanCountry = rawCountry.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();

    if (!cleanCity || cleanCity.length < 2) {
      res.status(400).json({ error: 'Введите название города (минимум 2 буквы).' });
      return;
    }

    const ruResults = await queryOpenMeteo(cleanCity, 'ru');
    let merged: OpenMeteoGeoResult[] = ruResults;

    // Fallback to English search if Russian returned nothing
    if (merged.length === 0) {
      merged = await queryOpenMeteo(cleanCity, 'en');
    }

    // If still empty and city has a hyphen/space, try the first significant word
    if (merged.length === 0 && /[\s-]/.test(cleanCity)) {
      const firstWord = cleanCity.split(/[\s-]+/).find((w) => w.length >= 3);
      if (firstWord) {
        merged = await queryOpenMeteo(firstWord, 'ru');
      }
    }

    const targetCountryNorm = cleanCountry ? normalizeCountryTerm(cleanCountry) : '';
    const targetCountryLower = cleanCountry.toLowerCase().replace(/ё/g, 'е');

    const scored = merged.map((r) => {
      const rCountryRaw = (r.country || '').toLowerCase().replace(/ё/g, 'е');
      const rCountryNorm = r.country ? normalizeCountryTerm(r.country) : '';
      const rCityLower = (r.name || '').toLowerCase().replace(/ё/g, 'е');
      const cityLower = cleanCity.toLowerCase().replace(/ё/g, 'е');

      let countryMatch = false;
      if (targetCountryLower) {
        countryMatch =
          rCountryNorm === targetCountryNorm ||
          rCountryRaw.includes(targetCountryLower) ||
          targetCountryLower.includes(rCountryRaw) && rCountryRaw.length >= 3;
      }

      const exactCity = rCityLower === cityLower ? 1 : 0;
      const startsCity = rCityLower.startsWith(cityLower) ? 1 : 0;
      const score =
        (countryMatch ? 1000 : 0) +
        exactCity * 200 +
        startsCity * 80 +
        Math.min(50, Math.log10((r.population || 1000) + 10) * 7);

      return { r, countryMatch, score };
    });

    // If user explicitly specified a country and we found matches in that country, prefer them
    const hasCountryMatches = targetCountryLower && scored.some((s) => s.countryMatch);
    const pool = hasCountryMatches ? scored.filter((s) => s.countryMatch) : scored;

    pool.sort((a, b) => b.score - a.score);

    // Deduplicate identical rounded coordinates + name
    const seen = new Set<string>();
    const results: Array<{
      city: string;
      country: string;
      admin1?: string;
      lat: number;
      lon: number;
      utcOffsetHours: number;
      timezone: string;
    }> = [];

    for (const item of pool) {
      const r = item.r;
      const key = `${r.name.toLowerCase()}|${(r.country || '').toLowerCase()}|${r.latitude.toFixed(1)}|${r.longitude.toFixed(1)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        city: r.name,
        country: r.country || cleanCountry || '',
        admin1: r.admin1 || undefined,
        lat: r.latitude,
        lon: r.longitude,
        utcOffsetHours: computeUtcOffsetHours(r.timezone, r.longitude),
        timezone: r.timezone || '',
      });
      if (results.length >= 10) break;
    }

    res.json({ results });
  } catch (err) {
    console.error('[GET /api/calendar/geocode]', err);
    res.status(500).json({ error: 'Ошибка поиска координат города.' });
  }
});

app.get('/api/telegram/download', async (req, res) => {
  try {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const requestedName = typeof req.query.filename === 'string' ? req.query.filename.trim() : 'file';

    let currentUrl = isAllowedTelegramMediaUrl(rawUrl);
    if (!currentUrl) {
      res.status(400).json({ error: 'Разрешено скачивание только с проверенных серверов Telegram.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    let response: Response | null = null;
    try {
      for (let hops = 0; hops < 4; hops += 1) {
        const resp = await fetch(currentUrl.toString(), {
          signal: controller.signal,
          redirect: 'manual',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
          },
        });
        if (resp.status >= 300 && resp.status < 400) {
          const location = resp.headers.get('location');
          if (!location) break;
          const next = isAllowedTelegramMediaUrl(new URL(location, currentUrl).toString());
          if (!next) {
            res.status(403).json({ error: 'Перенаправление на внешний неразрешённый адрес заблокировано.' });
            return;
          }
          currentUrl = next;
          continue;
        }
        response = resp;
        break;
      }
    } finally {
      clearTimeout(timer);
    }

    if (!response || !response.ok || !response.body) {
      res.status(502).json({ error: 'Не удалось скачать файл из Telegram. Сохраните его через приложение Telegram.' });
      return;
    }

    const contentLengthHeader = response.headers.get('content-length');
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
    if (Number.isFinite(contentLength) && contentLength > MAX_TELEGRAM_DOWNLOAD_BYTES) {
      res.status(413).json({ error: 'Файл больше 120 МБ — откройте его в Telegram и загрузите с телефона.' });
      return;
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    if (contentType.toLowerCase().includes('text/html')) {
      res.status(422).json({
        error: 'Telegram вернул страницу вместо файла. Откройте запись в Telegram, сохраните файл и добавьте его с телефона.',
      });
      return;
    }

    const safeFileName = requestedName
      .replace(/[/\\?%*:|"<>]/g, '_')
      .replace(/[\r\n]/g, '')
      .slice(0, 140) || 'telegram-file';

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(safeFileName)}`);
    if (contentLength > 0 && contentLength <= MAX_TELEGRAM_DOWNLOAD_BYTES) {
      res.setHeader('Content-Length', String(contentLength));
    }

    const reader = response.body.getReader();
    let streamed = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      streamed += value.byteLength;
      if (streamed > MAX_TELEGRAM_DOWNLOAD_BYTES) {
        await reader.cancel();
        if (!res.headersSent) {
          res.status(413).json({ error: 'Размер файла превысил лимит.' });
        } else {
          res.end();
        }
        return;
      }
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (err) {
    console.error('[GET /api/telegram/download]', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Ошибка загрузки файла из Telegram.' });
    } else {
      res.end();
    }
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Srila Prabhupada Eternity server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
