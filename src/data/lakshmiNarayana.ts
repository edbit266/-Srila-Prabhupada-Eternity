import type { LakshmiTextItem, MantraCategory } from '../types/eternity';

export const MANTRA_CATEGORIES: { id: 'all' | MantraCategory; label: string }[] = [
  { id: 'all', label: 'Все мантры' },
  { id: 'krishna', label: 'Харе Кришна и Вишну' },
  { id: 'lakshmi', label: 'Лакшми-Нараяна' },
  { id: 'narasimha', label: 'Нрисимха' },
  { id: 'shiva', label: 'Шива' },
  { id: 'hanuman', label: 'Хануман' },
  { id: 'ganesha', label: 'Ганеша и Сарасвати' },
  { id: 'devas', label: 'Полубоги и планеты' },
  { id: 'peace', label: 'Мир и очищение' },
  { id: 'user', label: 'Мои мантры' },
];

export const LAKSHMI_NARAYANA_OVERVIEW = {
  title: 'Священные мантры',
  subtitle: 'Полное собрание на санскрите и русском языке с поиском и звуковым сопровождением',
  image: '/src/assets/images/lakshmi_narayana_lotus_1798739827555.jpg',
  paragraphs: [
    'Начиная с маха-мантры Харе Кришна и молитв Шриле Прабхупаде — собраны основные мантры Лакшми-Нараяне, Шри Нрисимхадеву, Господу Шиве, Хануману, Ганеше, Сарасвати, полубогам (Сурье, Дурге, Брахме, Индре, Агни, Чандре) и очищающие мантры мира.',
    'Нажмите на любую мантру, чтобы открыть полный текст на санскрите (деванагари), транслитерацию и перевод, включить мягкий звук Ом / Тампуры, прослушать озвучку или перейти к проверенной MP3-записи.',
  ],
};

