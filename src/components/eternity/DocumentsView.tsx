import { useEffect, useRef, useState } from 'react';
import { Download, Eye, FileText, Heart, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { blobGet, formatBytes } from '../../lib/eternityStore';
import { favKey, isFavorited } from '../../lib/favorites';
import type { DocumentItem } from '../../types/eternity';

interface DocumentsViewProps {
  highlightId?: string | null;
  onNotify: (msg: string) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!highlightId) return;
    const found = documents.find((d) => d.id === highlightId);
    if (found) setPreviewDoc(found);
  }, [highlightId, documents]);

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (previewDoc && previewDoc.hasLocalBlob) {
      void blobGet(`doc:${previewDoc.id}`).then((blob) => {
        if (!active || !blob) return;
        objUrl = URL.createObjectURL(blob);
        setPreviewUrl(objUrl);
      });
    } else {
      setPreviewUrl(null);
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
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
    try {
      const blob = await blobGet(`doc:${item.id}`);
      if (!blob) {
        onNotify('Файл не найден локально.');
        return;
      }
      if (blob.size > 10 * 1024 * 1024) {
        onNotify('Файл превышает 10 МБ — откройте его напрямую в просмотрщике.');
        return;
      }
      const base64Data = await blobToBase64(blob);
      const res = await fetch('/api/eternity/extract-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Data,
          mimeType: blob.type || item.mimeType || 'application/pdf',
          fileName: item.fileName,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        onNotify(data.error || 'Не удалось извлечь текст.');
        return;
      }
      await updateDocumentText(item.id, data.text);
      setPreviewDoc((prev) => (prev && prev.id === item.id ? { ...prev, extractedText: data.text } : prev));
      onNotify('Текст документа извлечён и добавлен в офлайн-поиск.');
    } catch {
      onNotify('Для распознавания текста PDF нужно подключение к сети.');
    } finally {
      setExtracting(false);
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

                <div className="flex items-center gap-2 shrink-0 pl-[60px] sm:pl-0">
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

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl max-h-[90vh] rounded-xl bg-sheet border border-rule p-5 sm:p-6 shadow-2xl flex flex-col gap-4 overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-rule pb-3">
              <div className="min-w-0">
                <p className="text-xs text-graphite font-mono-tabular">
                  {previewDoc.fileFormat} · {formatBytes(previewDoc.fileSizeBytes)} · {previewDoc.fileName}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink truncate">
                  {previewDoc.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewDoc.fileFormat === 'PDF' && (
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() => void handleExtractPdf(previewDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sand text-saffron hover:bg-rule rounded-lg disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {extracting ? 'Распознавание…' : 'Извлечь текст'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDownload(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-saffron-solid text-on-accent hover:bg-saffron-hover rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Скачать
                </button>
                <button
                  type="button"
                  aria-label="Закрыть просмотр"
                  onClick={() => setPreviewDoc(null)}
                  className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-graphite hover:bg-sand cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4">
              {previewDoc.fileFormat === 'PDF' && previewUrl && (
                <iframe
                  title={previewDoc.title}
                  src={previewUrl}
                  className="w-full h-[62vh] rounded-lg border border-rule bg-paper"
                />
              )}

              {previewDoc.extractedText ? (
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-saffron font-medium">
                    Текст документа (доступен в поиске)
                  </p>
                  <pre className="whitespace-pre-wrap text-sm leading-relaxed text-ink font-sans bg-paper border border-rule rounded-lg p-5">
                    {previewDoc.extractedText}
                  </pre>
                </div>
              ) : previewDoc.fileFormat !== 'PDF' ? (
                <div className="py-10 text-center text-sm text-graphite space-y-3">
                  <p>Предпросмотр текста для формата {previewDoc.fileFormat} недоступен — скачайте файл на устройство.</p>
                </div>
              ) : null}
            </div>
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
