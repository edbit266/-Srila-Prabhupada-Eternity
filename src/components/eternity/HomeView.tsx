import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  Headphones,
  Heart,
  Image as ImageIcon,
  Landmark,
  Sparkles,
} from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import type { EternityTab } from '../../types/eternity';

interface HomeViewProps {
  onSelectTab: (tab: EternityTab) => void;
  onOpenBhagavadGita: () => void;
}

export function HomeView({ onSelectTab, onOpenBhagavadGita }: HomeViewProps) {
  const { books, audioItems, lakshmiTexts, documents, images, historyArticles, bookmarks } = useEternity();
  const favCount =
    bookmarks.length +
    audioItems.filter((a) => a.isUserAdded && !bookmarks.includes(`audio:${a.id}`)).length;
  const [imgFailed, setImgFailed] = useState(false);

  const sections: {
    id: EternityTab;
    title: string;
    subtitle: string;
    meta: string;
    icon: typeof BookOpen;
  }[] = [
    {
      id: 'books',
      title: 'Книги и тома',
      subtitle: 'Бхагавад-гита (18 глав), Шримад-Бхагаватам (1–12), Чайтанья-чаритамрита и ваши файлы',
      meta: `${books.length} томов`,
      icon: BookOpen,
    },
    {
      id: 'audio',
      title: 'Аудиоархив',
      subtitle: 'Киртаны, лекции Шрилы Прабхупады и 14 циклов Лакшми Нараяна Даса',
      meta: `${audioItems.length} записей`,
      icon: Headphones,
    },
    {
      id: 'lakshmi',
      title: 'Мантры',
      subtitle: 'Харе Кришна, Лакшми-Нараяна, Нрисимха, Шива, Хануман и полубоги — санскрит и перевод',
      meta: `${lakshmiTexts.length} мантр`,
      icon: Sparkles,
    },
    {
      id: 'documents',
      title: 'Документы',
      subtitle: 'PDF, конспекты и личные материалы с офлайн-просмотром',
      meta: `${documents.length} файлов`,
      icon: FileText,
    },
    {
      id: 'images',
      title: 'Картинки',
      subtitle: 'Галерея Шрилы Прабхупады, Божеств, храмов ИСККОН и ваши фото',
      meta: `${images.length} фото`,
      icon: ImageIcon,
    },
    {
      id: 'history',
      title: 'История и ИСККОН',
      subtitle: 'Биография 1896–1977, семь целей, четыре принципа и словарь',
      meta: `${historyArticles.length} статей`,
      icon: Landmark,
    },
    {
      id: 'favorites',
      title: 'Избранное и Моя музыка',
      subtitle: 'Любимые песни, ваши MP3-файлы, книги, мантры, документы и фото в одном месте',
      meta: `${favCount} сохр.`,
      icon: Heart,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Maha-Mantra Heading + Serene Meadow Title Card */}
      <section className="space-y-4">
        <div className="text-center space-y-1.5 py-1">
          <div className="flex items-center justify-center gap-3 text-saffron/70 mb-1" aria-hidden="true">
            <span className="h-px w-12 sm:w-24 bg-gradient-to-r from-transparent to-saffron/55" />
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
              <path d="M12 3c2 4 4 6 4 9s-2 5-4 7c-2-2-4-4-4-7s2-5 4-9Z" opacity="0.85" />
              <path d="M12 19c-3-1-6.5-2.5-8-6 2.5.5 4.8 1.5 6.8 3.2" opacity="0.55" />
              <path d="M12 19c3-1 6.5-2.5 8-6-2.5.5-4.8 1.5-6.8 3.2" opacity="0.55" />
            </svg>
            <span className="h-px w-12 sm:w-24 bg-gradient-to-l from-transparent to-saffron/55" />
          </div>
          <p className="font-display text-[17px] min-[400px]:text-xl sm:text-3xl font-semibold tracking-wide text-saffron leading-snug px-1">
            Харе Кришна Харе Кришна<br className="sm:hidden" /> Кришна Кришна Харе Харе
          </p>
          <p className="font-display text-[17px] min-[400px]:text-xl sm:text-3xl font-semibold tracking-wide text-saffron leading-snug px-1">
            Харе Рама Харе Рама<br className="sm:hidden" /> Рама Рама Харе Харе
          </p>
          <div className="flex items-center justify-center gap-2 text-saffron/55 pt-1" aria-hidden="true">
            <span className="h-px w-10 sm:w-20 bg-gradient-to-r from-transparent to-saffron/45" />
            <span className="w-1.5 h-1.5 rotate-45 bg-saffron/60 inline-block" />
            <span className="h-px w-10 sm:w-20 bg-gradient-to-l from-transparent to-saffron/45" />
          </div>
        </div>

        <div className="relative rounded-2xl overflow-hidden border border-rule bg-sheet shadow-sm">
          <div className="aspect-[16/10] sm:aspect-[16/9] sm:max-h-[50vh] w-full overflow-hidden bg-sand">
            {!imgFailed ? (
              <img
                src="/src/assets/images/prabhupada_meadow_welcome_1798741499233.jpg"
                alt="Шрила Прабхупада спокойно сидит в медитации на солнечной зелёной поляне среди деревьев и лотосового пруда"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-[center_35%]"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-sand text-saffron font-display text-2xl sm:text-3xl p-4 text-center">
                Шрила Прабхупада Вечность
              </div>
            )}
          </div>

          <div className="p-4 sm:p-0 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-gradient-to-t sm:from-black/82 sm:via-black/45 sm:to-transparent sm:px-8 sm:pt-14 sm:pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.16em] sm:tracking-[0.2em] text-maroon sm:text-amber-200/95 font-medium">
                1896–1977 · Офлайн-библиотека и архив
              </p>
              <h1 className="font-display text-2xl sm:text-5xl font-semibold text-ink sm:text-[#FBF8F1] leading-tight sm:leading-none tracking-tight">
                Шрила Прабхупада Вечность
              </h1>
              <p className="text-xs sm:text-sm text-graphite sm:text-[#EFE7DA] max-w-xl leading-snug pt-0.5">
                Книги, лекции, киртаны, священные мантры, документы, галерея и история ИСККОН — бережно собраны по разделам.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenBhagavadGita}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-medium bg-[#A44B20] hover:bg-[#8E3F19] text-[#FBF8F1] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Бхагавад-гита
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('audio')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand sm:bg-[#FBF8F1]/90 hover:bg-rule sm:hover:bg-[#FBF8F1] text-ink sm:text-[#201B16] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5 text-saffron sm:text-[#8C3D18]" />
                Аудио
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Section Directory */}
      <section aria-label="Разделы библиотеки" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-rule pb-2">
          <h2 className="font-display text-2xl font-semibold text-ink">Разделы приложения</h2>
          <span className="text-xs text-graphite">Выберите нужный раздел</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {sections.map((sec) => {
            const Icon = sec.icon;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSelectTab(sec.id)}
                className="group text-left rounded-xl border border-rule bg-sheet hover:border-saffron/60 hover:shadow-sm p-4 transition-all flex items-start gap-3.5 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-lg bg-sand text-saffron inline-flex items-center justify-center shrink-0 group-hover:bg-saffron-solid group-hover:text-on-accent transition-colors">
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-ink group-hover:text-saffron transition-colors leading-tight">
                      {sec.title}
                    </h3>
                    <span className="text-[11px] font-mono-tabular text-graphite shrink-0">
                      {sec.meta}
                    </span>
                  </div>
                  <p className="text-xs text-graphite leading-snug line-clamp-2">
                    {sec.subtitle}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-saffron pt-0.5">
                    Открыть <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