export const BUILTIN_LAKSHMI_TEXTS: LakshmiTextItem[] = [
  // 1. ХАРЕ КРИШНА, ВИШНУ, ГУРУ И НАРАЯНА
  {
    id: 'm-hare-krishna',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Маха-мантра Харе Кришна',
    subtitle: 'Великая мантра освобождения (Кали-сантарана Упанишада)',
    sanskrit:
      'हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे ।\nहरे राम हरे राम राम राम हरे हरे ॥',
    transliteration:
      'Харе Кришна Харе Кришна Кришна Кришна Харе Харе\nХаре Рама Харе Рама Рама Рама Харе Харе',
    translation:
      'О всепривлекающий Господь (Кришна), о источник духовного блаженства (Рама), о божественная энергия Господа (Хара / Шримати Радхарани), пожалуйста, займите меня преданным служением Вам.',
    commentary:
      'Главная мантра эпохи Кали-юги, которую Шрила Прабхупада принёс всему миру. Повторяется без каких-либо жёстких ограничений в любое время и в любом месте — на чётках (джапа) или в совместном пении (киртане).',
    repeatCount: '108 раз (1 круг) или 16 кругов',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Киртаны Шрилы Прабхупады (MP3)',
  },
  {
    id: 'm-pancha-tattva',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Панча-таттва маха-мантра',
    subtitle: 'Поклон Шри Чайтанье Махапрабху и Его вечным спутникам',
    sanskrit:
      'जय श्रीकृष्णचैतन्य प्रभुनित्यानन्द ।\nश्रीअद्वैत गदाधर श्रीवासादि गौरभक्तवृन्द ॥',
    transliteration:
      'Джая Шри-Кришна-Чайтанья Прабху Нитьянанда\nШри-Адвайта Гададхара Шривасади-Гаура-бхакта-вринда',
    translation:
      'Слава Шри Кришне Чайтанье, Господу Нитьянанде, Шри Адвайте Ачарье, Шри Гададхаре, Шривасе и всем преданным Господа Гауранги!',
    commentary:
      'Произносится перед началом каждого круга джапы на чётках и перед киртаном для защиты от оскорблений и обретения милости Святого Имени.',
    repeatCount: '1–3 раза перед джапой',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Слушать бхаджаны Prabhupada Vani',
  },
  {
    id: 'm-prabhupada-pranama',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Пранама-мантра Шриле Прабхупаде',
    subtitle: 'Почтительный поклон ачарье-основателю ИСККОН',
    sanskrit:
      'नमः ॐ विष्णुपादाय कृष्णप्रेष्ठाय भूतले ।\nश्रीमते भक्तिवेदान्तस्वामिन्निति नामिने ॥\nनमस्ते सारस्वते देवे गौरवाणीप्रचारिणे ।\nनिर्विशेषशून्यवादीपाश्चात्यदेशतारिणे ॥',
    transliteration:
      'Намах Ом Вишну-падая Кришна-прештхая бху-тале\nШримате Бхактиведанта-Свамин ити намине\nНамасте Сарасвате деве Гаура-вани-прачарине\nНирвишеша-шуньявади-пашчатья-деша-тарине',
    translation:
      'Я в глубоком почтении склоняюсь перед Его Божественной Милостью А.Ч. Бхактиведантой Свами Прабхупадой, который очень дорог Господу Кришне, ибо нашёл прибежище у Его лотосных стоп. О духовный учитель, слуга Сарасвати Госвами, ты милостиво проповедуешь учение Господа Чайтаньи и несёшь спасение странам Запада.',
    commentary:
      'Произносится перед чтением книг Шрилы Прабхупады, началом лекций и поклонами духовному учителю.',
    repeatCount: '1–3 раза',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Аудиоархив Prabhupada Vani',
  },
  {
    id: 'm-guru-pranama',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Шри Гуру-пранама',
    subtitle: 'Молитва духовному учителю, открывающему глаза знанием',
    sanskrit:
      'ॐ अज्ञानतिमिरान्धस्य ज्ञानाञ्जनशलाकया ।\nचक्षुरुन्मीलितं येन तस्मै श्रीगुरवे नमः ॥',
    transliteration:
      'Ом аджняна-тимирандхасья джнянанджана-шалакая\nЧакшур унмилитам йена тасмай шри-гураве намах',
    translation:
      'Я был рождён в глубочайшем невежестве, но мой духовный учитель открыл мне глаза факелом знания. Я в глубоком почтении склоняюсь перед ним.',
    commentary:
      'Одна из древнейших вайшнавских молитв, пробуждающая смирение и благодарность к учителю.',
    repeatCount: '1–3 раза',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Шри Гуру-вандана на Prabhupada Vani',
  },
  {
    id: 'ln-mantra-narayana',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Мантра Шри Нараяны (Аштакшара)',
    subtitle: 'Классическая восьмислоговая мантра покоя и защиты',
    sanskrit: 'ॐ नमो नारायणाय ॥',
    transliteration: 'Ом Намо Нараяная',
    translation:
      'Я с глубоким почтением склоняюсь перед Верховным Господом Нараяной — прибежищем всех живых существ.',
    commentary:
      'Помогает вернуть внутреннюю опору, ясность ума и умиротворение.',
    repeatCount: '108 раз',
    sourcePageUrl: 'https://archive.org/details/LakshmiKataksham',
    sourcePageLabel: 'Слушать на Archive.org',
  },
  {
    id: 'm-vasudeva',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Двадашакшара — мантра Васудевы',
    subtitle: 'Двенадцатислоговая мантра из «Шримад-Бхагаватам»',
    sanskrit: 'ॐ नमो भगवते वासुदेवाय ॥',
    transliteration: 'Ом Намо Бхагавате Васудевая',
    translation:
      'Я в глубоком почтении склоняюсь перед Верховной Личностью Бога, Васудевой (Господом Кришной, пребывающим в сердце каждого).',
    commentary:
      'Открывает первую главу «Шримад-Бхагаватам» и традиционно читается перед изучением этой великой Пураны.',
    repeatCount: '108 раз',
    sourcePageUrl: 'https://prabhupadavani.org/audio/srimad-bhagavatam/',
    sourcePageLabel: 'Лекции по Бхагаватам (MP3)',
  },
  {
    id: 'm-krishna-klim',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Гопала-мантра (Шри Кришне)',
    subtitle: 'Восемнадцатислоговая мантра любви к Говинде',
    sanskrit: 'क्लीं कृष्णाय गोविन्दाय गोपीजनवल्लभाय स्वाहा ॥',
    transliteration: 'Клим Кришная Говиндая Гопиджана-валлабхая сваха',
    translation:
      'Я с любовью приношу поклоны Господу Кришне, Говинде, дарующему радость чувствам и горячо любимому обитателями Вриндавана.',
    commentary:
      'Традиционная мантра поклонения Господу Кришне во Вриндаване, описанная в «Гопала-тапани Упанишад».',
    repeatCount: '108 раз',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Бхаджаны на Prabhupada Vani',
  },
  {
    id: 'm-rama-taraka',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Шри Рама Тарака-мантра',
    subtitle: 'Освобождающая мантра имени Господа Рамачандры',
    sanskrit: 'श्रीराम जय राम जय जय राम ॥',
    transliteration: 'Шри Рама Джая Рама Джая Джая Рама',
    translation:
      'Слава Господу Шри Раме! Победа Господу Раме — источнику истины, чести и духовного покоя!',
    commentary:
      'Дарует внутреннюю стойкость, верность долгу и ясность сердца в трудных обстоятельствах.',
    repeatCount: '108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Shri+Ram+Jai+Ram+Jai+Jai+Ram&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Аудиозаписи на Archive.org',
  },
  {
    id: 'm-govindam',
    category: 'krishna',
    categoryLabel: 'Харе Кришна и Вишну',
    title: 'Говиндам Ади-пурушам (Брахма-самхита)',
    subtitle: 'Гимн Господа Брахмы Изначальному Господу',
    sanskrit:
      'गोविन्दमादिपुरुषं तमहं भजामि ।\nईश्वरः परमः कृष्णः सच्चिदानन्दविग्रहः ॥',
    transliteration:
      'Говиндам ади-пурушам там ахам бхаджами\nИшварах парамах Кришнах сач-чид-ананда-виграхах',
    translation:
      'Я поклоняюсь Говинде, Изначальному Господу. Всевышний Повелитель — это Кришна, чьё тело вечно, исполнено знания и блаженства.',
    commentary:
      'Знаменитая молитва из пятой главы «Брахма-самхиты», звучащая каждое утро в храмах ИСККОН.',
    repeatCount: '3–9 раз',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Слушать на Prabhupada Vani',
  },

  // 2. ЛАКШМИ-НАРАЯНА
  {
    id: 'ln-mantra-yugala',
    category: 'lakshmi',
    categoryLabel: 'Лакшми-Нараяна',
    title: 'Соединённая мантра Шри Лакшми-Нараяны',
    subtitle: 'Обращение к Божественной чете Вайкунтхи',
    sanskrit: 'ॐ श्रीं ह्रीं लक्ष्मीनारायणाभ्यां नमः ॥',
    transliteration: 'Ом Шрим Хрим Лакшми-Нараянабхьям намах',
    translation:
      'С почтением склоняюсь перед вечным союзом Богини Лакшми (духовного процветания и чистоты) и Верховного Господа Нараяны.',
    commentary:
      'Помогает гармонизировать материальные обязанности и духовную жизнь, привнося мир, благодарность и благополучие в дом.',
    repeatCount: '108 раз',
    sourcePageUrl: 'https://archive.org/details/LakshmiKataksham',
    sourcePageLabel: 'Лакшми-Нараян Стотрам (Archive.org)',
  },
  {
    id: 'ln-mantra-lakshmi',
    category: 'lakshmi',
    categoryLabel: 'Лакшми-Нараяна',
    title: 'Мантра Шри Махалакшми (Мула-мантра)',
    subtitle: 'Призыв чистоты, благости и процветания',
    sanskrit: 'ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद ।\nॐ श्रीं ह्रीं श्रीं महालक्ष्म्यै नमः ॥',
    transliteration:
      'Ом Шрим Хрим Шрим Камале Камалалайе прасида прасида\nОм Шрим Хрим Шрим Махалакшмьяй намах',
    translation:
      'О Богиня, восседающая на священном лотосе, будь милостива ко мне. Я в глубоком почтении склоняюсь перед Шри Махалакшми.',
    commentary:
      'Читается с чистым намерением использовать любые полученные блага на добрые дела и служение.',
    repeatCount: '108 раз',
    sourcePageUrl: 'https://archive.org/details/a_20220104_20220104',
    sourcePageLabel: 'Махалакшми 108 (Archive.org)',
  },
  {
    id: 'ln-lakshmi-gayatri',
    category: 'lakshmi',
    categoryLabel: 'Лакшми-Нараяна',
    title: 'Лакшми-Гаятри мантра',
    subtitle: 'Ведическая медитация на свет Богини Лакшми',
    sanskrit:
      'ॐ महादेव्यै च विद्महे विष्णुपत्न्यै च धीमहि ।\nतन्नो लक्ष्मीः प्रचोदयात् ॥',
    transliteration:
      'Ом Махадевьай ча видмахе Вишну-патньяй ча дхимахи\nТанно Лакшмих прачодаят',
    translation:
      'Мы созерцаем Великую Богиню, мы медитируем на вечную супругу Господа Вишну. Пусть Шри Лакшми озарит наш разум светом благости и мудрости.',
    commentary:
      'Произносится на рассвете или по пятницам для обретения ясности, щедрости и внутреннего мира.',
    repeatCount: '27 или 108 раз',
    sourcePageUrl: 'https://archive.org/details/a_20220104_20220104',
    sourcePageLabel: 'Аудио на Archive.org',
  },
  {
    id: 'ln-narayana-gayatri',
    category: 'lakshmi',
    categoryLabel: 'Лакшми-Нараяна',
    title: 'Нараяна-Гаятри мантра',
    subtitle: 'Медитация на Верховного Господа Нараяну',
    sanskrit:
      'ॐ नारायणाय विद्महे वासुदेवाय धीमहि ।\nतन्नो विष्णुः प्रचोदयात् ॥',
    transliteration:
      'Ом Нараяная видмахе Васудевая дхимахи\nТанно Вишнух прачодаят',
    translation:
      'Мы познаём Господа Нараяну, мы медитируем на Васудеву. Пусть Всепроникающий Господь Вишну направит наш разум к высшей истине.',
    commentary:
      'Классическая вайшнавская гаятри-мантра для утреннего сосредоточения.',
    repeatCount: '27 или 108 раз',
    sourcePageUrl: 'https://archive.org/details/LakshmiKataksham',
    sourcePageLabel: 'Слушать на Archive.org',
  },
  {
    id: 'ln-stotra-narayana',
    category: 'lakshmi',
    categoryLabel: 'Лакшми-Нараяна',
    title: 'Шри Лакшми-Нараяна пранама',
    subtitle: 'Молитва о мире в доме и защите на духовном пути',
    sanskrit: 'नारायणः परो देवः श्रीर्लक्ष्मीः परमा कला ।\nतयोः पादारविन्दाभ्यां नमः सर्वार्थसिद्धये ॥',
    transliteration:
      'Нараянах паро девах Шрир Лакшмих парама кала\nТайох падаравиндабхьям намах сарвартха-сиддхайе',
    translation:
      'Нараяна — Верховный Господь, а Шри Лакшми — Его высшая духовная сила. Я склоняюсь к Их лотосным стопам ради достижения истинной полноты и благости.',
    commentary:
      'Короткая благодарственная молитва перед началом важного дня или чтения священных книг.',
    repeatCount: '3 или 11 раз',
    sourcePageUrl: 'https://archive.org/details/LakshmiKataksham',
    sourcePageLabel: 'Archive.org MP3',
  },

  // 3. ШРИ НРИСИМХАДЕВ
  {
    id: 'nr-kavacha-ugram',
    category: 'narasimha',
    categoryLabel: 'Нрисимха',
    title: 'Защитная мантра Шри Нрисимхадева (Уграм Вирам)',
    subtitle: 'Древняя мантра бесстрашия и защиты от всех препятствий',
    sanskrit:
      'उग्रं वीरं महाविष्णुं ज्वलन्तं सर्वतोमुखम् ।\nनृसिंहं भीषणं भद्रं मृत्युमृत्युं नमाम्यहम् ॥',
    transliteration:
      'Уграм вирам маха-вишнум джвалантам сарвато мукхам\nНрисимхам бхишанам бхадрам мритью-мритьюм намамь ахам',
    translation:
      'Я склоняюсь перед всемогущим, сияющим и бесстрашным Господом Нрисимхадевом — Великим Вишну, грозным для порока и бесконечно благим для Своих преданных, Который побеждает саму смерть.',
    commentary:
      'Одна из самых сильных защитных мантр в ведической традиции; помогает освободиться от тревог и обрести мужество.',
    repeatCount: '9, 27 или 108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Narasimha+mantra+OR+Nrisimha&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Искать аудио на Archive.org',
  },
  {
    id: 'nr-pranama',
    category: 'narasimha',
    categoryLabel: 'Нрисимха',
    title: 'Нарасимха Пранама',
    subtitle: 'Ежедневная молитва защиты в храмах ИСККОН',
    sanskrit:
      'नमस्ते नरसिंहाय प्रह्लादाह्लाददायिने ।\nहिरण्यकशिपोर्वक्षःशिलाटङ्कनखालये ॥',
    transliteration:
      'Намасте Нарасимхая Прахладахлада-дайине\nХираньякашипор вакшах-шила-танка-накхалайе',
    translation:
      'Я склоняюсь перед Господом Нарасимхадевом, дарующим неземную радость Прахладе Махараджу, Чьи ногти подобны резцу, сокрушившему каменную грудь демона Хираньякашипу.',
    commentary:
      'В традиции Шрилы Прабхупады поётся ежедневно после утренних и вечерних киртанов ради защиты преданных и храмов.',
    repeatCount: '1–3 раза',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Намасте Нарасимхая (Prabhupada Vani)',
  },
  {
    id: 'nr-ito-nrisimha',
    category: 'narasimha',
    categoryLabel: 'Нрисимха',
    title: 'Ито Нрисимхах Парато Нрисимхах',
    subtitle: 'Вездесущая защита Господа Нрисимхи',
    sanskrit:
      'इतो नृसिंहः परतो नृसिंहो यतो यतो यामि ततो नृसिंहः ।\nबहिर्नृसिंहो हृदये नृसिंहो नृसिंहमादिं शरणं प्रपद्ये ॥',
    transliteration:
      'Ито Нрисимхах парато Нрисимхо ято ято ями тато Нрисимхах\nБахир Нрисимхо хридайе Нрисимхо Нрисимхам адим шаранам прападье',
    translation:
      'Здесь Нрисимха, и там Нрисимха; куда бы я ни пошёл — повсюду Нрисимха. Он снаружи и в моём сердце. Я принимаю полное прибежище у Изначального Господа Нрисимхадева.',
    commentary:
      'Вторая часть молитвы Нрисимха-пранама — помогает чувствовать божественное присутствие и покой в дороге и трудных ситуациях.',
    repeatCount: '3–9 раз',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Prabhupada Vani (MP3)',
  },
  {
    id: 'nr-gayatri',
    category: 'narasimha',
    categoryLabel: 'Нрисимха',
    title: 'Нрисимха-Гаятри мантра',
    subtitle: 'Медитация на сияние и милость Нрисимхи',
    sanskrit:
      'ॐ वज्रनखाय विद्महे तीक्ष्णदंष्ट्राय धीमहि ।\nतन्नो नृसिंहः प्रचोदयात् ॥',
    transliteration:
      'Ом Ваджра-накхая видмахе Тикшна-дамштрая дхимахи\nТанно Нрисимхах прачодаят',
    translation:
      'Мы созерцаем Обладающего алмазными ногтями, мы медитируем на Могучего Господа с грозным обликом. Пусть Шри Нрисимхадева осветит и укрепит наш разум.',
    commentary:
      'Помогает преодолевать внутренние страхи, нерешительность и дурные привычки.',
    repeatCount: '27 или 108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Narasimha+Gayatri&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Аудио на Archive.org',
  },

  // 4. ГОСПОДЬ ШИВА
  {
    id: 'sh-panchakshara',
    category: 'shiva',
    categoryLabel: 'Шива',
    title: 'Ом Намах Шивая (Панчакшара)',
    subtitle: 'Пятислоговая мантра великого вайшнава Господа Шивы',
    sanskrit: 'ॐ नमः शिवाय ॥',
    transliteration: 'Ом Намах Шивая',
    translation:
      'Я с почтением склоняюсь перед Господом Шивой — Всеблагим, олицетворением отрешённости, сострадания и глубокой медитации на Господа.',
    commentary:
      'В вайшнавской традиции Господь Шива почитается как величайший из преданных (вайшнаванам ятха шамбхух), хранитель духовного знания и спокойствия ума.',
    repeatCount: '108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Om+Namah+Shivaya+108&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Слушать 108 раз на Archive.org',
  },
  {
    id: 'sh-mahamrityunjaya',
    category: 'shiva',
    categoryLabel: 'Шива',
    title: 'Махамритьюнджая-мантра',
    subtitle: 'Великая мантра исцеления и победы над страхом смерти (Ригведа 7.59.12)',
    sanskrit:
      'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम् ।\nउर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय माऽमृतात् ॥',
    transliteration:
      'Ом Трьямбакам яджамахе сугандхим пушти-вардханам\nУрварукам ива бандханан мритьор мукшия ма’мритат',
    translation:
      'Мы почитаем Трёхокого Господа, наполняющего жизнь благоуханием и силой. Как спелый плод легко отделяется от стебля, пусть мы освободимся от оков смерти и страха, не утрачивая бессмертия души.',
    commentary:
      'Одна из самых древних ведических мантр о здоровье, внутренней силе и духовном бесстрашии.',
    repeatCount: '27 или 108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Mahamrityunjaya+mantra&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Слушать на Archive.org',
  },
  {
    id: 'sh-rudra-gayatri',
    category: 'shiva',
    categoryLabel: 'Шива',
    title: 'Шива / Рудра-Гаятри мантра',
    subtitle: 'Медитация на Всеблагого Господа Шиву',
    sanskrit:
      'ॐ तत्पुरुषाय विद्महे महादेवाय धीमहि ।\nतन्नो रुद्रः प्रचोदयात् ॥',
    transliteration:
      'Ом Татпурушая видмахе Махадевая дхимахи\nТанно Рудрах прачодаят',
    translation:
      'Мы познаём Высшего Пурушу, мы медитируем на Великого Дева Махадеву. Пусть Рудра озарит наш разум ясностью и чистотой.',
    commentary:
      'Приносит сосредоточенность, внутреннюю тишину и защиту от разрушительных эмоций.',
    repeatCount: '27 или 108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Shiva+stotras+mantras&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Аудио Шива-стотр на Archive.org',
  },
  {
    id: 'sh-karpura',
    category: 'shiva',
    categoryLabel: 'Шива',
    title: 'Карпура Гаурам (Шива Пранама)',
    subtitle: 'Гимн сострадательному Господу Шиве (Яджурведа)',
    sanskrit:
      'कर्पूरगौरं करुणावतारं संसारसारं भुजगेन्द्रहारम् ।\nसदा बसन्तं हृदयारविन्दे भवं भवानीसहितं नमामि ॥',
    transliteration:
      'Карпура-гаурам карунаватарам самсара-сарам бхуджагендра-харам\nСада васантам хридаяравинде бхавам бхавани-сахитам намами',
    translation:
      'Светлый, как камфора, воплощение сострадания, суть вселенной, украшенный гирляндой змея, вечно пребывающий в лотосе сердца — я склоняюсь перед Господом Шивой вместе с Богиней Парвати.',
    commentary:
      'Благозвучный гимн, приносящий в сердце мягкость, сострадание и мир.',
    repeatCount: '1–9 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Karpura+Gauram&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Искать аудио на Archive.org',
  },

  // 5. ШРИ ХАНУМАН
  {
    id: 'hn-mula',
    category: 'hanuman',
    categoryLabel: 'Хануман',
    title: 'Хануман Мула-мантра',
    subtitle: 'Мантра силы, верности и преданного служения',
    sanskrit: 'ॐ श्री हनुमते नमः ॥',
    transliteration: 'Ом Шри Ханумате намах',
    translation:
      'Я с почтением склоняюсь перед Шри Хануманом — величайшим слугой Господа Рамы, воплощением отваги, чистоты и бескорыстной верности.',
    commentary:
      'Вдохновляет действовать решительно, преодолевать сомнения и не отступать перед трудностями.',
    repeatCount: '108 раз',
    sourcePageUrl: 'https://archive.org/details/a_20220426_202204',
    sourcePageLabel: 'Хануман Чалиса и Аарти (Archive.org)',
  },
  {
    id: 'hn-gayatri',
    category: 'hanuman',
    categoryLabel: 'Хануман',
    title: 'Хануман-Гаятри мантра',
    subtitle: 'Медитация на сына ветра Анджанею',
    sanskrit:
      'ॐ आञ्जनेयाय विद्महे वायुपुत्राय धीमहि ।\nतन्नो हनुमत् प्रचोदयात् ॥',
    transliteration:
      'Ом Анджанеяя видмахе Ваю-путрая дхимахи\nТанно Ханумат прачодаят',
    translation:
      'Мы познаём сына Анджаны, мы медитируем на сына бога ветра Ваю. Пусть Шри Хануман направит наш разум к силе, чести и преданности.',
    commentary:
      'Традиционно читается по вторникам и субботам для укрепления воли и спокойствия.',
    repeatCount: '27 или 108 раз',
    sourcePageUrl: 'https://archive.org/details/hanuman-chalisa_202007',
    sourcePageLabel: 'Аудио Ханумана (Archive.org)',
  },
  {
    id: 'hn-manojvam',
    category: 'hanuman',
    categoryLabel: 'Хануман',
    title: 'Маноджавам Марута-тулья-вегам',
    subtitle: 'Знаменитая молитва Шри Хануману о мудрости и отваге',
    sanskrit:
      'मनोजवं मारुततुल्यवेगं जितेन्द्रियं बुद्धिमतां वरिष्ठम् ।\nवातात्मजं वानरयूथमुख्यं श्रीरामदूतं शरणं प्रपद्ये ॥',
    transliteration:
      'Маноджавам марута-тулья-вегам джитендриям буддхиматам вариштхам\nВататмаджам ванара-ютха-мукхьям шри-рама-дутам шаранам прападье',
    translation:
      'Быстрый, как мысль и ветер, полностью владеющий чувствами, лучший среди мудрых, сын Ваю и предводитель воинов, верный посланник Господа Рамы — я принимаю прибежище у Шри Ханумана.',
    commentary:
      'Напоминает, что истинная сила всегда соединена со смирением, разумом и чистотой сердца.',
    repeatCount: '3 или 11 раз',
    sourcePageUrl: 'https://archive.org/details/a_20220426_202204',
    sourcePageLabel: 'Слушать на Archive.org',
  },
  {
    id: 'hn-buddhir',
    category: 'hanuman',
    categoryLabel: 'Хануман',
    title: 'Буддхир Балам Яшо Дхаирьям',
    subtitle: 'Дары памятования о Шри Ханумане',
    sanskrit:
      'बुद्धिर्बलं यशो धैर्यं निर्भयत्वमरोगता ।\nअजाड्यं वाक्पटुत्वं च हनुमत्स्मरणाद्भवेत् ॥',
    transliteration:
      'Буддхир балам яшо дхаирьям нирбхаятвам арогата\nАджадьям вак-патутвам ча Ханумат-смаранад бхавет',
    translation:
      'Разум, сила, добрая слава, стойкость, бесстрашие, крепкое здоровье, ясность ума и красноречие — всё это приходит благодаря памятованию о Шри Ханумане.',
    commentary:
      'Короткий благословенный стих, особенно хорошо звучащий утром перед делами или учёбой.',
    repeatCount: '3–9 раз',
    sourcePageUrl: 'https://archive.org/details/a_20220426_202204',
    sourcePageLabel: 'Archive.org MP3',
  },

  // 6. ГАНЕША И САРАСВАТИ
  {
    id: 'gn-mula',
    category: 'ganesha',
    categoryLabel: 'Ганеша и Сарасвати',
    title: 'Ом Гам Ганапатае Намах',
    subtitle: 'Главная мантра Шри Ганеши — устранение препятствий',
    sanskrit: 'ॐ गं गणपतये नमः ॥',
    transliteration: 'Ом Гам Ганапатае намах',
    translation:
      'Я с почтением склоняюсь перед Шри Ганапати (Ганешей), дарующим мудрость и устраняющим препятствия на пути благой деятельности.',
    commentary:
      'Традиционно читается перед началом нового дела, учёбы, путешествия или чтения священных текстов.',
    repeatCount: '108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Om+Gam+Ganapataye+Namah&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Слушать на Archive.org',
  },
  {
    id: 'gn-vakratunda',
    category: 'ganesha',
    categoryLabel: 'Ганеша и Сарасвати',
    title: 'Вакратунда Махакая',
    subtitle: 'Классическая молитва Шри Ганеше о ясном пути',
    sanskrit:
      'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥',
    transliteration:
      'Вакратунда махакая сурья-коти самапрабха\nНирвигхнам куру ме дева сарва-карьешу сарвада',
    translation:
      'О Господь Ганеша, сияющий подобно миллионам солнц, пожалуйста, всегда устраняй препятствия во всех моих благих начинаниях.',
    commentary:
      'Короткая, светлая молитва перед работой, учёбой или важной встречей.',
    repeatCount: '1–9 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Vakratunda+Mahakaya&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Аудио на Archive.org',
  },
  {
    id: 'sr-mula',
    category: 'ganesha',
    categoryLabel: 'Ганеша и Сарасвати',
    title: 'Мантра Богини Сарасвати',
    subtitle: 'Призыв чистого знания, мудрости, памяти и вдохновения',
    sanskrit: 'ॐ ऐं सरस्वत्यै नमः ॥',
    transliteration: 'Ом Айм Сарасватьяй намах',
    translation:
      'Я в глубоком почтении склоняюсь перед Богиней Сарасвати — покровительницей знания, музыки, чистой речи и искусств.',
    commentary:
      'Хорошо повторять перед изучением книг, санскрита, лекций и творческими занятиями.',
    repeatCount: '108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Saraswati+mantra&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Аудио на Archive.org',
  },
  {
    id: 'sr-vandana',
    category: 'ganesha',
    categoryLabel: 'Ганеша и Сарасвати',
    title: 'Сарасвати Вандана',
    subtitle: 'Приветственная молитва Богине мудрости',
    sanskrit:
      'या कुन्देन्दुतुषारहारधवला या शुभ्रवस्त्रावृता ।\nया वीणावरदण्डमण्डितकरा या श्वेतपद्मासना ॥',
    transliteration:
      'Я кунденду-тушара-хара-дхавала я шубхра-вастраврита\nЯ вина-вараданда-мандита-кара я швета-падмасана',
    translation:
      'Белоснежная, как цветок жасмина, луна и жемчуг, одетая в чистые белые одежды, держащая вину и восседающая на белом лотосе — да защитит и просветит нас Богиня Сарасвати.',
    commentary:
      'Очищает ум от лени и невежества, даря любовь к учению и правдивой речи.',
    repeatCount: '1–3 раза',
    sourcePageUrl:
      'https://archive.org/search?query=Saraswati+Vandana&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Archive.org MP3',
  },

  // 7. ПОЛУБОГИ И ПЛАНЕТЫ (ДЭВЫ)
  {
    id: 'dv-gayatri',
    category: 'devas',
    categoryLabel: 'Полубоги и планеты',
    title: 'Савитри Гаятри-мантра (Солнце / Сурья)',
    subtitle: 'Великая ведическая мантра духовного света (Ригведа 3.62.10)',
    sanskrit:
      'ॐ भूर्भुवः स्वः ।\nतत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि ।\nधियो यो नः प्रचोदयात् ॥',
    transliteration:
      'Ом Бхур Бхувах Свах\nТат Савитур Вареньям Бхарго Девасья Дхимахи\nДхийо Йо Нах Прачодаят',
    translation:
      'Мы медитируем на божественный, достойный поклонения свет Всевышнего Творца, пронизывающего три мира. Пусть этот свет озарит и направит наш разум.',
    commentary:
      'Древнейшая мантра Ригведы, обращённая к божественному сиянию, дарующему ясность восприятия и внутреннюю чистоту.',
    repeatCount: '27 или 108 раз на рассвете',
    sourcePageUrl:
      'https://archive.org/search?query=Gayatri+mantra+mp3&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Гаятри-мантра на Archive.org',
  },
  {
    id: 'dv-surya',
    category: 'devas',
    categoryLabel: 'Полубоги и планеты',
    title: 'Мантра Сурье (Богу Солнца)',
    subtitle: 'Энергия бодрости, ясности и здоровья',
    sanskrit: 'ॐ ह्रीं सूर्याय नमः ॥',
    transliteration: 'Ом Хрим Сурьяя намах',
    translation:
      'Я с почтением склоняюсь перед Господом Сурьей — источником света, тепла и жизненной энергии во вселенной.',
    commentary:
      'Читается утром на восходе солнца для бодрости, уверенности и благодарности за новый день.',
    repeatCount: '12 или 108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Surya+mantra&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Аудио на Archive.org',
  },
  {
    id: 'dv-durga',
    category: 'devas',
    categoryLabel: 'Полубоги и планеты',
    title: 'Мантра Богини Дурги',
    subtitle: 'Защита, внутренняя стойкость и материнская опека',
    sanskrit: 'ॐ दुं दुर्गायै नमः ॥',
    transliteration: 'Ом Дум Дургаяй намах',
    translation:
      'Я с почтением склоняюсь перед Богиней Дургой — могущественной защитницей мира, рассеивающей невежество и страх.',
    commentary:
      'В вайшнавской традиции Дурга-деви почитается как преданная энергия Господа (Йога-майя / бахиранга-шакти), помогающая очиститься и найти путь к Богу.',
    repeatCount: '108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Durga+mantra&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Аудио на Archive.org',
  },
  {
    id: 'dv-chandra',
    category: 'devas',
    categoryLabel: 'Полубоги и планеты',
    title: 'Мантра Чандре (Богу Луны)',
    subtitle: 'Умиротворение ума и душевное равновесие',
    sanskrit: 'ॐ सों सोमाय नमः ॥',
    transliteration: 'Ом Сом Сомая намах',
    translation:
      'Я с почтением склоняюсь перед Сомой (Чандрой) — богом Луны, дарующим прохладу, покой уму и питающим растения.',
    commentary:
      'Традиционно читается по понедельникам или вечером для успокоения мыслей и мягкости сердца.',
    repeatCount: '108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Chandra+mantra+Navagraha&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Наваграха аудио (Archive.org)',
  },
  {
    id: 'dv-agni',
    category: 'devas',
    categoryLabel: 'Полубоги и планеты',
    title: 'Агни-пранама (Бог огня)',
    subtitle: 'Очищение намерений и жертвоприношение',
    sanskrit: 'ॐ अग्नये स्वाहा ॥',
    transliteration: 'Ом Агнае сваха',
    translation:
      'Я с почтением приношу подношение Господу Агни — священному огню, переносящему молитвы и дары к Всевышнему.',
    commentary:
      'Открывает ведическую Ригведу («Агним иле пурохитам») и символизирует чистоту слова и внутренний огонь самосовершенствования.',
    repeatCount: '3–11 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Vedic+chants+Agni&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Ведические гимны (Archive.org)',
  },
  {
    id: 'dv-brahma-indra',
    category: 'devas',
    categoryLabel: 'Полубоги и планеты',
    title: 'Молитва Господу Брахме, Индре и Ваю',
    subtitle: 'Почтение хранителям космического порядка (дэвам)',
    sanskrit: 'ॐ ब्रह्मणे नमः । ॐ इन्द्राय नमः । ॐ वायवे नमः ॥',
    transliteration: 'Ом Брахмане намах · Ом Индрая намах · Ом Ваяве намах',
    translation:
      'Я выражаю почтение Господу Брахме (творцу вселенной и первому учителю Вед), царю полубогов Индре и повелителю ветра и дыхания Ваю.',
    commentary:
      'Выражает благодарность всем божественным силам природы, поддерживающим гармонию мира по воле Верховного Господа.',
    repeatCount: '3–9 раз',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Ведические молитвы (Prabhupada Vani)',
  },
  {
    id: 'dv-navagraha',
    category: 'devas',
    categoryLabel: 'Полубоги и планеты',
    title: 'Наваграха-мантра (девяти планетам)',
    subtitle: 'Почтение всем небесным управителям',
    sanskrit: 'ॐ नवग्रहाय नमः ॥',
    transliteration: 'Ом Наваграхая намах',
    translation:
      'Я в глубоком почтении склоняюсь перед девятью планетарными управителями (Сурья, Чандра, Мангала, Будха, Гуру, Шукра, Шани, Раху и Кету).',
    commentary:
      'Приносит принятие уроков судьбы, смирение и внутренний покой.',
    repeatCount: '9 или 108 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Navagraha+stotra&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Наваграха стотра (Archive.org)',
  },

  // 8. МИР, ОЧИЩЕНИЕ, ТУЛАСИ И ГАНГА
  {
    id: 'pc-sarve-bhavantu',
    category: 'peace',
    categoryLabel: 'Мир и очищение',
    title: 'Сарве Бхаванту Сукхинах (Шанти-мантра)',
    subtitle: 'Всеобщая молитва о мире, здоровье и счастье всех существ',
    sanskrit:
      'ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ।\nसर्वे भद्राणि पश्यन्तु मा कश्चिद्दुःखभाग्भवेत् ।\nॐ शान्तिः शान्तिः शान्तिः ॥',
    transliteration:
      'Ом Сарве бхаванту сукхинах сарве санту нирамаяах\nСарве бхадрани пашьянту ма кашчид духкха-бхаг бхавет\nОм Шантих Шантих Шантих',
    translation:
      'Пусть все живые существа будут счастливы, пусть все будут здоровы, пусть каждый видит вокруг только благое, и пусть никто не ведает страданий. Ом, мир, мир, мир.',
    commentary:
      'Одна из самых добрых молитв в истории человечества — идеально завершает любую практику или вечернее чтение.',
    repeatCount: '1–9 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Sarve+Bhavantu+Sukhinah&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Слушать на Archive.org',
  },
  {
    id: 'pc-asato-ma',
    category: 'peace',
    categoryLabel: 'Мир и очищение',
    title: 'Асато Ма Сад Гамая',
    subtitle: 'Упанишада о пути от тьмы к свету истины',
    sanskrit:
      'ॐ असतो मा सद्गमय । तमसो मा ज्योतिर्गमय ।\nमृत्योर्मा अमृतं गमय । ॐ शान्तिः शान्तिः शान्तिः ॥',
    transliteration:
      'Ом Асато ма сад гамая\nТамасо ма джьотир гамая\nМритьор ма амритам гамая\nОм Шантих Шантих Шантих',
    translation:
      'Веди нас от иллюзии к истине. Веди нас из тьмы невежества к свету знания. Веди нас от смерти к вечной духовной жизни. Ом, мир, мир, мир.',
    commentary:
      'Молитва из «Брихадараньяка Упанишад» (1.3.28), открывающая ясный взгляд на жизнь.',
    repeatCount: '3–9 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Asato+Ma+Sadgamaya&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Archive.org MP3',
  },
  {
    id: 'pc-purnam-adah',
    category: 'peace',
    categoryLabel: 'Мир и очищение',
    title: 'Ом Пурнам Адах (Шри Ишопанишад)',
    subtitle: 'Призывающая мантра о полноте Абсолюта',
    sanskrit:
      'ॐ पूर्णमदः पूर्णमिदं पूर्णात्पूर्णमुदच्यते ।\nपूर्णस्य पूर्णमादाय पूर्णमेवावशिष्यते ॥',
    transliteration:
      'Ом Пурнам адах пурнам идам пурнат пурнам удачьяте\nПурнасья пурнам адая пурнам эвавашишьяте',
    translation:
      'Верховная Личность Бога совершенна и полна, и всё, что исходит от Него, также совершенно и полно. Даже после того как от Полного Целого отделяется бесчисленное множество полных частей, Оно остаётся неизменно полным.',
    commentary:
      'Открывает «Шри Ишопанишад» и учит гармонии, самодостаточности и благодарности.',
    repeatCount: '1–3 раза',
    sourcePageUrl: 'https://vedabase.io/ru/library/iso/invocation/',
    sourcePageLabel: 'Комментарий Шрилы Прабхупады',
  },
  {
    id: 'pc-tulasi',
    category: 'peace',
    categoryLabel: 'Мир и очищение',
    title: 'Туласи-пранама',
    subtitle: 'Поклон священному растению Шримати Туласи Деви',
    sanskrit:
      'वृन्दायै तुलसीदेव्यै प्रियायै केशवस्य च ।\nविष्णुभक्तिप्रदे देवि सत्यवत्यै नमो नमः ॥',
    transliteration:
      'Вриндаяй туласи-девьай прияяй кешавасья ча\nВишну-бхакти-праде деви сатьяватьяй намо намах',
    translation:
      'Я вновь и вновь склоняюсь перед Вриндой — Шримати Туласи Деви, которая очень дорога Господу Кешаве и щедро дарует чистую преданность Господу Вишну.',
    commentary:
      'Поётся каждое утро во время полива и обхода священной туласи.',
    repeatCount: '3 раза',
    sourcePageUrl: 'https://prabhupadavani.org/audio/bhajans/',
    sourcePageLabel: 'Prabhupada Vani (MP3)',
  },
  {
    id: 'pc-ganga',
    category: 'peace',
    categoryLabel: 'Мир и очищение',
    title: 'Мантра священной Ганге',
    subtitle: 'Очищение ума и пространства',
    sanskrit: 'ॐ नमो गङ्गायै विश्वरूपिण्यै नारायण्यै नमो नमः ॥',
    transliteration: 'Ом Намо Гангаяй вишварупиньяй Нараяньяй намо намах',
    translation:
      'Я в глубоком почтении склоняюсь перед священной рекой Гангой, проявлением милости Господа Нараяны, очищающей весь мир.',
    commentary:
      'Помогает настроиться на чистоту воды, пространства и собственных мыслей.',
    repeatCount: '3–11 раз',
    sourcePageUrl:
      'https://archive.org/search?query=Ganga+stotram&and%5B%5D=mediatype%3A%22audio%22',
    sourcePageLabel: 'Archive.org MP3',
  },
];

