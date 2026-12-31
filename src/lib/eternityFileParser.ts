import type { EternityBookVolume } from '../types/eternity';

function decodeBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const bad = (utf8.match(/\uFFFD/g) || []).length;
  if (bad > 4) {
    try {
      return new TextDecoder('windows-1251').decode(bytes);
    } catch {
      return utf8;
    }
  }
  return utf8;
}

const HEADING_RE =
  /^(?:#{1,4}\s+.+|(?:Глава|Песнь|Скандха|Часть|Раздел|Том|Книга|Ади-лила|Мадхья-лила|Антья-лила|Мантра|Текст|Шлока|Chapter|Canto|Book|Part|Section|Text)\s*[\dIVXLCDMivxlcdm.:—\-–]*.*)$/i;

/**
 * Splits any plain-text/markdown/HTML/PDF-extracted book into navigable chapters
 * without dropping trailing content or capping chapter count.
 */
export function splitChapters(text: string, fallbackTitle: string): { title: string; content: string }[] {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!cleaned) return [{ title: fallbackTitle, content: 'Файл не содержит текста.' }];

  const lines = cleaned.split('\n');
  const sections: { title: string; lines: string[] }[] = [];
  let current = { title: 'Введение', lines: [] as string[] };

  for (const line of lines) {
    const t = line.trim();
    const isShortHeading = t.length > 1 && t.length <= 140 && HEADING_RE.test(t);
    if (isShortHeading && current.lines.join('\n').trim().length > 120) {
      sections.push(current);
      current = { title: t.replace(/^#{1,4}\s+/, '').slice(0, 140), lines: [] };
    } else if (isShortHeading && current.lines.join('\n').trim().length === 0) {
      current.title = t.replace(/^#{1,4}\s+/, '').slice(0, 140);
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.join('\n').trim().length > 0) sections.push(current);

  if (sections.length <= 1) {
    // Keep the ENTIRE book: split large single-block texts cleanly by paragraph boundaries
    const CHUNK_SIZE = 45000;
    if (cleaned.length <= CHUNK_SIZE) {
      return [{ title: fallbackTitle, content: cleaned }];
    }
    const out: { title: string; content: string }[] = [];
    let offset = 0;
    let idx = 1;
    while (offset < cleaned.length) {
      let end = Math.min(offset + CHUNK_SIZE, cleaned.length);
      if (end < cleaned.length) {
        const br = cleaned.lastIndexOf('\n\n', end);
        if (br > offset + 12000) {
          end = br;
        } else {
          const nl = cleaned.lastIndexOf('\n', end);
          if (nl > offset + 12000) end = nl;
        }
      }
      const chunk = cleaned.slice(offset, end).trim();
      if (chunk) {
        out.push({ title: `Часть ${idx}`, content: chunk });
        idx += 1;
      }
      offset = end;
    }
    return out.length > 0 ? out : [{ title: fallbackTitle, content: cleaned }];
  }

  return sections.map((s, idx) => ({
    title: s.title || `Раздел ${idx + 1}`,
    content: s.lines.join('\n').trim(),
  }));
}

function extractFb2SectionText(sec: Element): string {
  const blocks: string[] = [];
  for (const child of Array.from(sec.children)) {
    const tag = child.localName || child.tagName.toLowerCase();
    if (tag === 'title' || tag === 'section') continue;
    if (tag === 'poem') {
      const verses = Array.from(child.querySelectorAll('v, subtitle'))
        .map((v) => v.textContent?.replace(/\s+/g, ' ').trim() || '')
        .filter(Boolean)
        .join('\n');
      if (verses) blocks.push(verses);
    } else if (tag === 'cite' || tag === 'epigraph') {
      const cited = Array.from(child.querySelectorAll('p, v, text-author'))
        .map((p) => p.textContent?.replace(/\s+/g, ' ').trim() || '')
        .filter(Boolean)
        .join('\n');
      if (cited) blocks.push(cited);
    } else if (tag === 'subtitle') {
      const sub = child.textContent?.replace(/\s+/g, ' ').trim() || '';
      if (sub) blocks.push(sub);
    } else if (tag === 'empty-line') {
      // handled by paragraph join
    } else {
      const txt = child.textContent?.replace(/\s+/g, ' ').trim() || '';
      if (txt) blocks.push(txt);
    }
  }
  return blocks.join('\n\n').trim();
}

function getFb2Title(el: Element, fallback: string): string {
  const titleEl = Array.from(el.children).find((c) => (c.localName || c.tagName.toLowerCase()) === 'title');
  if (!titleEl) return fallback;
  const parts = Array.from(titleEl.querySelectorAll('p'))
    .map((p) => p.textContent?.replace(/\s+/g, ' ').trim() || '')
    .filter(Boolean);
  const raw = parts.join(' — ') || titleEl.textContent?.replace(/\s+/g, ' ').trim() || fallback;
  return raw.slice(0, 140);
}

/**
 * Recursively flattens nested FB2 <section> trees (e.g. Canto -> Chapter -> Verse)
 * without dropping a single chapter or paragraph.
 */
function collectFb2Chapters(
  sec: Element,
  parentPath: string[],
  out: { title: string; content: string }[]
): void {
  const ownTitle = getFb2Title(sec, '');
  const nextPath = ownTitle ? [...parentPath, ownTitle] : parentPath;
  const childSections = Array.from(sec.children).filter(
    (c) => (c.localName || c.tagName.toLowerCase()) === 'section'
  );
  const ownText = extractFb2SectionText(sec);

  if (childSections.length === 0) {
    if (ownText.length > 0) {
      const label = nextPath.slice(-2).join(' · ') || `Раздел ${out.length + 1}`;
      out.push({ title: label.slice(0, 140), content: ownText });
    }
    return;
  }

  // Keep intro text of parent section before its child chapters
  if (ownText.length > 40) {
    const label = nextPath.slice(-2).join(' · ') || `Введение ${out.length + 1}`;
    out.push({ title: label.slice(0, 140), content: ownText });
  }

  for (const child of childSections) {
    collectFb2Chapters(child, nextPath, out);
  }
}

export async function parseBookUpload(
  file: File,
  customTitle?: string,
  customAuthor?: string
): Promise<{ volume: EternityBookVolume; blob?: Blob }> {
  const id = `ubook-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const lower = file.name.toLowerCase();
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();

  if (lower.endsWith('.pdf')) {
    return {
      blob: file,
      volume: {
        id,
        order: 900,
        category: 'user',
        categoryLabel: 'Мои книги',
        volumeBadge: 'PDF',
        title: (customTitle?.trim() || baseName || 'PDF-книга').slice(0, 140),
        author: (customAuthor?.trim() || 'Загружено пользователем').slice(0, 100),
        summary: 'PDF-книга сохранена локально на устройстве и доступна для чтения офлайн.',
        chapters: [
          {
            title: 'Просмотр PDF',
            content:
              'PDF-файл открывается напрямую в читалке. Для удобного постраничного чтения и поиска по главам и стихам нажмите «Извлечь текст для поиска и страниц».',
          },
        ],
        isUserAdded: true,
        fileFormat: 'pdf',
        fileName: file.name,
        hasLocalBlob: true,
        progressPercent: 0,
        addedAtMs: Date.now(),
      },
    };
  }

  const buffer = await file.arrayBuffer();
  const raw = decodeBuffer(buffer);
  let title = customTitle?.trim() || baseName || 'Новая книга';
  let author = customAuthor?.trim() || 'Загружено пользователем';
  let fileFormat: EternityBookVolume['fileFormat'] = 'txt';
  let chapters: { title: string; content: string }[] = [];

  if (lower.endsWith('.fb2')) {
    fileFormat = 'fb2';
    const doc = new DOMParser().parseFromString(raw, 'application/xml');
    const parseError = doc.querySelector('parsererror');

    if (!parseError) {
      title = customTitle?.trim() || doc.querySelector('title-info > book-title')?.textContent?.trim() || title;
      const fn = doc.querySelector('title-info > author > first-name')?.textContent?.trim() || '';
      const ln = doc.querySelector('title-info > author > last-name')?.textContent?.trim() || '';
      author = customAuthor?.trim() || [fn, ln].filter(Boolean).join(' ') || author;

      const bodies = Array.from(doc.querySelectorAll('body')).filter(
        (b) => b.getAttribute('name') !== 'notes'
      );
      const topSections: Element[] = [];
      for (const body of bodies) {
        const direct = Array.from(body.children).filter(
          (c) => (c.localName || c.tagName.toLowerCase()) === 'section'
        );
        topSections.push(...direct);
      }

      if (topSections.length > 0) {
        const collected: { title: string; content: string }[] = [];
        for (const sec of topSections) {
          collectFb2Chapters(sec, [], collected);
        }
        chapters = collected;
      }

      if (chapters.length === 0) {
        const allP = Array.from(doc.querySelectorAll('p, v'))
          .map((p) => p.textContent?.replace(/\s+/g, ' ').trim() || '')
          .filter(Boolean)
          .join('\n\n');
        chapters = splitChapters(allP, title);
      }
    } else {
      // Fallback for slightly malformed FB2 XML files — still extract full text without truncation
      const stripped = raw
        .replace(/<binary[\s\S]*?<\/binary>/gi, '')
        .replace(/<\/(?:p|v|subtitle|title)>/gi, '\n\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
      chapters = splitChapters(stripped, title);
    }
  } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    fileFormat = 'html';
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
    title = customTitle?.trim() || doc.querySelector('title')?.textContent?.trim() || title;
    chapters = splitChapters(doc.body?.innerText || doc.body?.textContent || '', title);
  } else if (lower.endsWith('.md')) {
    fileFormat = 'md';
    chapters = splitChapters(raw, title);
  } else {
    fileFormat = 'txt';
    chapters = splitChapters(raw, title);
  }

  const excerpt = (chapters[0]?.content || '').replace(/\s+/g, ' ').trim().slice(0, 220);

  return {
    volume: {
      id,
      order: 900,
      category: 'user',
      categoryLabel: 'Мои книги',
      volumeBadge: fileFormat.toUpperCase(),
      title: title.slice(0, 140),
      author: author.slice(0, 100),
      summary: excerpt || 'Книга добавлена вручную и доступна полностью офлайн.',
      chapters,
      isUserAdded: true,
      fileFormat,
      fileName: file.name,
      hasLocalBlob: false,
      progressPercent: 0,
      addedAtMs: Date.now(),
    },
  };
}
