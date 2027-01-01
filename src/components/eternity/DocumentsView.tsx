import { useEffect, useRef, useState } from 'react';
import { Download, Eye, FileText, Heart, Maximize2, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { blobGet, formatBytes } from '../../lib/eternityStore';
import { favKey, isFavorited } from '../../lib/favorites';
import { extractPdfTextLocally } from '../../lib/pdfClient';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import type { DocumentItem } from '../../types/eternity';

interface DocumentsViewProps {
  highlightId?: string | null;
  onNotify: (msg: string) => void;
}

export function DocumentsView({ highlightId, onNotify }: DocumentsViewProps) {
  const { documents, addDocumentFile, updateDocumentText, deleteDocument, bookmarks, toggleBookmark } = useEternity();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Священные тексты и PDF');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [pdfFullscreen, setPdfFullscreen] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!highlightId) return;
    const found = documents.find((d) => d.id === highlightId);
    if (found) setPreviewDoc(found);
  }, [highlightId, documents]);

  useEffect(() => {
    let active = true;
    if (previewDoc && previewDoc.hasLocalBlob) {
      void blobGet(`doc:${previewDoc.id}`).then((blob) => {
        if (!active || !blob) return;
        setPreviewBlob(blob);
      });
    } else {
      setPreviewBlob(null);
    }
    return () => {
      active = false;
    };
  }, [previewDoc]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      onNotify('Выберите PDF или другой документ.');
      return;
    }
    setSaving(true);
    try {
      const saved = await addDocumentFile(selectedFile, title, category, description);
      if (!saved) {
        onNotify('Документ пропущен (дубликат).');
        return;
      }
      setSelectedFile(null);
      setTitle('');
      setDescription('');
      if (fileRef.current) fileRef.current.value = '';
      setModalOpen(false);
      setPreviewDoc(saved);
      onNotify(`Документ «${saved.title}» сохранён офлайн.`);
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (item: DocumentItem) => {
    const blob = await blobGet(`doc:${item.id}`);
    if (!blob) {
      onNotify('Файл не найден в локальной памяти устройства.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExtractPdf = async (item: DocumentItem) => {
    setExtracting(true);
    setExtractProgress('Открытие PDF…');
    try {
      const blob = await blobGet(`doc:${item.id}`);
      if (!blob) {
        onNotify('Файл не найден локально.');
        return;
      }
      const { text, numPages } = await extractPdfTextLocally(blob, (p, total) => {
        setExtractProgress(`Стр. ${p}/${total}…`);
      });
      if (!text.trim()) {
        onNotify(`В этом PDF (${numPages} стр.) нет текстового слоя — читайте его прямо в просмотрщике выше.`);
        return;
      }
      await updateDocumentText(item.id, text);
      setPreviewDoc((prev) => (prev && prev.id === item.id ? { ...prev, extractedText: text } : prev));
      onNotify(`Текст документа извлечён (${numPages} стр.) и добавлен в офлайн-поиск.`);
    } catch {
      onNotify('Не удалось извлечь текст из PDF.');
    } finally {
      setExtracting(false);
      setExtractProgress('');
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-rule pb-8">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.18em] text-saffron font-medium">
            Личный архив файлов · Офлайн-хранилище
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-tight">
            Документы и PDF
          </h1>
          <p className="text-base text-graphite leading-relaxed prose-measure">
            Загружайте PDF, текстовые заметки, конспекты лекций, DOC/DOCX и любые учебные материалы.
            Файлы остаются на вашем устройстве и открываются без интернета.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" />
          Добавить документ
        </button>
      </section>

      {documents.length === 0 ? (
        <div className="py-16 text-center space-y-4 border border-dashed border-rule rounded-xl bg-sheet/60">
          <FileText className="w-10 h-10 text-saffron mx-auto" />
          <div className="space-y-1">
            <p className="font-display text-2xl text-ink">Документы ещё не загружены</p>
            <p className="text-sm text-graphite max-w-md mx-auto">
              Добавьте PDF-книгу, статью, расписание храма или личные заметки — они будут доступны всегда, даже без сети.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Загрузить первый PDF
          </button>
        </div>
      ) : (
        <div className="divide-y divide-rule border border-rule rounded-xl bg-sheet overflow-hidden">
          {documents.map((item) => {
            const highlighted = highlightId === item.id;
            return (
              <article
                key={item.id}
                className={`p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  highlighted ? 'bg-sand/70' : 'hover:bg-paper/60'
                }`}
              >
                <div className="flex items-start gap-4 min-w-0">
                  <span className="w-11 h-11 rounded-lg bg-sand text-saffron inline-flex items-center justify-center shrink-0 font-mono-tabular text-xs font-semibold">
                    {item.fileFormat.slice(0, 4)}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-graphite">
                      {item.category} · <span className="font-mono-tabular">{formatBytes(item.fileSizeBytes)}</span> · {item.addedAtLabel}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-ink truncate">
                      {item.title}
                    </h2>
                    <p className="text-sm text-graphite line-clamp-2">{item.description}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(item)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Открыть
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownload(item)}
                    aria-label={`Скачать ${item.fileName}`}
                    className="p-2 bg-sand text-ink hover:bg-rule rounded-lg cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={isFavorited(bookmarks, 'doc', item.id) ? 'Убрать из избранного' : 'В избранное'}
                    onClick={() => {
                      const liked = isFavorited(bookmarks, 'doc', item.id);
                      void toggleBookmark(favKey('doc', item.id));
                      onNotify(liked ? 'Документ убран из избранного.' : 'Документ добавлен в избранное.');
                    }}
                    className={`p-2 rounded-lg cursor-pointer ${
                      isFavorited(bookmarks, 'doc', item.id)
                        ? 'text-maroon bg-sand'
                        : 'text-graphite hover:text-maroon hover:bg-sand'
                    }`}
                  >
                    <Heart
                      className="w-4 h-4"
                      fill={isFavorited(bookmarks, 'doc', item.id) ? 'currentColor' : 'none'}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void deleteDocument(item.id);
                      if (previewDoc?.id === item.id) setPreviewDoc(null);
                      onNotify('Документ удалён.');
                    }}
                    aria-label={`Удалить ${item.title}`}
                    className="p-2 text-graphite hover:text-maroon hover:bg-sand rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full-Screen Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[100] bg-sheet flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          role="dialog"
          aria-modal="true"
          aria-label={previewDoc.title}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-rule px-4 py-3 bg-sheet shrink-0">
            <div className="min-w-0">
              <p className="text-[11px] text-graphite font-mono-tabular truncate">
                {previewDoc.fileFormat} · {formatBytes(previewDoc.fileSizeBytes)} · {previewDoc.fileName}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-ink truncate">
                {previewDoc.title}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {previewDoc.fileFormat === 'PDF' && previewBlob && (
                <button
                  type="button"
                  onClick={() => setPdfFullscreen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-saffron-solid text-on-accent hover:bg-saffron-hover rounded-lg cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  Как книгу
                </button>
              )}
              {previewDoc.fileFormat === 'PDF' && (
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => void handleExtractPdf(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sand text-saffron hover:bg-rule rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {extracting ? extractProgress || 'Извлечение…' : 'Извлечь текст'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleDownload(previewDoc)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sand text-ink hover:bg-rule rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Скачать
              </button>
              <button
                type="button"
                aria-label="Закрыть просмотр"
                onClick={() => {
                  setPdfFullscreen(false);
                  setPreviewDoc(null);
                }}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-sand text-ink hover:bg-rule cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4">
            {previewDoc.fileFormat === 'PDF' && previewBlob && (
              <PdfCanvasViewer
                blob={previewBlob}
                title={previewDoc.title}
                fileName={previewDoc.fileName}
                fullscreen={pdfFullscreen}
                onFullscreenChange={setPdfFullscreen}
              />
            )}

            {previewDoc.extractedText ? (
              <div className="max-w-3xl mx-auto space-y-2">
                <p className="text-xs uppercase tracking-[0.12em] text-saffron font-medium">
                  Текст документа (доступен в поиске)
                </p>
                <pre className="whitespace-pre-wrap text-base leading-relaxed text-ink font-sans bg-paper border border-rule rounded-xl p-4 sm:p-6">
                  {previewDoc.extractedText}
                </pre>
              </div>
            ) : previewDoc.fileFormat !== 'PDF' ? (
              <div className="py-14 text-center text-sm text-graphite space-y-3">
                <p>Предпросмотр текста для формата {previewDoc.fileFormat} недоступен — скачайте файл на устройство.</p>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-semibold text-ink">Загрузить документ</h2>
                <p className="text-xs text-graphite mt-1">PDF, TXT, MD, HTML, DOC/DOCX и любые другие файлы.</p>
              </div>
              <button
                type="button"
                aria-label="Закрыть окно"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleUpload(e)} className="space-y-4">
              <input
                ref={fileRef}
                type="file"
                required
                accept=".pdf,.txt,.md,.html,.htm,.doc,.docx,.rtf,.fb2,.epub,*/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                  if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '));
                }}
                className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron hover:file:bg-rule"
              />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название документа"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Категория (например: Конспекты, ББТ, Письма)"
                className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Краткое описание для быстрого поиска"
                className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg resize-none"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-sm text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Сохранение…' : 'Сохранить документ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
