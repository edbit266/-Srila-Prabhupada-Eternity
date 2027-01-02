export type VedicThemeId = 'prabhupada' | 'narayana' | 'thakur' | 'lakshmi' | 'vrindavan';

export interface VedicThemeMeta {
  id: VedicThemeId;
  name: string;
  subtitle: string;
  description: string;
  defaultMode: 'light' | 'dark';
  metaColorLight: string;
  metaColorDark: string;
  swatches: [string, string, string, string]; // canvas, accent, secondary, tertiary
  previewBg: string;
  previewInk: string;
  previewMuted: string;
  previewAccent: string;
  previewCard: string;
}

export const VEDIC_THEME_STORAGE_KEY = 'et_vedic_theme';

export const VEDIC_THEMES: VedicThemeMeta[] = [
  {
    id: 'prabhupada',
    name: 'Шрила Прабхупада',
    subtitle: 'Шафран, сандал и храмовое золото',
    description: 'Тёплая благостная палитра древних писаний, огня светильников и цветов бархатцев.',
    defaultMode: 'light',
    metaColorLight: '#9E3E12',
    metaColorDark: '#1A120C',
    swatches: ['#FBF5E8', '#A84214', '#6E2038', '#1B554C'],
    previewBg: 'linear-gradient(135deg, #FBF5E8 0%, #F2DEC0 55%, #E7C298 100%)',
    previewInk: '#241A12',
    previewMuted: '#614F3D',
    previewAccent: '#A84214',
    previewCard: '#FFFDF9',
  },
  {
    id: 'narayana',
    name: 'Шри Нараяна',
    subtitle: 'Сапфир Вайкунтхи и небесное золото',
    description: 'Величественные оттенки лотосового неба, молочного океана и сияния Сударшаны.',
    defaultMode: 'light',
    metaColorLight: '#1B4D9C',
    metaColorDark: '#0D1729',
    swatches: ['#EFF4FB', '#1B4D9C', '#9A670E', '#0E6375'],
    previewBg: 'linear-gradient(135deg, #EFF4FB 0%, #D5E4F7 55%, #BDD4F2 100%)',
    previewInk: '#11203B',
    previewMuted: '#435A7E',
    previewAccent: '#1B4D9C',
    previewCard: '#FAFDFE',
  },
  {
    id: 'thakur',
    name: 'Бхактивинода Тхакур',
    subtitle: 'Изумрудный Маяпур и воды Ганги',
    description: 'Свежая роща туласи, утренний берег Ганги и благородная латунь старых фолиантов.',
    defaultMode: 'light',
    metaColorLight: '#17664A',
    metaColorDark: '#0D1D16',
    swatches: ['#EEF6F1', '#17664A', '#8C5314', '#2B5B78'],
    previewBg: 'linear-gradient(135deg, #EEF6F1 0%, #CFE8D8 55%, #B4DAC3 100%)',
    previewInk: '#12261C',
    previewMuted: '#426152',
    previewAccent: '#17664A',
    previewCard: '#F9FDFA',
  },
  {
    id: 'lakshmi',
    name: 'Шри Лакшми',
    subtitle: 'Розовый лотос, рубин и шампань',
    description: 'Сочное и светлое сочетание лепестков лотоса, рубинового сияния и тёплого золота.',
    defaultMode: 'light',
    metaColorLight: '#A1264D',
    metaColorDark: '#200F15',
    swatches: ['#FCF1F2', '#A1264D', '#996312', '#235E5A'],
    previewBg: 'linear-gradient(135deg, #FCF1F2 0%, #F5D5DC 55%, #EABAC5 100%)',
    previewInk: '#2E141B',
    previewMuted: '#6E434E',
    previewAccent: '#A1264D',
    previewCard: '#FFFAFB',
  },
  {
    id: 'vrindavan',
    name: 'Вриндаван Ночь',
    subtitle: 'Ночная Ямуна, перо павлина и лампады',
    description: 'Глубокая вечерняя атмосфера с мягким индиго, бирюзовым блеском и огнями гирлянд.',
    defaultMode: 'dark',
    metaColorLight: '#0E1120',
    metaColorDark: '#0E1120',
    swatches: ['#0E1120', '#F2A949', '#57D2C6', '#E685A5'],
    previewBg: 'linear-gradient(135deg, #0E1120 0%, #1C2344 55%, #16383E 100%)',
    previewInk: '#F1F3FA',
    previewMuted: '#A9B4D4',
    previewAccent: '#F2A949',
    previewCard: '#161B31',
  },
];

export function isVedicThemeId(value: string | null | undefined): value is VedicThemeId {
  return (
    value === 'prabhupada' ||
    value === 'narayana' ||
    value === 'thakur' ||
    value === 'lakshmi' ||
    value === 'vrindavan'
  );
}

export function getVedicThemeMeta(id: VedicThemeId): VedicThemeMeta {
  return VEDIC_THEMES.find((t) => t.id === id) ?? VEDIC_THEMES[0];
}
