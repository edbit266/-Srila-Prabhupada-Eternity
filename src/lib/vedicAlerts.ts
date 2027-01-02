import { blobDelete, blobGet, blobSet } from './eternityStore';

export type AlertSoundId =
  | 'temple-bell'
  | 'karatals'
  | 'singing-bowl'
  | 'bansuri'
  | 'shankha'
  | 'lakshmi-chime'
  | 'custom'
  | 'silent';

export const CUSTOM_ALERT_BLOB_KEY = 'alert:custom';
const CUSTOM_ALERT_NAME_KEY = 'et_custom_alert_name';

export interface AlertSoundMeta {
  id: AlertSoundId;
  name: string;
  description: string;
  durationLabel: string;
}

export const ALERT_SOUNDS: AlertSoundMeta[] = [
  {
    id: 'temple-bell',
    name: 'Храмовый колокольчик',
    description: 'Тёплый бронзовый звон арати с мягким обертоном.',
    durationLabel: '2.2 сек',
  },
  {
    id: 'karatals',
    name: 'Звон караталов',
    description: 'Светлый двойной перезвон латунных тарелочек киртана.',
    durationLabel: '1.6 сек',
  },
  {
    id: 'singing-bowl',
    name: 'Поющая чаша',
    description: 'Глубокий гармоничный резонанс для спокойного напоминания.',
    durationLabel: '2.8 сек',
  },
  {
    id: 'bansuri',
    name: 'Флейта Вриндавана',
    description: 'Нежная восходящая мелодия из трёх чистых нот.',
    durationLabel: '1.9 сек',
  },
  {
    id: 'shankha',
    name: 'Утренняя раковина (Шанкха)',
    description: 'Мягкий благостный аккорд, как начало утренней службы.',
    durationLabel: '2.4 сек',
  },
  {
    id: 'lakshmi-chime',
    name: 'Двойной колокольчик Лакшми',
    description: 'Чистый серебристый двойной звонок удачи и изобилия.',
    durationLabel: '1.5 сек',
  },
  {
    id: 'silent',
    name: 'Без звука',
    description: 'Показывать только визуальное уведомление на экране.',
    durationLabel: 'Тихо',
  },
];

export interface TelegramGroupSettings {
  groupUrl: string;
  groupTitle: string;
  alertsEnabled: boolean;
  soundId: AlertSoundId;
  volume: number;
  lastSeenPostNum: number;
}

export interface RecentTelegramMessage {
  postId: string;
  postNum: number;
  postUrl: string;
  text: string;
  dateLabel?: string;
}

const SETTINGS_KEY = 'et_telegram_group_settings';
const UNREAD_KEY = 'et_telegram_unread_count';
const SETTINGS_EVENT = 'et-telegram-settings-changed';

const DEFAULT_SETTINGS: TelegramGroupSettings = {
  groupUrl: '',
  groupTitle: '',
  alertsEnabled: true,
  soundId: 'temple-bell',
  volume: 0.75,
  lastSeenPostNum: 0,
};

function isAlertSoundId(val: unknown): val is AlertSoundId {
  return val === 'custom' || ALERT_SOUNDS.some((s) => s.id === val);
}

