export type CalendarEventKind = 'ekadashi' | 'festival' | 'lunar' | 'parana';

export interface CalendarEvent {
  id: string;
  dateKey: string; // YYYY-MM-DD
  kind: CalendarEventKind;
  title: string;
  subtitle: string;
  description: string;
  fastInfo?: string;
  paranaWindow?: string;
  masaName: string;
  tithiName: string;
  isFastDay: boolean;
}

export interface CityPreset {
  city: string;
  country: string;
  admin1?: string;
  lat: number;
  lon: number;
  utcOffsetHours: number;
  timezone?: string;
}

export interface CalendarSettings {
  country: string;
  city: string;
  lat: number;
  lon: number;
  utcOffsetHours: number;
  timezone?: string;
  sameDayAlert: boolean;
  sameDayTime: string; // HH:MM
  dayBeforeAlert: boolean;
  dayBeforeTime: string; // HH:MM
  festivalAlerts: boolean;
}

export const CITY_PRESETS: CityPreset[] = [
  // Россия
  { country: 'Россия', city: 'Москва', lat: 55.7558, lon: 37.6173, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Санкт-Петербург', lat: 59.9343, lon: 30.3351, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Новосибирск', lat: 55.0084, lon: 82.9357, utcOffsetHours: 7, timezone: 'Asia/Novosibirsk' },
  { country: 'Россия', city: 'Екатеринбург', lat: 56.8389, lon: 60.6057, utcOffsetHours: 5, timezone: 'Asia/Yekaterinburg' },
  { country: 'Россия', city: 'Казань', lat: 55.7961, lon: 49.1064, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Нижний Новгород', lat: 56.2965, lon: 43.9361, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Челябинск', lat: 55.1644, lon: 61.4368, utcOffsetHours: 5, timezone: 'Asia/Yekaterinburg' },
  { country: 'Россия', city: 'Самара', lat: 53.1959, lon: 50.1002, utcOffsetHours: 4, timezone: 'Europe/Samara' },
  { country: 'Россия', city: 'Уфа', lat: 54.7388, lon: 55.9721, utcOffsetHours: 5, timezone: 'Asia/Yekaterinburg' },
  { country: 'Россия', city: 'Ростов-на-Дону', lat: 47.2357, lon: 39.7015, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Краснодар', lat: 45.0355, lon: 38.9753, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Пермь', lat: 58.0105, lon: 56.2502, utcOffsetHours: 5, timezone: 'Asia/Yekaterinburg' },
  { country: 'Россия', city: 'Воронеж', lat: 51.672, lon: 39.1843, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Сочи', lat: 43.6028, lon: 39.7342, utcOffsetHours: 3, timezone: 'Europe/Moscow' },
  { country: 'Россия', city: 'Красноярск', lat: 56.0153, lon: 92.8932, utcOffsetHours: 7, timezone: 'Asia/Krasnoyarsk' },
  { country: 'Россия', city: 'Омск', lat: 54.9885, lon: 73.3242, utcOffsetHours: 6, timezone: 'Asia/Omsk' },
  { country: 'Россия', city: 'Томск', lat: 56.4846, lon: 84.9482, utcOffsetHours: 7, timezone: 'Asia/Tomsk' },
  { country: 'Россия', city: 'Иркутск', lat: 52.2869, lon: 104.305, utcOffsetHours: 8, timezone: 'Asia/Irkutsk' },
  { country: 'Россия', city: 'Владивосток', lat: 43.1155, lon: 131.8855, utcOffsetHours: 10, timezone: 'Asia/Vladivostok' },
  { country: 'Россия', city: 'Калининград', lat: 54.7104, lon: 20.4522, utcOffsetHours: 2, timezone: 'Europe/Kaliningrad' },
  // Украина
  { country: 'Украина', city: 'Киев', lat: 50.4501, lon: 30.5234, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Одесса', lat: 46.4825, lon: 30.7233, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Львов', lat: 49.8397, lon: 24.0297, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Днепр', lat: 48.4647, lon: 35.0462, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Харьков', lat: 49.9935, lon: 36.2304, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Запорожье', lat: 47.8388, lon: 35.1396, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Винница', lat: 49.2331, lon: 28.4682, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Полтава', lat: 49.5883, lon: 34.5514, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Николаев', lat: 46.975, lon: 31.9946, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Черкассы', lat: 49.4444, lon: 32.0598, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Ивано-Франковск', lat: 48.9226, lon: 24.7111, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Тернополь', lat: 49.5535, lon: 25.5948, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  { country: 'Украина', city: 'Черновцы', lat: 48.2917, lon: 25.9352, utcOffsetHours: 2, timezone: 'Europe/Kyiv' },
  // Беларусь, Казахстан, Центральная Азия, Кавказ
  { country: 'Беларусь', city: 'Минск', lat: 53.9006, lon: 27.559, utcOffsetHours: 3, timezone: 'Europe/Minsk' },
  { country: 'Беларусь', city: 'Гомель', lat: 52.4345, lon: 30.9754, utcOffsetHours: 3, timezone: 'Europe/Minsk' },
  { country: 'Беларусь', city: 'Брест', lat: 52.0976, lon: 23.7341, utcOffsetHours: 3, timezone: 'Europe/Minsk' },
  { country: 'Беларусь', city: 'Гродно', lat: 53.6884, lon: 23.8258, utcOffsetHours: 3, timezone: 'Europe/Minsk' },
  { country: 'Казахстан', city: 'Алматы', lat: 43.222, lon: 76.8512, utcOffsetHours: 5, timezone: 'Asia/Almaty' },
  { country: 'Казахстан', city: 'Астана', lat: 51.1694, lon: 71.4491, utcOffsetHours: 5, timezone: 'Asia/Almaty' },
  { country: 'Казахстан', city: 'Шымкент', lat: 42.3417, lon: 69.5901, utcOffsetHours: 5, timezone: 'Asia/Almaty' },
  { country: 'Казахстан', city: 'Караганда', lat: 49.8047, lon: 73.1094, utcOffsetHours: 5, timezone: 'Asia/Almaty' },
  { country: 'Узбекистан', city: 'Ташкент', lat: 41.2995, lon: 69.2401, utcOffsetHours: 5, timezone: 'Asia/Tashkent' },
  { country: 'Кыргызстан', city: 'Бишкек', lat: 42.8746, lon: 74.5698, utcOffsetHours: 6, timezone: 'Asia/Bishkek' },
  { country: 'Молдова', city: 'Кишинёв', lat: 47.0105, lon: 28.8638, utcOffsetHours: 2, timezone: 'Europe/Chisinau' },
  { country: 'Грузия', city: 'Тбилиси', lat: 41.7151, lon: 44.8271, utcOffsetHours: 4, timezone: 'Asia/Tbilisi' },
  { country: 'Грузия', city: 'Батуми', lat: 41.6168, lon: 41.6367, utcOffsetHours: 4, timezone: 'Asia/Tbilisi' },
  { country: 'Армения', city: 'Ереван', lat: 40.1792, lon: 44.4991, utcOffsetHours: 4, timezone: 'Asia/Yerevan' },
  { country: 'Азербайджан', city: 'Баку', lat: 40.4093, lon: 49.8671, utcOffsetHours: 4, timezone: 'Asia/Baku' },
  // Индия
  { country: 'Индия', city: 'Вриндаван', lat: 27.5806, lon: 77.7006, utcOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { country: 'Индия', city: 'Маяпур', lat: 23.4235, lon: 88.3917, utcOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { country: 'Индия', city: 'Джаганнатха-Пури', lat: 19.8135, lon: 85.8312, utcOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { country: 'Индия', city: 'Дели', lat: 28.6139, lon: 77.209, utcOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { country: 'Индия', city: 'Мумбаи', lat: 19.076, lon: 72.8777, utcOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { country: 'Индия', city: 'Калькутта', lat: 22.5726, lon: 88.3639, utcOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  { country: 'Индия', city: 'Бангалор', lat: 12.9716, lon: 77.5946, utcOffsetHours: 5.5, timezone: 'Asia/Kolkata' },
  // Европа, Балтия, Ближний Восток, Америка
  { country: 'Латвия', city: 'Рига', lat: 56.9496, lon: 24.1052, utcOffsetHours: 2, timezone: 'Europe/Riga' },
  { country: 'Литва', city: 'Вильнюс', lat: 54.6872, lon: 25.2797, utcOffsetHours: 2, timezone: 'Europe/Vilnius' },
  { country: 'Эстония', city: 'Таллин', lat: 59.437, lon: 24.7536, utcOffsetHours: 2, timezone: 'Europe/Tallinn' },
  { country: 'Болгария', city: 'София', lat: 42.6977, lon: 23.3219, utcOffsetHours: 2, timezone: 'Europe/Sofia' },
  { country: 'Болгария', city: 'Варна', lat: 43.2141, lon: 27.9147, utcOffsetHours: 2, timezone: 'Europe/Sofia' },
  { country: 'Германия', city: 'Берлин', lat: 52.52, lon: 13.405, utcOffsetHours: 1, timezone: 'Europe/Berlin' },
  { country: 'Германия', city: 'Мюнхен', lat: 48.1351, lon: 11.582, utcOffsetHours: 1, timezone: 'Europe/Berlin' },
  { country: 'Польша', city: 'Варшава', lat: 52.2297, lon: 21.0122, utcOffsetHours: 1, timezone: 'Europe/Warsaw' },
  { country: 'Польша', city: 'Краков', lat: 50.0647, lon: 19.945, utcOffsetHours: 1, timezone: 'Europe/Warsaw' },
  { country: 'Чехия', city: 'Прага', lat: 50.0755, lon: 14.4378, utcOffsetHours: 1, timezone: 'Europe/Prague' },
  { country: 'Великобритания', city: 'Лондон', lat: 51.5072, lon: -0.1276, utcOffsetHours: 0, timezone: 'Europe/London' },
  { country: 'Франция', city: 'Париж', lat: 48.8566, lon: 2.3522, utcOffsetHours: 1, timezone: 'Europe/Paris' },
  { country: 'Испания', city: 'Барселона', lat: 41.3874, lon: 2.1686, utcOffsetHours: 1, timezone: 'Europe/Madrid' },
  { country: 'Италия', city: 'Рим', lat: 41.9028, lon: 12.4964, utcOffsetHours: 1, timezone: 'Europe/Rome' },
  { country: 'Турция', city: 'Стамбул', lat: 41.0082, lon: 28.9784, utcOffsetHours: 3, timezone: 'Europe/Istanbul' },
  { country: 'Турция', city: 'Анталья', lat: 36.8969, lon: 30.7133, utcOffsetHours: 3, timezone: 'Europe/Istanbul' },
  { country: 'Израиль', city: 'Тель-Авив', lat: 32.0853, lon: 34.7818, utcOffsetHours: 2, timezone: 'Asia/Jerusalem' },
  { country: 'ОАЭ', city: 'Дубай', lat: 25.2048, lon: 55.2708, utcOffsetHours: 4, timezone: 'Asia/Dubai' },
  { country: 'Таиланд', city: 'Бангкок', lat: 13.7563, lon: 100.5018, utcOffsetHours: 7, timezone: 'Asia/Bangkok' },
  { country: 'США', city: 'Нью-Йорк', lat: 40.7128, lon: -74.006, utcOffsetHours: -5, timezone: 'America/New_York' },
  { country: 'США', city: 'Лос-Анджелес', lat: 34.0522, lon: -118.2437, utcOffsetHours: -8, timezone: 'America/Los_Angeles' },
  { country: 'Канада', city: 'Торонто', lat: 43.6532, lon: -79.3832, utcOffsetHours: -5, timezone: 'America/Toronto' },
];

export const COUNTRY_SUGGESTIONS: string[] = Array.from(
  new Set(CITY_PRESETS.map((c) => c.country))
);

const SETTINGS_KEY = 'et_vaishnava_calendar_settings';
const NOTES_KEY = 'et_vaishnava_calendar_notes';
const FIRED_KEY = 'et_vaishnava_calendar_fired';
const SETTINGS_EVENT = 'et-calendar-settings-changed';

export function getDefaultCalendarSettings(): CalendarSettings {
  const browserOffset = -new Date().getTimezoneOffset() / 60;
  const closest =
    CITY_PRESETS.find((c) => Math.abs(c.utcOffsetHours - browserOffset) < 0.25) ?? CITY_PRESETS[0];
  return {
    country: closest.country,
    city: closest.city,
    lat: closest.lat,
    lon: closest.lon,
    utcOffsetHours: closest.utcOffsetHours,
    timezone: closest.timezone,
    sameDayAlert: true,
    sameDayTime: '07:00',
    dayBeforeAlert: true,
    dayBeforeTime: '19:00',
    festivalAlerts: true,
  };
}

export function loadCalendarSettings(): CalendarSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return getDefaultCalendarSettings();
    const p = JSON.parse(raw);
    const def = getDefaultCalendarSettings();
    return {
      country: typeof p?.country === 'string' && p.country.trim() ? p.country : def.country,
      city: typeof p?.city === 'string' && p.city.trim() ? p.city : def.city,
      lat: typeof p?.lat === 'number' && Number.isFinite(p.lat) ? p.lat : def.lat,
      lon: typeof p?.lon === 'number' && Number.isFinite(p.lon) ? p.lon : def.lon,
      utcOffsetHours:
        typeof p?.utcOffsetHours === 'number' && Number.isFinite(p.utcOffsetHours)
          ? p.utcOffsetHours
          : def.utcOffsetHours,
      timezone: typeof p?.timezone === 'string' ? p.timezone : def.timezone,
      sameDayAlert: typeof p?.sameDayAlert === 'boolean' ? p.sameDayAlert : true,
      sameDayTime: typeof p?.sameDayTime === 'string' ? p.sameDayTime : '07:00',
      dayBeforeAlert: typeof p?.dayBeforeAlert === 'boolean' ? p.dayBeforeAlert : true,
      dayBeforeTime: typeof p?.dayBeforeTime === 'string' ? p.dayBeforeTime : '19:00',
      festivalAlerts: typeof p?.festivalAlerts === 'boolean' ? p.festivalAlerts : true,
    };
  } catch {
    return getDefaultCalendarSettings();
  }
}

export function saveCalendarSettings(next: CalendarSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
}

export function subscribeCalendarSettings(cb: (next: CalendarSettings) => void): () => void {
  const handler = (e: Event) => {
    const custom = e as CustomEvent<CalendarSettings>;
    cb(custom.detail ?? loadCalendarSettings());
  };
  window.addEventListener(SETTINGS_EVENT, handler);
  return () => window.removeEventListener(SETTINGS_EVENT, handler);
}

export function loadCalendarNotes(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCalendarNote(dateKey: string, note: string): Record<string, string> {
  const all = loadCalendarNotes();
  const trimmed = note.trim();
  if (trimmed) {
    all[dateKey] = trimmed;
  } else {
    delete all[dateKey];
  }
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
  return all;
}

export function hasCalendarAlertFired(key: string): boolean {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    if (!raw) return false;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.includes(key);
  } catch {
    return false;
  }
}

export function markCalendarAlertFired(key: string): void {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    const arr: string[] = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(arr) ? [...new Set([...arr, key])].slice(-80) : [key];
    localStorage.setItem(FIRED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

// ── Astronomical Tithi, Sunrise & Vaishnava Calendar Calculations ──

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function normDeg(deg: number): number {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

function toJulianDay(utcMs: number): number {
  return utcMs / 86400000 + 2440587.5;
}

/** Apparent geocentric ecliptic longitude of the Sun (degrees, Meeus low-precision). */
function solarLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const L0 = normDeg(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = normDeg(357.52911 + 35999.05029 * T - 0.0001537 * T * T) * DEG2RAD;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  return normDeg(L0 + C);
}

/** Geocentric ecliptic longitude of the Moon (degrees, Meeus principal terms). */
function lunarLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const Lp = normDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
  const D = normDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T) * DEG2RAD;
  const M = normDeg(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T) * DEG2RAD;
  const Mp = normDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T) * DEG2RAD;
  const F = normDeg(93.272095 + 483202.0175233 * T - 0.0036539 * T * T) * DEG2RAD;

  const lon =
    Lp +
    6.288774 * Math.sin(Mp) +
    1.274027 * Math.sin(2 * D - Mp) +
    0.658314 * Math.sin(2 * D) +
    0.213618 * Math.sin(2 * Mp) -
    0.185116 * Math.sin(M) -
    0.114332 * Math.sin(2 * F) +
    0.058793 * Math.sin(2 * D - 2 * Mp) +
    0.057066 * Math.sin(2 * D - M - Mp) +
    0.053322 * Math.sin(2 * D + Mp) +
    0.045758 * Math.sin(2 * D - M) -
    0.040923 * Math.sin(M - Mp) -
    0.03472 * Math.sin(D) -
    0.030383 * Math.sin(M + Mp) +
    0.015327 * Math.sin(2 * D - 2 * F) -
    0.012528 * Math.sin(Mp + 2 * F) +
    0.01098 * Math.sin(Mp - 2 * F) +
    0.010675 * Math.sin(4 * D - Mp);

  return normDeg(lon);
}

/** Approximate Lahiri ayanamsa for sidereal solar month determination. */
function lahiriAyanamsa(jd: number): number {
  const year = 2000 + (jd - 2451545.0) / 365.25;
  return 23.85 + (year - 2000) * 0.013969;
}

/** Approximate local sunrise in fractional hours (0..24) for given date and location. */
export function estimateSunriseHours(
  year: number,
  monthZero: number,
  day: number,
  lat: number,
  lon: number,
  utcOffsetHours: number
): number {
  const startOfYear = Date.UTC(year, 0, 1);
  const current = Date.UTC(year, monthZero, day);
  const doy = Math.floor((current - startOfYear) / 86400000) + 1;

  const B = ((360 / 365) * (doy - 81)) * DEG2RAD;
  const eotMin = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const decl = 23.45 * Math.sin(((360 / 365) * (doy - 81)) * DEG2RAD) * DEG2RAD;
  const latRad = Math.max(-64, Math.min(64, lat)) * DEG2RAD;

  const cosH = (Math.cos(90.833 * DEG2RAD) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));
  const clamped = Math.max(-0.98, Math.min(0.98, cosH));
  const halfDayHours = (Math.acos(clamped) * RAD2DEG) / 15;

  const solarNoonLocal = 12 + (utcOffsetHours * 15 - lon) / 15 - eotMin / 60;
  return Math.max(3, Math.min(11, solarNoonLocal - halfDayHours));
}

export function formatClock(hours: number): string {
  const totalMin = Math.round(((hours % 24) + 24) % 24 * 60);
  const hh = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function dateKeyFromParts(year: number, monthZero: number, day: number): string {
  return `${year}-${String(monthZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** 1..30 (1..15 Shukla waxing, 16..30 Krishna waning) */
function getTithiAt(jd: number): { num: number; paksha: 'shukla' | 'krishna'; pakshaDay: number; phase: number } {
  const phase = normDeg(lunarLongitude(jd) - solarLongitude(jd));
  const num = Math.floor(phase / 12) + 1;
  const paksha = num <= 15 ? 'shukla' : 'krishna';
  const pakshaDay = num <= 15 ? num : num - 15;
  return { num, paksha, pakshaDay, phase };
}

/** Returns sidereal solar sign index (0=Mesha/Vaishakha ... 11=Meena/Chaitra). */
function getMasaIndexAtSunrise(jd: number): number {
  const t = getTithiAt(jd);
  // Step back roughly to the preceding new moon (Amavasya) to determine solar rashi of the lunar month
  const approxDaysSinceNewMoon = t.phase / 12.19075;
  const newMoonJd = jd - approxDaysSinceNewMoon;
  const siderealSun = normDeg(solarLongitude(newMoonJd) - lahiriAyanamsa(newMoonJd));
  // Rashi 11 (Meena, 330..360) -> Chaitra (0); Rashi 0 (Mesha, 0..30) -> Vaishakha (1); etc.
  return (Math.floor(siderealSun / 30) + 1) % 12;
}

// Traditional Vaishnava names of the 12 lunar months (0 = Chaitra / Vishnu)
const MASA_NAMES = [
  'Вишну (Чайтра)',
  'Мадхусудана (Вайшакха)',
  'Тривикрама (Джьештха)',
  'Вамана (Ашадха)',
  'Шридхара (Шравана)',
  'Хришикеша (Бхадрапада)',
  'Падманабха (Ашвина)',
  'Дамодара (Картика)',
  'Кешава (Маргаширша)',
  'Нараяна (Пауша)',
  'Мадхава (Магха)',
  'Говинда (Пхалгуна)',
];

// Ekadashi names keyed by `${masaIndex}-${paksha}`
const EKADASHI_NAMES: Record<string, { name: string; desc: string }> = {
  '0-shukla': { name: 'Камада Экадаши', desc: 'Исполняет чистые желания и очищает сердце преданностью Господу.' },
  '0-krishna': { name: 'Папамочани Экадаши', desc: 'Освобождает от последствий прошлых грехов и дарует внутренний покой.' },
  '1-shukla': { name: 'Мохини Экадаши', desc: 'Пост в честь облика Мохини-мурти; рассеивает иллюзию.' },
  '1-krishna': { name: 'Варутхини Экадаши', desc: 'Дарует духовную защиту и великое благо на пути бхакти.' },
  '2-shukla': { name: 'Нирджала Экадаши', desc: '«Пандава Экадаши» — самый строгий пост года, равный всем 24 экадаши.' },
  '2-krishna': { name: 'Апара Экадаши', desc: 'Приносит безграничное духовное благо и очищает сознание.' },
  '3-shukla': { name: 'Девашаяни Экадаши', desc: 'Начало Чатурмасьи — Господь Вишну погружается в йога-нидру.' },
  '3-krishna': { name: 'Йогини Экадаши', desc: 'Укрепляет здоровье души и тела, дарует чистую преданность.' },
  '4-shukla': { name: 'Шравана Путрада Экадаши', desc: 'Посвящён Господу Шридхаре; дарует благословение семье.' },
  '4-krishna': { name: 'Камика Экадаши', desc: 'Приносит милость Господа Кришны и очищает от тревог.' },
  '5-shukla': { name: 'Паршва Экадаши', desc: 'Господь Вишну переворачивается на другой бок во время отдыха.' },
  '5-krishna': { name: 'Аджа (Аннада) Экадаши', desc: 'Дарует избавление от страданий и чистое духовное зрение.' },
  '6-shukla': { name: 'Папанкуша Экадаши', desc: 'Посвящён Господу Падманабхе; приносит радость и защиту.' },
  '6-krishna': { name: 'Индира Экадаши', desc: 'Пост для духовного блага предков и умиротворения ума.' },
  '7-shukla': { name: 'Уттхана (Прабодхини) Экадаши', desc: 'Пробуждение Господа Вишну и завершение Чатурмасьи.' },
  '7-krishna': { name: 'Рама Экадаши', desc: 'Великий пост священного месяца Картика (Дамодара).' },
  '8-shukla': { name: 'Мокшада Экадаши', desc: 'День явления Шримад Бхагавад-гиты (Гита-джаянти).' },
  '8-krishna': { name: 'Утпанна Экадаши', desc: 'День явления богини Экадаши Деви.' },
  '9-shukla': { name: 'Пауша Путрада Экадаши', desc: 'Посвящён Господу Нараяне; дарует духовное потомство и свет.' },
  '9-krishna': { name: 'Сапхала Экадаши', desc: '«Успешный» экадаши — приносит успех в духовной практике.' },
  '10-shukla': { name: 'Джая Экадаши', desc: 'Дарует победу над материальными привязанностями.' },
  '10-krishna': { name: 'Шаттила Экадаши', desc: 'Пост с подношением и раздачей кунжута.' },
  '11-shukla': { name: 'Амалаки Экадаши', desc: 'Пост с поклонением священному дереву Амалаки и Господу Говинде.' },
  '11-krishna': { name: 'Виджая Экадаши', desc: 'Экадаши, соблюдавшийся Господом Рамачандрой перед победой.' },
};

// Major Vaishnava Festivals keyed by `${masaIndex}-${paksha}-${pakshaDay}`
const FESTIVALS: Record<string, { title: string; subtitle: string; desc: string; fastInfo?: string }> = {
  '0-shukla-9': {
    title: 'Шри Рама-навами',
    subtitle: 'Явление Господа Рамачандры',
    desc: 'Один из главных вайшнавских праздников, посвящённый явлению Верховной Личности Бога в образе Господа Рамы.',
    fastInfo: 'Пост до заката солнца.',
  },
  '1-shukla-3': {
    title: 'Акшая-трития',
    subtitle: 'Начало Чандана-ятры',
    desc: 'Очень благоприятный день: все добрые дела и духовные практики приносят непреходящее благо.',
  },
  '1-shukla-14': {
    title: 'Нрисимха-чатурдаши',
    subtitle: 'Явление Господа Нрисимхадевы',
    desc: 'День защиты преданных — явление получеловека-полульва Господа Нрисимхадевы ради Прахлады Махараджи.',
    fastInfo: 'Пост до сумерек.',
  },
  '3-shukla-2': {
    title: 'Ратха-ятра',
    subtitle: 'Праздник колесниц Господа Джаганнатхи',
    desc: 'Радостное шествие Господа Джаганнатхи, Баладевы и Субхадры на колесницах.',
  },
  '3-shukla-15': {
    title: 'Гуру-пурнима',
    subtitle: 'День почитания духовных учителей и Вьясадевы',
    desc: 'День благодарности всем ачарьям парампары, передающим ведическую мудрость.',
  },
  '4-shukla-15': {
    title: 'Баларама-пурнима',
    subtitle: 'Явление Господа Баларамы',
    desc: 'День явления старшего брата Господа Кришны, олицетворения духовной силы.',
    fastInfo: 'Пост до полудня.',
  },
  '5-krishna-8': {
    title: 'Шри Кришна Джанмаштами',
    subtitle: 'Явление Господа Шри Кришны',
    desc: 'Самый великий праздник вайшнавов — ночь явления Верховной Личности Бога во Вриндаване.',
    fastInfo: 'Пост до полуночи.',
  },
  '5-krishna-9': {
    title: 'Явление Шрилы Прабхупады',
    subtitle: 'Вьяса-пуджа А. Ч. Бхактиведанты Свами Прабхупады',
    desc: 'Праздник в честь основателя-ачарьи ИСККОН, принесшего «Бхагавад-гиту» и маха-мантру всему миру.',
    fastInfo: 'Пост до полудня.',
  },
  '5-shukla-7': {
    title: 'Явление Бхактивиноды Тхакура',
    subtitle: 'День явления седьмого госвами',
    desc: 'Почитание великого ачарьи и поэта, возродившего чистую бхакти в XIX веке.',
    fastInfo: 'Пост до полудня.',
  },
  '5-shukla-8': {
    title: 'Радхаштами',
    subtitle: 'Явление Шримати Радхарани',
    desc: 'Священный день явления вечной супруги и энергии наслаждения Господа Кришны.',
    fastInfo: 'Пост до полудня.',
  },
  '6-shukla-10': {
    title: 'Виджая-дашами (Дашахра)',
    subtitle: 'Победа Господа Рамачандры',
    desc: 'Праздник победы света, дхармы и преданности над силами тьмы.',
  },
  '6-shukla-15': {
    title: 'Шарад-пурнима',
    subtitle: 'Начало месяца Картика (Дамодара)',
    desc: 'Полная осенняя луна и начало самого дорогого Господу месяца преданности — Картики.',
  },
  '7-shukla-1': {
    title: 'Говардхана-пуджа и Аннакута',
    subtitle: 'Прославление холма Говардхана',
    desc: 'Праздник почитания холма Говардхана с предложением горы прасада и дипавали.',
  },
  '7-shukla-4': {
    title: 'День ухода Шрилы Прабхупады',
    subtitle: 'Священное памятование об ачарье',
    desc: 'Тихий и глубокий день молитв, воспоминаний и киртанов в честь Шрилы Прабхупады.',
    fastInfo: 'Пост до полудня.',
  },
  '10-shukla-13': {
    title: 'Нитьянанда-трайодаши',
    subtitle: 'Явление Господа Нитьянанды',
    desc: 'Праздник безграничной милости Господа Нитьянанды Прабху.',
    fastInfo: 'Пост до полудня.',
  },
  '10-krishna-14': {
    title: 'Маха-шиваратри',
    subtitle: 'Великая ночь Господа Шивы',
    desc: 'Священная ночь почитания величайшего из вайшнавов — Господа Шивы.',
  },
  '11-shukla-15': {
    title: 'Гаура-пурнима',
    subtitle: 'Явление Шри Чайтаньи Махапрабху',
    desc: 'День явления Золотой Аватары, подарившей миру совместное воспевание Святых Имён.',
    fastInfo: 'Пост до восхода луны.',
  },
};

const TITHI_NAMES_RU = [
  'Пратипат', 'Двития', 'Трития', 'Чатуртхи', 'Панчами',
  'Шаштхи', 'Саптами', 'Аштами', 'Навами', 'Дашами',
  'Экадаши', 'Двадаши', 'Трайодаши', 'Чатурдаши', 'Пурнима',
];

function getTithiDisplayName(paksha: 'shukla' | 'krishna', pakshaDay: number): string {
  if (paksha === 'krishna' && pakshaDay === 15) return 'Амавасья (новолуние)';
  if (paksha === 'shukla' && pakshaDay === 15) return 'Пурнима (полнолуние)';
  const prefix = paksha === 'shukla' ? 'Шукла' : 'Кришна';
  return `${prefix} ${TITHI_NAMES_RU[pakshaDay - 1] || `${pakshaDay}`}`;
}

export function getDayEvents(
  year: number,
  monthZero: number,
  day: number,
  settings: Pick<CalendarSettings, 'lat' | 'lon' | 'utcOffsetHours'>
): CalendarEvent[] {
  const sunriseLocalHours = estimateSunriseHours(year, monthZero, day, settings.lat, settings.lon, settings.utcOffsetHours);
  const utcMs = Date.UTC(year, monthZero, day) + (sunriseLocalHours - settings.utcOffsetHours) * 3600000;
  const jd = toJulianDay(utcMs);

  const tithi = getTithiAt(jd);
  const masaIdx = getMasaIndexAtSunrise(jd);
  const masaName = MASA_NAMES[masaIdx] || 'Вайшнавский месяц';
  const tithiName = getTithiDisplayName(tithi.paksha, tithi.pakshaDay);
  const dateKey = dateKeyFromParts(year, monthZero, day);

  // Check previous day's tithi to detect Parana (Dvadashi after Ekadashi) and avoid double-listing same Ekadashi
  const prevSunrise = estimateSunriseHours(year, monthZero, day - 1, settings.lat, settings.lon, settings.utcOffsetHours);
  const prevJd = toJulianDay(Date.UTC(year, monthZero, day - 1) + (prevSunrise - settings.utcOffsetHours) * 3600000);
  const prevTithi = getTithiAt(prevJd);

  const events: CalendarEvent[] = [];

  // 1. Ekadashi (11th tithi at sunrise; if spanning two sunrises, Vaishnavas usually observe on the second/pure day)
  const nextSunrise = estimateSunriseHours(year, monthZero, day + 1, settings.lat, settings.lon, settings.utcOffsetHours);
  const nextJd = toJulianDay(Date.UTC(year, monthZero, day + 1) + (nextSunrise - settings.utcOffsetHours) * 3600000);
  const nextTithi = getTithiAt(nextJd);

  // Observe Ekadashi on the pure (second if doubled) day, or standard 11th tithi at sunrise
  const isEkadashiToday =
    tithi.pakshaDay === 11 && nextTithi.pakshaDay !== 11;

  if (isEkadashiToday) {
    const info = EKADASHI_NAMES[`${masaIdx}-${tithi.paksha}`] ?? {
      name: 'Экадаши',
      desc: 'Священный день поста на зернобобовые и усиленного повторения Святых Имён.',
    };
    const nextParanaStart = formatClock(nextSunrise + 0.1);
    const nextParanaEnd = formatClock(nextSunrise + 4.0);
    events.push({
      id: `ek-${dateKey}`,
      dateKey,
      kind: 'ekadashi',
      title: info.name,
      subtitle: `Пост на зернобобовые · ${tithiName}`,
      description: info.desc,
      fastInfo: 'Отказ от зерновых и бобовых. Полный или частичный пост (фрукты, вода, молоко).',
      paranaWindow: `Выход из поста завтра с ${nextParanaStart} до ${nextParanaEnd}`,
      masaName,
      tithiName,
      isFastDay: true,
    });
  }

  // 2. Parana day (day immediately after Ekadashi)
  const wasEkadashiYesterday = prevTithi.pakshaDay === 11 && tithi.pakshaDay !== 11;
  if (wasEkadashiYesterday) {
    events.push({
      id: `parana-${dateKey}`,
      dateKey,
      kind: 'parana',
      title: 'Выход из поста (Парана)',
      subtitle: `После экадаши · ${tithiName}`,
      description: 'Прервите пост зерновой пищей с молитвой и почтением в утреннее окно после восхода солнца.',
      paranaWindow: `Рекомендуемое время: ${formatClock(sunriseLocalHours + 0.1)} – ${formatClock(sunriseLocalHours + 4.0)}`,
      masaName,
      tithiName,
      isFastDay: false,
    });
  }

  // 3. Major Vaishnava Festivals (avoid double-listing doubled tithis)
  const festKey = `${masaIdx}-${tithi.paksha}-${tithi.pakshaDay}`;
  const festival = FESTIVALS[festKey];
  if (festival && nextTithi.pakshaDay !== tithi.pakshaDay) {
    events.push({
      id: `fest-${dateKey}`,
      dateKey,
      kind: 'festival',
      title: festival.title,
      subtitle: festival.subtitle,
      description: festival.desc,
      fastInfo: festival.fastInfo,
      masaName,
      tithiName,
      isFastDay: Boolean(festival.fastInfo),
    });
  }

  // 4. Purnima / Amavasya marker (if not already a major festival)
  if (tithi.pakshaDay === 15 && nextTithi.pakshaDay !== 15 && !festival) {
    const isFull = tithi.paksha === 'shukla';
    events.push({
      id: `lunar-${dateKey}`,
      dateKey,
      kind: 'lunar',
      title: isFull ? 'Пурнима (Полнолуние)' : 'Амавасья (Новолуние)',
      subtitle: `${masaName}`,
      description: isFull
        ? 'Благоприятный день полнолуния для чтения писаний и киртана.'
        : 'День новолуния — время внутреннего покоя и молитвы.',
      masaName,
      tithiName,
      isFastDay: false,
    });
  }

  return events;
}

export interface CalendarDayCell {
  dateKey: string;
  year: number;
  monthZero: number;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  events: CalendarEvent[];
  sunriseLabel: string;
  tithiName: string;
}

export function buildMonthGrid(
  year: number,
  monthZero: number,
  settings: Pick<CalendarSettings, 'lat' | 'lon' | 'utcOffsetHours'>
): CalendarDayCell[] {
  const firstDay = new Date(year, monthZero, 1);
  // Monday-first grid (0 = Mon ... 6 = Sun)
  const startWeekday = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthZero + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthZero, 0).getDate();

  const today = new Date();
  const todayKey = dateKeyFromParts(today.getFullYear(), today.getMonth(), today.getDate());

  const cells: CalendarDayCell[] = [];
  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

  for (let i = 0; i < totalCells; i += 1) {
    let y = year;
    let m = monthZero;
    let d: number;
    let inCurrentMonth = true;

    if (i < startWeekday) {
      d = prevMonthDays - startWeekday + i + 1;
      m -= 1;
      inCurrentMonth = false;
    } else if (i >= startWeekday + daysInMonth) {
      d = i - startWeekday - daysInMonth + 1;
      m += 1;
      inCurrentMonth = false;
    } else {
      d = i - startWeekday + 1;
    }

    const normDate = new Date(y, m, d);
    y = normDate.getFullYear();
    m = normDate.getMonth();
    d = normDate.getDate();

    const dateKey = dateKeyFromParts(y, m, d);
    const sunriseHours = estimateSunriseHours(y, m, d, settings.lat, settings.lon, settings.utcOffsetHours);
    const jd = toJulianDay(Date.UTC(y, m, d) + (sunriseHours - settings.utcOffsetHours) * 3600000);
    const tithi = getTithiAt(jd);

    cells.push({
      dateKey,
      year: y,
      monthZero: m,
      day: d,
      inCurrentMonth,
      isToday: dateKey === todayKey,
      events: getDayEvents(y, m, d, settings),
      sunriseLabel: formatClock(sunriseHours),
      tithiName: getTithiDisplayName(tithi.paksha, tithi.pakshaDay),
    });
  }

  return cells;
}

export const MONTH_NAMES_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

export const WEEKDAYS_SHORT_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
