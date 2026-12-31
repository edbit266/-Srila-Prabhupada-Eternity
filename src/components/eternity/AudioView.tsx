import { useRef, useState } from 'react';
import { ExternalLink, Headphones, Heart, Music, Pause, Play, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEternity } from '../../context/EternityContext';
import { favKey, isFavorited } from '../../lib/favorites';
import type { AudioSection, EternityAudioItem } from '../../types/eternity';

interface AudioViewProps {
  highlightId?: string | null;
  onNotify: (msg: string) => void;
}

type AudioFilter = 'all' | 'music' | 'lectures' | 'lndas' | 'lakshmi' | 'user';

const FILTERS: { id: AudioFilter; label: string }[] = [
  { id: 'all', label: 'Все записи' },
  { id: 'music', label: 'Музыка и киртаны' },
  { id: 'lectures', label: 'Лекции Прабхупады' },
  { id: 'lndas', label: 'Лакшми Нараяна Дас' },
  { id: 'lakshmi', label: 'Лакшми-Нараяна (мантры)' },
  { id: 'user', label: 'Моя музыка / MP3' },
];

export function AudioView({ highlightId, onNotify }: AudioViewProps) {
  const {
    audioItems,
    currentAudio,
    isPlaying,
    playAudioItem,
    togglePlayPause,
    addUserAudioFile,
    addUserAudioUrl,
    deleteUserAudio,
    bookmarks,
    toggleBookmark,
  } = useEternity();

  const [filter, setFilter] = useState<AudioFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'file' | 'url'>('file');
  const [title, setTitle] = useState('');
  const [speaker, setSpeaker] = useState('Шрила Прабхупада');
  const [series, setSeries] = useState('Лекции и киртаны');
  const [section, setSection] = useState<AudioSection>('lectures');
  const [description, setDescription] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const visibleItems = audioItems.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'user') return Boolean(item.isUserAdded);
    return item.section === filter;
  });

  const playableCount = audioItems.filter((a) => a.hasLocalBlob || a.audioUrl).length;
  const lnDasCount = audioItems.filter((a) => a.section === 'lndas').length;

  const openModalPreset = (mode: 'file' | 'url', targetSection: AudioSection, defaultSpeaker: string) => {
    setAddMode(mode);
    setSection(targetSection);
    setSpeaker(defaultSpeaker);
    setSeries(targetSection === 'lndas' ? 'Семинары и лекции' : 'Лекции и киртаны');
    setModalOpen(true);
  };

  const resetForm = () => {
    setTitle('');
    setSpeaker('Шрила Прабхупада');
    setSeries('Лекции и киртаны');
    setSection('lectures');
    setDescription('');
    setAudioUrl('');
    setSelectedFile(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (addMode === 'file') {
        if (!selectedFile) {
          onNotify('Выберите MP3, WAV, M4A или OGG файл.');
          setSaving(false);
          return;
        }
        await addUserAudioFile(selectedFile, {
          title,
          artistOrSpeaker: speaker,
          series,
          section,
          description,
        });
        onNotify('Аудиофайл сохранён офлайн и готов к воспроизведению.');
      } else {
        const trimmedUrl = audioUrl.trim();
        if (!trimmedUrl || !/^https?:\/\//i.test(trimmedUrl)) {
          onNotify('Укажите корректную прямую ссылку https://… на аудиофайл.');
          setSaving(false);
          return;
        }
        if (!title.trim()) {
          onNotify('Введите название записи.');
          setSaving(false);
          return;
        }
        await addUserAudioUrl({
          title,
          artistOrSpeaker: speaker,
          series,
          section,
          description,
          audioUrl: trimmedUrl,
        });
        onNotify('Аудиоссылка добавлена в библиотеку.');
      }
      resetForm();
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleRowPlay = (item: EternityAudioItem) => {
    if (currentAudio?.id === item.id) {
      togglePlayPause();
    } else {
      void playAudioItem(item);
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-rule pb-8">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs uppercase tracking-[0.18em] text-saffron font-medium">
            Аудиоархив · Киртаны и лекции
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.06] text-ink">
            Музыка, лекции Шрилы Прабхупады и Лакшми Нараяна Даса
          </h1>
          <p className="text-base text-graphite leading-relaxed prose-measure">
            Проверенные архивы Prabhupada Vani, Krishna.org, АудиоВеда, Vasudeva.ru, Veda.co.ua и Archive.org.
            Собственные MP3-записи любых лекций сохраняются на устройстве и играют без интернета.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openModalPreset('file', filter === 'lndas' ? 'lndas' : 'lectures', filter === 'lndas' ? 'Лакшми Нараяна дас (Леонид Тугутов)' : 'Шрила Прабхупада')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Загрузить MP3
            </button>
            <button
              type="button"
              onClick={() => openModalPreset('file', 'lndas', 'Лакшми Нараяна дас (Леонид Тугутов)')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-saffron" />
              Добавить лекцию Л.Н. даса
            </button>
            <button
              type="button"
              onClick={() => openModalPreset('url', filter === 'lndas' ? 'lndas' : 'lectures', filter === 'lndas' ? 'Лакшми Нараяна дас (Леонид Тугутов)' : 'Шрила Прабхупада')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-saffron hover:underline px-2 py-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Добавить по ссылке →
            </button>
          </div>
          <p className="text-xs text-graphite font-mono-tabular pt-1">
            {audioItems.length} записей и коллекций · {lnDasCount} циклов Лакшми Нараяна Даса · {playableCount} в плеере
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-sand border border-rule">
            {!imgFailed ? (
              <img
                src="/src/assets/images/audio_harmonium_tanpura_1798739826675.jpg"
                alt="Традиционная фисгармония и караталы для исполнения киртанов"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-graphite gap-2">
                <Headphones className="w-8 h-8 text-saffron" />
                <span className="text-xs">Аудиоархив киртанов и лекций</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Filter Row */}
      <nav aria-label="Фильтр аудиозаписей" className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-rule">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-saffron text-saffron'
                  : 'border-transparent text-graphite hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </nav>

      {/* Helpful contextual note when browsing Лакшми Нараяна Дас */}
      {filter === 'lndas' && (
        <div className="rounded-xl border border-rule bg-sand/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Лакшми Нараяна дас (Леонид Максимович Тугутов)
            </h2>
            <p className="text-xs text-graphite leading-relaxed">
              Ученик Е.С. Ниранджаны Свами, лектор по ведической философии и культуре. Ниже собраны
              14 основных циклов и проверенных архивов; вы также можете скачивать любые MP3 с этих сайтов
              и загружать их сюда для прослушивания офлайн.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModalPreset('file', 'lndas', 'Лакшми Нараяна дас (Леонид Тугутов)')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
          >
            <Upload className="w-3.5 h-3.5" />
            Загрузить его MP3
          </button>
        </div>
      )}

      {/* Audio List */}
      {visibleItems.length === 0 ? (
        <div className="py-16 text-center space-y-3 border border-dashed border-rule rounded-xl bg-sheet/60">
          <Music className="w-8 h-8 text-saffron mx-auto" />
          <p className="font-display text-2xl text-ink">В этом разделе пока нет загруженных MP3</p>
          <p className="text-sm text-graphite max-w-md mx-auto">
            Загрузите лекции Шрилы Прабхупады, Лакшми Нараяна Даса или бхаджаны с устройства — они сохранятся локально и будут воспроизводиться даже без сети.
          </p>
          <button
            type="button"
            onClick={() => openModalPreset('file', 'user', 'Шрила Прабхупада')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Загрузить первый файл
          </button>
        </div>
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule bg-sheet rounded-xl overflow-hidden">
          {visibleItems.map((item) => {
            const isDirectPlayable = Boolean(item.hasLocalBlob || item.audioUrl);
            const active = currentAudio?.id === item.id;
            const highlighted = highlightId === item.id;
            return (
              <article
                key={item.id}
                className={`p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors ${
                  highlighted ? 'bg-sand/80' : active ? 'bg-paper' : 'hover:bg-paper/60'
                }`}
              >
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  {isDirectPlayable ? (
                    <button
                      type="button"
                      onClick={() => handleRowPlay(item)}
                      aria-label={active && isPlaying ? `Пауза: ${item.title}` : `Воспроизвести: ${item.title}`}
                      className={`w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-saffron-solid text-on-accent'
                          : 'bg-sand text-saffron hover:bg-saffron-solid hover:text-on-accent'
                      }`}
                    >
                      {active && isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                  ) : (
                    <span className="w-11 h-11 rounded-full bg-sand text-graphite inline-flex items-center justify-center shrink-0">
                      <Headphones className="w-4 h-4" />
                    </span>
                  )}

                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-graphite flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-saffron font-medium">{item.sectionLabel}</span>
                      <span>·</span>
                      <span>{item.artistOrSpeaker}</span>
                      <span>·</span>
                      <span className="font-mono-tabular">{item.durationLabel}</span>
                      {item.yearOrPlace && (
                        <>
                          <span>·</span>
                          <span>{item.yearOrPlace}</span>
                        </>
                      )}
                      {item.hasLocalBlob && (
                        <>
                          <span>·</span>
                          <span className="text-teal font-medium">Офлайн MP3</span>
                        </>
                      )}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-ink leading-snug">
                      {item.title}
                    </h2>
                    <p className="text-sm text-graphite leading-relaxed prose-measure">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:shrink-0 pl-[60px] sm:pl-0">
                  {isDirectPlayable && (
                    <button
                      type="button"
                      onClick={() => handleRowPlay(item)}
                      className="px-3.5 py-2 text-xs font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {active && isPlaying ? 'Пауза' : 'Слушать'}
                    </button>
                  )}

                  {item.sourcePageUrl && (
                    <a
                      href={item.sourcePageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sand text-ink rounded-lg hover:bg-rule transition-colors whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-saffron" />
                      {item.sourcePageLabel || 'Открыть архив MP3'}
                    </a>
                  )}

                  <button
                    type="button"
                    aria-label={isFavorited(bookmarks, 'audio', item.id) ? 'Убрать из избранного' : 'В избранное'}
                    onClick={() => {
                      const liked = isFavorited(bookmarks, 'audio', item.id);
                      void toggleBookmark(favKey('audio', item.id));
                      onNotify(liked ? 'Убрано из избранного.' : 'Добавлено в «Избранное и Моя музыка».');
                    }}
                    className={`p-2 rounded-lg transition-colors cursor-pointer ${
                      isFavorited(bookmarks, 'audio', item.id)
                        ? 'text-maroon bg-sand'
                        : 'text-graphite hover:text-maroon hover:bg-sand'
                    }`}
                  >
                    <Heart
                      className="w-4 h-4"
                      fill={isFavorited(bookmarks, 'audio', item.id) ? 'currentColor' : 'none'}
                    />
                  </button>

                  {item.isUserAdded && (
                    <button
                      type="button"
                      onClick={() => {
                        void deleteUserAudio(item.id);
                        onNotify('Аудиозапись удалена.');
                      }}
                      aria-label={`Удалить ${item.title}`}
                      className="p-2 text-graphite hover:text-maroon hover:bg-sand rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload / Add Audio Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Добавить аудиозапись"
        >
          <div className="w-full max-w-lg rounded-xl bg-sheet border border-rule p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-semibold text-ink">Добавить аудио</h2>
                <p className="text-xs text-graphite mt-1">
                  Загрузите MP3 с устройства (включая лекции Лакшми Нараяна Даса и Шрилы Прабхупады) или добавьте прямую ссылку.
                </p>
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

            <div className="flex border-b border-rule">
              <button
                type="button"
                onClick={() => setAddMode('file')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  addMode === 'file' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Файл MP3 / WAV (офлайн)
              </button>
              <button
                type="button"
                onClick={() => setAddMode('url')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  addMode === 'url' ? 'border-saffron text-saffron' : 'border-transparent text-graphite'
                }`}
              >
                Прямая ссылка
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              {addMode === 'file' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink">Аудиофайл (.mp3, .wav, .m4a, .ogg)</label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a,.ogg"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setSelectedFile(f);
                      if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '));
                    }}
                    className="block w-full text-sm text-graphite file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sand file:text-saffron hover:file:bg-rule cursor-pointer"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label htmlFor="audio-url-input" className="text-xs font-medium text-ink">
                    Прямая ссылка на MP3 (https://…)
                  </label>
                  <input
                    id="audio-url-input"
                    type="url"
                    required
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    placeholder="https://example.org/lecture.mp3"
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="audio-title-input" className="text-xs font-medium text-ink">
                  Название записи
                </label>
                <input
                  id="audio-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Культура, неподвластная времени, лекция 1"
                  className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="audio-section-select" className="text-xs font-medium text-ink">
                    Раздел
                  </label>
                  <select
                    id="audio-section-select"
                    value={section}
                    onChange={(e) => {
                      const next = e.target.value as AudioSection;
                      setSection(next);
                      if (next === 'lndas' && speaker === 'Шрила Прабхупада') {
                        setSpeaker('Лакшми Нараяна дас (Леонид Тугутов)');
                      } else if (next === 'lectures' && speaker.startsWith('Лакшми Нараяна')) {
                        setSpeaker('Шрила Прабхупада');
                      }
                    }}
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                  >
                    <option value="music">Музыка и киртаны</option>
                    <option value="lectures">Лекции Шрилы Прабхупады</option>
                    <option value="lndas">Лакшми Нараяна Дас</option>
                    <option value="lakshmi">Лакшми-Нараяна (мантры)</option>
                    <option value="user">Мои аудиофайлы</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="audio-speaker-input" className="text-xs font-medium text-ink">
                    Исполнитель / лектор
                  </label>
                  <input
                    id="audio-speaker-input"
                    type="text"
                    value={speaker}
                    onChange={(e) => setSpeaker(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-paper border border-rule rounded-lg text-ink"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="audio-desc-input" className="text-xs font-medium text-ink">
                  Заметка или описание
                </label>
                <textarea
                  id="audio-desc-input"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Место, дата, ключевая тема или мантра..."
                  className="w-full px-3.5 py-2 text-sm bg-paper border border-rule rounded-lg text-ink resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-sm font-medium text-graphite hover:bg-sand rounded-lg cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 text-sm font-medium bg-saffron-solid text-on-accent rounded-lg hover:bg-saffron-hover transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Сохранение…' : 'Сохранить запись'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
