import { AlertTriangle, FileCheck2, RefreshCw, SkipForward } from 'lucide-react';
import { formatBytes } from '../../lib/eternityStore';
import type { DuplicateDecision, DuplicatePromptState } from '../../lib/duplicateCheck';

interface DuplicatePromptModalProps {
  prompt: DuplicatePromptState | null;
  onResolve: (decision: DuplicateDecision) => void;
}

export function DuplicatePromptModal({ prompt, onResolve }: DuplicatePromptModalProps) {
  if (!prompt) return null;

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Найден дубликат файла"
    >
      <div className="w-full max-w-md rounded-2xl bg-sheet border border-rule p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-sand text-saffron inline-flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-saffron">
              Найден дубликат · {prompt.kindLabel}
            </p>
            <h2 className="font-display text-2xl font-semibold text-ink leading-tight">
              Такой файл уже есть
            </h2>
            <p className="text-xs text-graphite">
              Выберите: заменить существующий файл новым или пропустить, чтобы не создавать копию.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl border border-rule bg-paper p-3 space-y-0.5">
            <p className="text-[10px] uppercase tracking-[0.1em] text-graphite font-medium">
              Уже сохранено
            </p>
            <p className="font-semibold text-ink text-sm break-words">{prompt.existingTitle}</p>
            {prompt.existingFileName && prompt.existingFileName !== prompt.existingTitle && (
              <p className="text-graphite break-all">{prompt.existingFileName}</p>
            )}
            <p className="text-graphite font-mono-tabular">{prompt.existingMeta}</p>
          </div>

          <div className="rounded-xl border border-saffron/40 bg-sand/50 p-3 space-y-0.5">
            <p className="text-[10px] uppercase tracking-[0.1em] text-saffron font-medium inline-flex items-center gap-1">
              <FileCheck2 className="w-3 h-3" />
              Новый файл
            </p>
            <p className="font-semibold text-ink text-sm break-words">{prompt.incomingTitle}</p>
            {prompt.incomingFileName && prompt.incomingFileName !== prompt.incomingTitle && (
              <p className="text-graphite break-all">{prompt.incomingFileName}</p>
            )}
            {typeof prompt.incomingSizeBytes === 'number' && prompt.incomingSizeBytes > 0 && (
              <p className="text-graphite font-mono-tabular">{formatBytes(prompt.incomingSizeBytes)}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => onResolve('skip')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold bg-sand hover:bg-rule text-ink rounded-xl cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
            Пропустить
          </button>
          <button
            type="button"
            onClick={() => onResolve('replace')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold bg-saffron-solid hover:bg-saffron-hover text-on-accent rounded-xl cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Заменить
          </button>
        </div>

        {prompt.isBatch && (
          <div className="pt-2 border-t border-rule space-y-2">
            {prompt.remainingInBatch > 0 && (
              <p className="text-[11px] text-center text-graphite">
                Осталось файлов в этой загрузке: <strong className="font-mono-tabular text-ink">{prompt.remainingInBatch}</strong>
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onResolve('skip_all')}
                className="px-3 py-2 text-[11px] font-medium border border-rule bg-paper hover:bg-sand text-graphite hover:text-ink rounded-lg cursor-pointer"
              >
                Пропустить все дубли
              </button>
              <button
                type="button"
                onClick={() => onResolve('replace_all')}
                className="px-3 py-2 text-[11px] font-medium border border-saffron/40 bg-paper hover:bg-sand text-saffron rounded-lg cursor-pointer"
              >
                Заменить все дубли
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