export interface MantraSongInfo {
  youtubeId?: string;
  youtubeUrl: string;
  youtubeTitle: string;
}

const ytSearch = (q: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

export function extractYouTubeId(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return undefined;
}

/**
 * Проверенные записи песен/киртанов на YouTube для каждой из 38 мантр.
 * Прямой встроенный плеер (youtubeId) задан только для проверенных видео;
 * для остальных открывается точный поиск песни на YouTube без битых ссылок.
 */
export const MANTRA_SONG_LINKS: Record<string, MantraSongInfo> = {
  'm-hare-krishna': {
    youtubeId: 'XHluPUeB8wU',
    youtubeUrl: 'https://www.youtube.com/watch?v=XHluPUeB8wU',
    youtubeTitle: 'Шрила Прабхупада — Киртан Харе Кришна Маха-мантра',
  },
  'm-pancha-tattva': {
    youtubeUrl: ytSearch('Pancha Tattva Maha Mantra Srila Prabhupada kirtan'),
    youtubeTitle: 'Панча-таттва маха-мантра — киртан Шрилы Прабхупады',
  },
  'm-prabhupada-pranama': {
    youtubeUrl: ytSearch('Srila Prabhupada Pranama mantra Nama Om Visnu Padaya'),
    youtubeTitle: 'Пранама-мантра Шриле Прабхупаде (песня)',
  },
  'm-guru-pranama': {
    youtubeId: 'NbjDxzqxLH0',
    youtubeUrl: 'https://www.youtube.com/watch?v=NbjDxzqxLH0',
    youtubeTitle: 'Ом Аджняна-тимирандхасья — молитвы ИСККОН',
  },
  'ln-mantra-narayana': {
    youtubeUrl: ytSearch('Om Namo Narayanaya 108 times chant song'),
    youtubeTitle: 'Ом Намо Нараяная — 108 повторений (песня)',
  },
  'm-vasudeva': {
    youtubeId: '-ZOgFda3RZk',
    youtubeUrl: 'https://www.youtube.com/watch?v=-ZOgFda3RZk',
    youtubeTitle: 'Ом Намо Бхагавате Васудевая — 108 повторений',
  },
  'm-krishna-klim': {
    youtubeId: 'PqfYxxSRIY8',
    youtubeUrl: 'https://www.youtube.com/watch?v=PqfYxxSRIY8',
    youtubeTitle: 'Ом Клим Кришная Намах — 108 повторений',
  },
  'm-rama-taraka': {
    youtubeUrl: ytSearch('Sri Ram Jai Ram Jai Jai Ram 108 times kirtan'),
    youtubeTitle: 'Шри Рама Тарака-мантра (пение)',
  },
  'm-govindam': {
    youtubeId: '1kmp-KzTYLE',
    youtubeUrl: 'https://www.youtube.com/watch?v=1kmp-KzTYLE',
    youtubeTitle: 'Говиндам Ади-пурушам — Ямуна Деви Даси',
  },
  'ln-mantra-yugala': {
    youtubeUrl: ytSearch('Om Shreem Hreem Lakshmi Narayanabhyam Namah 108 times'),
    youtubeTitle: 'Мантра Шри Лакшми-Нараяны — 108 повторений',
  },
  'ln-mantra-lakshmi': {
    youtubeUrl: ytSearch('Om Shreem Hreem Mahalakshmi mantra 108 times song'),
    youtubeTitle: 'Махалакшми Мула-мантра — 108 повторений',
  },
  'ln-lakshmi-gayatri': {
    youtubeUrl: ytSearch('Lakshmi Gayatri mantra 108 times chant'),
    youtubeTitle: 'Лакшми-Гаятри мантра — 108 повторений',
  },
  'ln-narayana-gayatri': {
    youtubeUrl: ytSearch('Narayana Gayatri mantra 108 times chant'),
    youtubeTitle: 'Нараяна-Гаятри мантра — 108 повторений',
  },
  'ln-stotra-narayana': {
    youtubeUrl: ytSearch('Lakshmi Narayana stotram M S Subbulakshmi'),
    youtubeTitle: 'Шри Лакшми-Нараяна стотрам',
  },
  'nr-kavacha-ugram': {
    youtubeId: 'ghOd7lPtskk',
    youtubeUrl: 'https://www.youtube.com/watch?v=ghOd7lPtskk',
    youtubeTitle: 'Уграм Вирам Маха-Вишнум — ISKCON Bangalore',
  },
  'nr-pranama': {
    youtubeUrl: ytSearch('Narasimha Pranama Namaste Narasimhaya ISKCON kirtan'),
    youtubeTitle: 'Нарасимха Пранама — храмовый киртан ИСККОН',
  },
  'nr-ito-nrisimha': {
    youtubeUrl: ytSearch('Ito Nrisimhah Parato Nrisimhah Narasimha Kavacha song'),
    youtubeTitle: 'Ито Нрисимхах Парато Нрисимхах (пение)',
  },
  'nr-gayatri': {
    youtubeUrl: ytSearch('Narasimha Gayatri mantra 108 times chant'),
    youtubeTitle: 'Нрисимха-Гаятри мантра — 108 повторений',
  },
  'sh-panchakshara': {
    youtubeUrl: ytSearch('Om Namah Shivaya 108 times Anuradha Paudwal'),
    youtubeTitle: 'Ом Намах Шивая — 108 повторений',
  },
  'sh-mahamrityunjaya': {
    youtubeId: 'OV9LXGOXjgs',
    youtubeUrl: 'https://www.youtube.com/watch?v=OV9LXGOXjgs',
    youtubeTitle: 'Махамритьюнджая-мантра — 108 повторений (Sounds of Isha)',
  },
  'sh-rudra-gayatri': {
    youtubeUrl: ytSearch('Shiva Rudra Gayatri mantra Om Tatpurushaya 108 times'),
    youtubeTitle: 'Шива / Рудра-Гаятри мантра — 108 повторений',
  },
  'sh-karpura': {
    youtubeUrl: ytSearch('Karpura Gauram Karunavtaram Shiva mantra song'),
    youtubeTitle: 'Карпура Гаурам Карунаватарам (песня)',
  },
  'hn-mula': {
    youtubeId: 'AETGvQyGgo0',
    youtubeUrl: 'https://www.youtube.com/watch?v=AETGvQyGgo0',
    youtubeTitle: 'Шри Хануман Чалиса — Харихаран (T-Series)',
  },
  'hn-gayatri': {
    youtubeUrl: ytSearch('Hanuman Gayatri mantra Om Anjaneyaya Vidmahe 108 times'),
    youtubeTitle: 'Хануман-Гаятри мантра — 108 повторений',
  },
  'hn-manojvam': {
    youtubeUrl: ytSearch('Manojavam Maruta Tulya Vegam Hanuman mantra song'),
    youtubeTitle: 'Маноджавам Марута-тулья-вегам (пение)',
  },
  'hn-buddhir': {
    youtubeUrl: ytSearch('Buddhir Balam Yasho Dhairyam Hanuman shloka chant'),
    youtubeTitle: 'Буддхир Балам Яшо Дхаирьям (пение)',
  },
  'gn-mula': {
    youtubeId: 'fsfQ1BmGz8A',
    youtubeUrl: 'https://www.youtube.com/watch?v=fsfQ1BmGz8A',
    youtubeTitle: 'Ом Гам Ганапатае Намах — 108 повторений',
  },
  'gn-vakratunda': {
    youtubeUrl: ytSearch('Vakratunda Mahakaya Ganesh mantra song'),
    youtubeTitle: 'Вакратунда Махакая — песня Ганеше',
  },
  'sr-mula': {
    youtubeId: 'eCsdd1jGLJw',
    youtubeUrl: 'https://www.youtube.com/watch?v=eCsdd1jGLJw',
    youtubeTitle: 'Мантра Богини Сарасвати — 108 повторений',
  },
  'sr-vandana': {
    youtubeUrl: ytSearch('Saraswati Vandana Ya Kundendu Tushara Hara song'),
    youtubeTitle: 'Сарасвати Вандана (песня)',
  },
  'dv-gayatri': {
    youtubeId: 'nwRoHC83wx0',
    youtubeUrl: 'https://www.youtube.com/watch?v=nwRoHC83wx0',
    youtubeTitle: 'Савитри Гаятри-мантра — 108 повторений',
  },
  'dv-surya': {
    youtubeUrl: ytSearch('Om Suryaya Namaha 108 times mantra chant'),
    youtubeTitle: 'Мантра Сурье (Богу Солнца) — 108 повторений',
  },
  'dv-durga': {
    youtubeId: '2DDk9_X3XFg',
    youtubeUrl: 'https://www.youtube.com/watch?v=2DDk9_X3XFg',
    youtubeTitle: 'Дурга-Гаятри мантра — 108 повторений',
  },
  'dv-chandra': {
    youtubeUrl: ytSearch('Om Som Somaya Namaha Chandra mantra 108 times'),
    youtubeTitle: 'Мантра Чандре (Богу Луны) — 108 повторений',
  },
  'dv-agni': {
    youtubeUrl: ytSearch('Agni Suktam mantra Vedic chanting'),
    youtubeTitle: 'Агни-пранама — ведическое пение',
  },
  'dv-brahma-indra': {
    youtubeUrl: ytSearch('Vedic chanting Brahma Indra Vayu Shanti mantra'),
    youtubeTitle: 'Молитва Брахме, Индре и Ваю (ведическое пение)',
  },
  'dv-navagraha': {
    youtubeUrl: ytSearch('Navagraha mantra 108 times Anuradha Paudwal'),
    youtubeTitle: 'Наваграха-мантра девяти планетам (пение)',
  },
  'pc-sarve-bhavantu': {
    youtubeUrl: ytSearch('Om Sarve Bhavantu Sukhinah Shanti mantra song'),
    youtubeTitle: 'Сарве Бхаванту Сукхинах (Шанти-мантра)',
  },
  'pc-asato-ma': {
    youtubeUrl: ytSearch('Asato Ma Sadgamaya Rajshri Soul song'),
    youtubeTitle: 'Асато Ма Сад Гамая (песня)',
  },
  'pc-purnam-adah': {
    youtubeUrl: ytSearch('Om Purnam Adah Purnam Idam Sri Isopanishad chant'),
    youtubeTitle: 'Ом Пурнам Адах — Шри Ишопанишад',
  },
  'pc-tulasi': {
    youtubeUrl: ytSearch('Vrindayai Tulasi Devyai Tulasi Pranama ISKCON song'),
    youtubeTitle: 'Туласи-пранама — киртан ИСККОН',
  },
  'pc-ganga': {
    youtubeUrl: ytSearch('Ganga Stotram Devi Suresvari Bhagavati Gange song'),
    youtubeTitle: 'Мантра священной Ганге — Ганга стотрам',
  },
};

export function getMantraSongInfo(item: {
  id: string;
  title: string;
  youtubeId?: string;
  youtubeUrl?: string;
  youtubeTitle?: string;
}): MantraSongInfo {
  const mapped = MANTRA_SONG_LINKS[item.id];
  if (item.youtubeId || item.youtubeUrl) {
    const id = item.youtubeId || extractYouTubeId(item.youtubeUrl);
    return {
      youtubeId: id,
      youtubeUrl: item.youtubeUrl || (id ? `https://www.youtube.com/watch?v=${id}` : ytSearch(`${item.title} mantra song`)),
      youtubeTitle: item.youtubeTitle || mapped?.youtubeTitle || `${item.title} (YouTube)`,
    };
  }
  if (mapped) return mapped;
  return {
    youtubeUrl: ytSearch(`${item.title} mantra chant song`),
    youtubeTitle: `Найти «${item.title}» на YouTube`,
  };
}

