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
