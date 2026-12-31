import type { EternityAudioItem } from '../types/eternity';

export const BUILTIN_AUDIO_ITEMS: EternityAudioItem[] = [
  // MUSIC & KIRTANS
  {
    id: 'sp-music-songs-of-masters',
    section: 'music',
    sectionLabel: 'Музыка и киртаны',
    title: 'Songs of the Spiritual Masters (Песни духовных учителей)',
    artistOrSpeaker: 'Шрила Прабхупада',
    series: 'Классические бхаджаны',
    durationLabel: 'Альбом',
    description:
      'Знаменитые студийные записи бхаджанов и киртанов в исполнении Шрилы Прабхупады (включая «Шри Гуру-вандана», «Намасте Нарасимхая», «Джая Радха-Мадхава»).',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Открыть архив Prabhupada Vani (MP3)',
  },
  {
    id: 'sp-music-krishna-meditations',
    section: 'music',
    sectionLabel: 'Музыка и киртаны',
    title: 'Krishna Meditations · Харе Кришна киртан',
    artistOrSpeaker: 'Шрила Прабхупада',
    series: 'Киртаны и джапа',
    durationLabel: 'Архив',
    description:
      'Медитативное воспевание маха-мантры и киртаны Шрилы Прабхупады для утренней практики и спокойного чтения книг.',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Слушать / скачать MP3 на Prabhupada Vani',
  },
  {
    id: 'sp-music-brahma-samhita',
    section: 'music',
    sectionLabel: 'Музыка и киртаны',
    title: 'Шри Брахма-самхита (Говиндам ади-пурушам)',
    artistOrSpeaker: 'Шрила Прабхупада',
    series: 'Священные гимны',
    durationLabel: 'Архив',
    description:
      'Молитвы Господа Брахмы из пятой главы «Брахма-самхиты» с разъяснением и мелодичным пением.',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Перейти в аудиоархив бхаджанов',
  },

  // LECTURES SERIES
  {
    id: 'sp-lec-bg',
    section: 'lectures',
    sectionLabel: 'Лекции Шрилы Прабхупады',
    title: 'Все лекции по Бхагавад-гите как она есть (1966–1977)',
    artistOrSpeaker: 'Шрила Прабхупада',
    series: 'Бхагавад-гита',
    durationLabel: 'Полный цикл',
    description:
      'Собрание лекций по всем главам «Бхагавад-гиты», прочитанных Шрилой Прабхупадой в Нью-Йорке, Лос-Анджелесе, Лондоне, Бомбее, Вриндаване и Майяпуре.',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhagavad-gita/',
    sourcePageLabel: 'Открыть MP3-архив лекций по Гите',
  },
  {
    id: 'sp-lec-sb',
    section: 'lectures',
    sectionLabel: 'Лекции Шрилы Прабхупады',
    title: 'Все лекции по Шримад-Бхагаватам (1–12 Песни)',
    artistOrSpeaker: 'Шрила Прабхупада',
    series: 'Шримад-Бхагаватам',
    durationLabel: 'Полный цикл',
    description:
      'Тысячи часов утренних классов по «Шримад-Бхагаватам» с живым переводом санскритских стихов и ответами на вопросы учеников.',
    sourcePageUrl: 'https://prabhupadavani.org/audio/srimad-bhagavatam/',
    sourcePageLabel: 'Открыть MP3-архив по Бхагаватам',
  },
  {
    id: 'sp-lec-cc',
    section: 'lectures',
    sectionLabel: 'Лекции Шрилы Прабхупады',
    title: 'Лекции по Шри Чайтанья-чаритамрите и Ишопанишад',
    artistOrSpeaker: 'Шрила Прабхупада',
    series: 'Чайтанья-чаритамрита',
    durationLabel: 'Цикл',
    description:
      'Уроки по философии Господа Чайтаньи, «Нектару преданности», «Шри Ишопанишад» и праздничным дням (Джанмаштами, Гаура-пурнима).',
    sourcePageUrl: 'https://prabhupadavani.org/audio/',
    sourcePageLabel: 'Весь каталог аудио Prabhupada Vani',
  },
  {
    id: 'sp-lec-krishna-org',
    section: 'lectures',
    sectionLabel: 'Лекции Шрилы Прабхупады',
    title: 'Полное собрание: лекции, прогулки и беседы (1800+ ч)',
    artistOrSpeaker: 'Шрила Прабхупада',
    series: 'Полный архив MP3',
    durationLabel: '1800+ часов',
    description:
      'Открытая коллекция несокращённых MP3-записей утренних прогулок, комнатных бесед, даршанов и общественных выступлений.',
    sourcePageUrl: 'https://krishna.org/',
    sourcePageLabel: 'Открыть архив Krishna.org',
  },

  // LAKSHMI-NARAYANA AUDIO
  {
    id: 'ln-audio-kataksham',
    section: 'lakshmi',
    sectionLabel: 'Лакшми-Нараяна',
    title: 'Lakshmi Kataksham · Шри Лакшми-Нараян Стотрам',
    artistOrSpeaker: 'М.С. Суббулакшми',
    series: 'Классические стотры',
    durationLabel: 'Archive.org MP3',
    description:
      'Проверенная запись классического исполнения Шри Лакшми-Нараян Стотрам, Лакшми Аштоттарам и Канакадхара стотры.',
    sourcePageUrl: 'https://archive.org/details/LakshmiKataksham',
    sourcePageLabel: 'Слушать / скачать MP3 на Archive.org',
  },
  {
    id: 'ln-audio-mahalakshmi',
    section: 'lakshmi',
    sectionLabel: 'Лакшми-Нараяна',
    title: 'Махалакшми Мантра (108 повторений), Шри Суктам и Аарти',
    artistOrSpeaker: 'Пандит Джасрадж',
    series: 'Мантры и аарти',
    durationLabel: 'Archive.org MP3',
    description:
      'Благозвучное традиционное исполнение 108 имён и мантры Махалакшми, Шри Сукты и Ашта-Лакшми стотры.',
    sourcePageUrl: 'https://archive.org/details/a_20220104_20220104',
    sourcePageLabel: 'Слушать / скачать MP3 на Archive.org',
  },

  // ЛАКШМИ НАРАЯНА ДАС (ЛЕОНИД ТУГУТОВ)
  {
    id: 'lndas-culture-timeless',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Семинар «Культура, неподвластная времени» (2002)',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Базовый семинар',
    durationLabel: 'Цикл лекций',
    yearOrPlace: '2002 · Железногорск / Иркутск',
    description:
      'Знаменитый вводный цикл о ведической культуре, законах времени, основах древних трактатов и санскрита — ясная и живая подача для слушателей любого уровня.',
    sourcePageUrl: 'https://vasudeva.ru/',
    sourcePageLabel: 'Слушать / искать на Vasudeva.ru',
  },
  {
    id: 'lndas-srimad-bhagavatam',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Лекции по «Шримад-Бхагаватам» (полный архив)',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Шримад-Бхагаватам',
    durationLabel: 'Большой цикл',
    description:
      'Упорядоченное по главам и стихам собрание лекций и разборов «Шримад-Бхагаватам» на портале АудиоВеда без дубликатов.',
    sourcePageUrl: 'https://audioveda.ru/',
    sourcePageLabel: 'Открыть архив АудиоВеда',
  },
  {
    id: 'lndas-bhagavad-gita',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Лекции по «Бхагавад-гите»',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Бхагавад-гита',
    durationLabel: 'Цикл лекций',
    description:
      'Глубокий философский разбор ключевых стихов «Бхагавад-гиты» о душе, долге (дхарме), карме, природе ума и преданности.',
    sourcePageUrl: 'https://veda.co.ua/',
    sourcePageLabel: 'Открыть раздел на Veda.co.ua',
  },
  {
    id: 'lndas-my-envy',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Семинар «Моя зависть» (практика преодоления зависти)',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Психология и характер',
    durationLabel: 'Семинар',
    description:
      'Прямой и честный разбор корня материальной обусловленности — зависти (матсарьи), гордыни и ложного эго, с практическими выводами для духовной жизни.',
    sourcePageUrl:
      'https://www.youtube.com/results?search_query=%D0%9B%D0%B0%D0%BA%D1%88%D0%BC%D0%B8+%D0%9D%D0%B0%D1%80%D0%B0%D1%8F%D0%BD%D0%B0+%D0%B4%D0%B0%D1%81+%D0%9C%D0%BE%D1%8F+%D0%B7%D0%B0%D0%B2%D0%B8%D1%81%D1%82%D1%8C',
    sourcePageLabel: 'Смотреть / слушать на YouTube',
  },
  {
    id: 'lndas-vedic-stories',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Ведические истории (Том 1 и Том 2)',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Притчи и эпос',
    durationLabel: '2 тома аудио',
    description:
      'Поучительные истории и притчи из Пуран и эпоса, помогающие увидеть духовные законы в повседневных жизненных ситуациях.',
    sourcePageUrl:
      'https://www.youtube.com/results?search_query=%D0%9B%D0%B0%D0%BA%D1%88%D0%BC%D0%B8+%D0%9D%D0%B0%D1%80%D0%B0%D1%8F%D0%BD%D0%B0+%D0%B4%D0%B0%D1%81+%D0%92%D0%B5%D0%B4%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B8%D0%B5+%D0%B8%D1%81%D1%82%D0%BE%D1%80%D0%B8%D0%B8',
    sourcePageLabel: 'Открыть цикл на YouTube',
  },
  {
    id: 'lndas-academy-lectures',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: '«Лекции в Академии» — философия и культура',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Академический цикл',
    durationLabel: 'Серия лекций',
    description:
      'Выступления перед студентами и преподавателями о сравнительном религиоведении, ведическом мировоззрении и смысле человеческой жизни.',
    sourcePageUrl:
      'https://www.youtube.com/results?search_query=%D0%9B%D0%B0%D0%BA%D1%88%D0%BC%D0%B8+%D0%9D%D0%B0%D1%80%D0%B0%D1%8F%D0%BD%D0%B0+%D0%B4%D0%B0%D1%81+%D0%9B%D0%B5%D0%BA%D1%86%D0%B8%D0%B8+%D0%B2+%D0%90%D0%BA%D0%B0%D0%B4%D0%B5%D0%BC%D0%B8%D0%B8',
    sourcePageLabel: 'Найти цикл на YouTube',
  },
  {
    id: 'lndas-family-relations',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Семейные отношения и обязанности супругов',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Семья и ашрамы',
    durationLabel: 'Цикл бесед',
    description:
      'Лекции о взаимном уважении, ответственности мужчины и женщины, воспитании детей и гармонии в семейной жизни на основе Вед.',
    sourcePageUrl:
      'https://www.youtube.com/results?search_query=%D0%9B%D0%B0%D0%BA%D1%88%D0%BC%D0%B8+%D0%9D%D0%B0%D1%80%D0%B0%D1%8F%D0%BD%D0%B0+%D0%B4%D0%B0%D1%81+%D1%81%D0%B5%D0%BC%D0%B5%D0%B9%D0%BD%D1%8B%D0%B5+%D0%BE%D1%82%D0%BD%D0%BE%D1%88%D0%B5%D0%BD%D0%B8%D1%8F',
    sourcePageLabel: 'Слушать на YouTube',
  },
  {
    id: 'lndas-brahmachari-ashram',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: '«Брахмачари ашрам» — целомудрие и самодисциплина',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Ашрамы и садхана',
    durationLabel: 'Архив АудиоВеда',
    description:
      'Беседы об ученичестве, уважении к старшим, силе разума и внутренней устойчивости в духовной практике.',
    sourcePageUrl: 'https://audioveda.ru/',
    sourcePageLabel: 'Найти на АудиоВеда',
  },
  {
    id: 'lndas-chatur-yuga',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: '«Вечная мудрость Вед» и «Чатурюга» (шкала времени)',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Веды и космология',
    durationLabel: 'Цикл лекций',
    description:
      'О структуре ведических писаний, четырёх эпохах (Сатья, Трета, Двапара и Кали-юга), уровнях сознания и законах истории.',
    sourcePageUrl: 'https://audioveda.ru/',
    sourcePageLabel: 'Открыть на АудиоВеда',
  },
  {
    id: 'lndas-varnashrama',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: '«Варнашрама-дхарма» — природа и призвание человека',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Устройство общества',
    durationLabel: 'Цикл лекций',
    description:
      'Как определить свои качества и обязанности (брахман, кшатрий, вайшья, шудра) и гармонично применять таланты на благо общества.',
    sourcePageUrl:
      'https://www.youtube.com/results?search_query=%D0%9B%D0%B0%D0%BA%D1%88%D0%BC%D0%B8+%D0%9D%D0%B0%D1%80%D0%B0%D1%8F%D0%BD%D0%B0+%D0%B4%D0%B0%D1%81+%D0%B2%D0%B0%D1%80%D0%BD%D0%B0%D1%88%D1%80%D0%B0%D0%BC%D0%B0',
    sourcePageLabel: 'Слушать на YouTube',
  },
  {
    id: 'lndas-sanskrit-upanishads',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: '«Санскрит», «Упанишады» и «Аюрведа»',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Культура и наука Вед',
    durationLabel: 'Тематическая подборка',
    description:
      'О связи древних языков, чистоте речи, философском наследии Упанишад и принципах здоровья и гармонии в Аюрведе.',
    sourcePageUrl: 'https://audioveda.ru/',
    sourcePageLabel: 'Открыть подборку на АудиоВеда',
  },
  {
    id: 'lndas-mahabharata',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Уроки «Махабхараты» и дхарма в трудный час',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Махабхарата',
    durationLabel: 'Лекции',
    description:
      'Философский разбор ключевых героев и выборов в великом эпосе «Махабхарата», вопросы чести, верности и справедливости.',
    sourcePageUrl:
      'https://www.youtube.com/results?search_query=%D0%9B%D0%B0%D0%BA%D1%88%D0%BC%D0%B8+%D0%9D%D0%B0%D1%80%D0%B0%D1%8F%D0%BD%D0%B0+%D0%B4%D0%B0%D1%81+%D0%9C%D0%B0%D1%85%D0%B0%D0%B1%D1%85%D0%B0%D1%80%D0%B0%D1%82%D0%B0',
    sourcePageLabel: 'Открыть на YouTube',
  },
  {
    id: 'lndas-vl108-radio',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: 'Канал лекций в «Вайшнавском лектории» (онлайн)',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Онлайн-плейлист',
    durationLabel: 'Прямой поток',
    description:
      'Специальный аудиоканал с подборкой лекций и семинаров Е.М. Лакшми Нараяны даса в проекте «Вайшнавский лекторий».',
    sourcePageUrl: 'https://vl108.ru/',
    sourcePageLabel: 'Открыть Вайшнавский лекторий',
  },
  {
    id: 'lndas-golden-collection',
    section: 'lndas',
    sectionLabel: 'Лакшми Нараяна Дас',
    title: '«Золотая коллекция» лекций (архив 1998–2008)',
    artistOrSpeaker: 'Лакшми Нараяна дас (Леонид Тугутов)',
    series: 'Полный архив MP3',
    durationLabel: 'Архив 1998–2008',
    description:
      'Собрание лучших выступлений и избранных фрагментов лекций. Вы можете скачать нужные MP3 из архива и загрузить их сюда для офлайн-прослушивания.',
    sourcePageUrl: 'https://nagoloku.ru/',
    sourcePageLabel: 'Открыть архив На Голоку!',
  },
];
