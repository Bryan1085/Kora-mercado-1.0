export type NotificationTone = 'cristal' | 'burbuja' | 'campana' | 'pulso' | 'silencio';

export type NotificationCategory = 'messages' | 'likes' | 'comments' | 'views' | 'orders' | 'system';

export interface NotificationCategoryPrefs {
  messages: boolean;
  likes: boolean;
  comments: boolean;
  views: boolean;
  orders: boolean;
  system: boolean;
}

export interface NotificationPreferences {
  enabled: boolean;
  soundEnabled: boolean;
  badgeEnabled: boolean;
  tone: NotificationTone;
  categories: NotificationCategoryPrefs;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  enabled: true,
  soundEnabled: true,
  badgeEnabled: true,
  tone: 'cristal',
  categories: {
    messages: true,
    likes: true,
    comments: true,
    views: true,
    orders: true,
    system: true,
  },
};

export const NOTIFICATION_TONE_OPTIONS: Array<{
  id: NotificationTone;
  label: string;
  description: string;
}> = [
  { id: 'cristal', label: 'Cristal', description: 'Doble nota suave y clara' },
  { id: 'burbuja', label: 'Burbuja', description: 'Sonido breve estilo chat móvil' },
  { id: 'campana', label: 'Campana', description: 'Timbre cálido de mostrador' },
  { id: 'pulso', label: 'Pulso', description: 'Aviso rápido de doble toque' },
  { id: 'silencio', label: 'Silencio', description: 'Solo notificación visual sin sonido' },
];

const PREFS_STORAGE_KEY = 'kora_notification_prefs_v1';
const BASE_DOCUMENT_TITLE = 'Kora Mercado — Tienda Online Automatizada para Costa Rica';

export function loadNotificationPrefs(): NotificationPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_NOTIFICATION_PREFS.enabled,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_NOTIFICATION_PREFS.soundEnabled,
      badgeEnabled:
        typeof parsed.badgeEnabled === 'boolean' ? parsed.badgeEnabled : DEFAULT_NOTIFICATION_PREFS.badgeEnabled,
      tone:
        parsed.tone === 'cristal' ||
        parsed.tone === 'burbuja' ||
        parsed.tone === 'campana' ||
        parsed.tone === 'pulso' ||
        parsed.tone === 'silencio'
          ? parsed.tone
          : DEFAULT_NOTIFICATION_PREFS.tone,
      categories: {
        messages:
          typeof parsed.categories?.messages === 'boolean'
            ? parsed.categories.messages
            : DEFAULT_NOTIFICATION_PREFS.categories.messages,
        likes:
          typeof parsed.categories?.likes === 'boolean'
            ? parsed.categories.likes
            : DEFAULT_NOTIFICATION_PREFS.categories.likes,
        comments:
          typeof parsed.categories?.comments === 'boolean'
            ? parsed.categories.comments
            : DEFAULT_NOTIFICATION_PREFS.categories.comments,
        views:
          typeof parsed.categories?.views === 'boolean'
            ? parsed.categories.views
            : DEFAULT_NOTIFICATION_PREFS.categories.views,
        orders:
          typeof parsed.categories?.orders === 'boolean'
            ? parsed.categories.orders
            : DEFAULT_NOTIFICATION_PREFS.categories.orders,
        system:
          typeof parsed.categories?.system === 'boolean'
            ? parsed.categories.system
            : DEFAULT_NOTIFICATION_PREFS.categories.system,
      },
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function saveNotificationPrefs(prefs: NotificationPreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function mapNotificationTypeToCategory(type: string): NotificationCategory {
  switch (type) {
    case 'chat_message':
      return 'messages';
    case 'product_like':
    case 'video_like':
      return 'likes';
    case 'product_comment':
    case 'video_comment':
      return 'comments';
    case 'product_view':
      return 'views';
    case 'new_order':
    case 'order_update':
    case 'order':
      return 'orders';
    default:
      return 'system';
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playNotificationTone(tone: NotificationTone): void {
  if (tone === 'silencio') return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const scheduleNote = (
      freq: number,
      startOffset: number,
      duration: number,
      oscType: OscillatorType,
      peakGain: number,
      endFreq?: number
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
      }

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.linearRampToValueAtTime(peakGain, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (tone === 'cristal') {
      scheduleNote(880, 0, 0.16, 'sine', 0.14);
      scheduleNote(1318.5, 0.09, 0.24, 'sine', 0.12);
    } else if (tone === 'burbuja') {
      scheduleNote(440, 0, 0.11, 'sine', 0.16, 760);
      scheduleNote(660, 0.09, 0.12, 'sine', 0.12, 990);
    } else if (tone === 'campana') {
      scheduleNote(1046.5, 0, 0.36, 'triangle', 0.15);
      scheduleNote(1567.98, 0.02, 0.28, 'sine', 0.08);
    } else if (tone === 'pulso') {
      scheduleNote(587.33, 0, 0.09, 'triangle', 0.13);
      scheduleNote(587.33, 0.13, 0.14, 'triangle', 0.15);
    }
  } catch {
    // Ignore autoplay blocks prior to user interaction
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

type NavigatorWithBadge = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function syncAppIconBadge(unreadCount: number): void {
  const safeCount = Math.max(0, Math.floor(unreadCount));

  if (typeof document !== 'undefined') {
    document.title = safeCount > 0 ? `(${safeCount}) ${BASE_DOCUMENT_TITLE}` : BASE_DOCUMENT_TITLE;
  }

  if (typeof navigator === 'undefined') return;
  const nav = navigator as NavigatorWithBadge;

  try {
    if (safeCount > 0 && typeof nav.setAppBadge === 'function') {
      nav.setAppBadge(safeCount).catch(() => {});
    } else if (safeCount === 0 && typeof nav.clearAppBadge === 'function') {
      nav.clearAppBadge().catch(() => {});
    }
  } catch {
    // Ignore unsupported badge states
  }

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'SET_BADGE',
        count: safeCount,
      });
    }
  } catch {
    // Ignore SW message error
  }
}

export async function triggerDeviceNotification(input: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const cleanTitle = input.title.trim().slice(0, 100) || 'Kora Mercado';
  const cleanBody = input.body.trim().slice(0, 260);
  const targetUrl = input.url || '/';

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(cleanTitle, {
          body: cleanBody,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: input.tag || 'kora-notif',
          data: { url: targetUrl },
        });
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification API
  }

  try {
    const notif = new Notification(cleanTitle, {
      body: cleanBody,
      icon: '/pwa-192x192.png',
      tag: input.tag || 'kora-notif',
    });
    notif.onclick = () => {
      try {
        window.focus();
        notif.close();
      } catch {
        // Ignore focus error
      }
    };
    return true;
  } catch {
    return false;
  }
}