export function loadCustomAlertName(): string {
  try {
    return localStorage.getItem(CUSTOM_ALERT_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export async function saveCustomAlertFile(file: File): Promise<void> {
  await blobSet(CUSTOM_ALERT_BLOB_KEY, file);
  try {
    localStorage.setItem(CUSTOM_ALERT_NAME_KEY, file.name);
  } catch {
    // ignore storage errors
  }
}

export async function clearCustomAlertFile(): Promise<void> {
  await blobDelete(CUSTOM_ALERT_BLOB_KEY);
  try {
    localStorage.removeItem(CUSTOM_ALERT_NAME_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function hasCustomAlertBlob(): Promise<boolean> {
  const b = await blobGet(CUSTOM_ALERT_BLOB_KEY);
  return Boolean(b && b.size > 0);
}

export function loadTelegramGroupSettings(): TelegramGroupSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw);
    return {
      groupUrl: typeof p?.groupUrl === 'string' ? p.groupUrl : '',
      groupTitle: typeof p?.groupTitle === 'string' ? p.groupTitle : '',
      alertsEnabled: typeof p?.alertsEnabled === 'boolean' ? p.alertsEnabled : true,
      soundId: isAlertSoundId(p?.soundId) ? p.soundId : 'temple-bell',
      volume: typeof p?.volume === 'number' ? Math.max(0.1, Math.min(1, p.volume)) : 0.75,
      lastSeenPostNum: typeof p?.lastSeenPostNum === 'number' && Number.isFinite(p.lastSeenPostNum) ? p.lastSeenPostNum : 0,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveTelegramGroupSettings(next: TelegramGroupSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
}

export function subscribeTelegramSettings(cb: (next: TelegramGroupSettings) => void): () => void {
  const handler = (e: Event) => {
    const custom = e as CustomEvent<TelegramGroupSettings>;
    cb(custom.detail ?? loadTelegramGroupSettings());
  };
  window.addEventListener(SETTINGS_EVENT, handler);
  return () => window.removeEventListener(SETTINGS_EVENT, handler);
}

export function loadUnreadTelegramCount(): number {
  try {
    const n = Number(localStorage.getItem(UNREAD_KEY) || '0');
    return Number.isFinite(n) && n > 0 ? Math.min(n, 99) : 0;
  } catch {
    return 0;
  }
}

export function saveUnreadTelegramCount(count: number): void {
  try {
    localStorage.setItem(UNREAD_KEY, String(Math.max(0, Math.min(count, 99))));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('et-telegram-unread-changed', { detail: count }));
}

export function normalizeTelegramOpenUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('@')) {
    const handle = trimmed.slice(1).split(/[/?#]/)[0];
    if (/^[a-zA-Z0-9_]{3,64}$/.test(handle)) return `https://t.me/${handle}`;
    return null;
  }

  if (/^[a-zA-Z0-9_]{3,64}$/.test(trimmed)) {
    return `https://t.me/${trimmed}`;
  }

  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    const host = u.hostname.toLowerCase();
    if (host !== 't.me' && host !== 'telegram.me' && host !== 'www.t.me') return null;
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const cleanPath = u.pathname.replace(/\/+/g, '/');
    if (cleanPath === '/' || !cleanPath) return null;
    return `https://t.me${cleanPath}${u.search}`;
  } catch {
    return null;
  }
}

export function isPublicTelegramCheckable(raw: string): boolean {
  const normalized = normalizeTelegramOpenUrl(raw);
  if (!normalized) return false;
  try {
    const u = new URL(normalized);
    const first = u.pathname.split('/').filter(Boolean)[0] || '';
    if (!first || first.startsWith('+') || first.toLowerCase() === 'joinchat') return false;
    const target = first.toLowerCase() === 's' ? u.pathname.split('/').filter(Boolean)[1] || '' : first;
    return /^[a-zA-Z0-9_]{3,64}$/.test(target);
  } catch {
    return false;
  }
}

export function getAlertSoundMeta(id: AlertSoundId): AlertSoundMeta {
  if (id === 'custom') {
    const customName = loadCustomAlertName();
    return {
      id: 'custom',
      name: customName ? customName.replace(/\.[^.]+$/, '') : 'Своя мелодия',
      description: 'Загруженная с телефона мелодия (офлайн).',
      durationLabel: 'Файл',
    };
  }
  return ALERT_SOUNDS.find((s) => s.id === id) ?? ALERT_SOUNDS[0];
}

// ── Offline Web Audio API Vedic Bell & Chime Synthesizer ──

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

let activeCustomAudioEl: HTMLAudioElement | null = null;
let activeCustomObjectUrl: string | null = null;

function stopCustomAlertAudio() {
  if (activeCustomAudioEl) {
    try {
      activeCustomAudioEl.pause();
      activeCustomAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeCustomAudioEl = null;
  }
  if (activeCustomObjectUrl) {
    try {
      URL.revokeObjectURL(activeCustomObjectUrl);
    } catch {
      // ignore
    }
    activeCustomObjectUrl = null;
  }
}

export function playNotificationChime(soundId: AlertSoundId, volume = 0.75): void {
  stopCustomAlertAudio();
  if (soundId === 'silent') return;

  if (soundId === 'custom') {
    void blobGet(CUSTOM_ALERT_BLOB_KEY).then((blob) => {
      if (!blob || blob.size === 0) {
        playNotificationChime('temple-bell', volume);
        return;
      }
      try {
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = Math.max(0.05, Math.min(1, volume));
        activeCustomAudioEl = audio;
        activeCustomObjectUrl = url;
        audio.onended = () => stopCustomAlertAudio();
        audio.onerror = () => {
          stopCustomAlertAudio();
          playNotificationChime('temple-bell', volume);
        };
        void audio.play().catch(() => {
          stopCustomAlertAudio();
        });
      } catch {
        playNotificationChime('temple-bell', volume);
      }
    });
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;
  const v = Math.max(0.05, Math.min(1, volume)) * 0.28;

  switch (soundId) {
    case 'temple-bell': {
      // Warm bronze ghanta bell with harmonic partials
      playTone(ctx, 528, 0, 2.2, v, 'sine');
      playTone(ctx, 1056, 0, 1.5, v * 0.45, 'sine');
      playTone(ctx, 1584, 0, 0.9, v * 0.22, 'triangle');
      playTone(ctx, 2112, 0, 0.45, v * 0.1, 'sine');
      break;
    }
    case 'karatals': {
      // Bright crisp double pair of kirtan karatals
      playTone(ctx, 1480, 0, 0.55, v * 0.55, 'triangle');
      playTone(ctx, 2960, 0, 0.35, v * 0.25, 'sine');
      playTone(ctx, 1661, 0.22, 0.75, v * 0.55, 'triangle');
      playTone(ctx, 3322, 0.22, 0.45, v * 0.22, 'sine');
      break;
    }
    case 'singing-bowl': {
      // Resonant Tibetan/Vedic singing bowl shimmer
      playTone(ctx, 261.6, 0, 2.8, v * 0.75, 'sine');
      playTone(ctx, 263.4, 0, 2.8, v * 0.5, 'sine'); // soft beating shimmer
      playTone(ctx, 523.2, 0.05, 2.2, v * 0.3, 'sine');
      playTone(ctx, 784.8, 0.1, 1.6, v * 0.14, 'sine');
      break;
    }
    case 'bansuri': {
      // Soft three-note flute-inspired ascending motif (Sa - Ga - Pa)
      playTone(ctx, 392, 0, 0.55, v * 0.55, 'sine');
      playTone(ctx, 493.88, 0.28, 0.55, v * 0.55, 'sine');
      playTone(ctx, 587.33, 0.56, 1.25, v * 0.65, 'sine');
      playTone(ctx, 1174.66, 0.56, 0.9, v * 0.12, 'sine');
      break;
    }
    case 'shankha': {
      // Gentle warm morning conch-like swell
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(220, now);
      osc2.frequency.setValueAtTime(330, now);
      osc1.frequency.exponentialRampToValueAtTime(233, now + 0.8);
      osc2.frequency.exponentialRampToValueAtTime(349, now + 0.8);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680, now);
      filter.Q.setValueAtTime(2.5, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(v * 0.55, now + 0.45);
      gain.gain.setValueAtTime(v * 0.48, now + 1.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 2.35);
      osc2.stop(now + 2.35);
      break;
    }
    case 'lakshmi-chime': {
      // Delicate auspicious double silver chime
      playTone(ctx, 880, 0, 1.1, v * 0.6, 'sine');
      playTone(ctx, 1760, 0, 0.7, v * 0.25, 'sine');
      playTone(ctx, 1318.5, 0.19, 1.35, v * 0.65, 'sine');
      playTone(ctx, 2637, 0.19, 0.8, v * 0.22, 'sine');
      break;
    }
  }
}
