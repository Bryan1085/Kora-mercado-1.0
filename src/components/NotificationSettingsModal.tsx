import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Eye,
  Heart,
  MessageCircle,
  MessageSquare,
  PackageCheck,
  ShieldAlert,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  getBrowserNotificationPermission,
  NOTIFICATION_TONE_OPTIONS,
  playNotificationTone,
  type NotificationCategory,
  type NotificationTone,
} from '../utils/notifications';

const CATEGORY_ROWS: Array<{
  key: NotificationCategory;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'messages',
    label: 'Mensajes directos',
    description: 'Mensajes nuevos en el chat con clientes o tiendas',
    icon: MessageSquare,
  },
  {
    key: 'likes',
    label: 'Me gusta (Likes)',
    description: 'Cuando alguien reacciona a tus publicaciones o reels',
    icon: Heart,
  },
  {
    key: 'comments',
    label: 'Comentarios',
    description: 'Consultas y comentarios nuevos en tus artículos o reels',
    icon: MessageCircle,
  },
  {
    key: 'views',
    label: 'Vistas en publicaciones',
    description: 'Avisos cuando visitan tus artículos publicados',
    icon: Eye,
  },
  {
    key: 'orders',
    label: 'Pedidos y ventas',
    description: 'Compras nuevas, comprobantes y cambios de estado',
    icon: PackageCheck,
  },
  {
    key: 'system',
    label: 'Alertas de sistema',
    description: 'Avisos de stock bajo y actualizaciones de tu cuenta',
    icon: ShieldAlert,
  },
];

export function NotificationSettingsModal() {
  const {
    notificationModalOpen,
    setNotificationModalOpen,
    notificationPrefs,
    updateNotificationPrefs,
    requestBrowserNotificationPermission,
    sendTestNotification,
    notifications,
    unreadChatCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useStore();

  const { isInstalled, isIOS } = usePWAInstall();
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    if (notificationModalOpen) {
      setPermission(getBrowserNotificationPermission());
    }
  }, [notificationModalOpen]);

  if (!notificationModalOpen) return null;

  const unreadInbox = notifications.filter((n) => !n.read);

  const handleRequestPermission = async () => {
    setRequesting(true);
    try {
      const result = await requestBrowserNotificationPermission();
      setPermission(result);
    } finally {
      setRequesting(false);
    }
  };

  const handleSelectTone = (tone: NotificationTone) => {
    updateNotificationPrefs({
      tone,
      soundEnabled: tone !== 'silencio',
    });
    if (tone !== 'silencio') {
      playNotificationTone(tone);
    }
  };

  const toggleCategory = (key: NotificationCategory) => {
    updateNotificationPrefs({
      categories: {
        ...notificationPrefs.categories,
        [key]: !notificationPrefs.categories[key],
      },
    });
  };

  const applyPreset = (preset: 'all' | 'messages_only' | 'engagement_only') => {
    if (preset === 'all') {
      updateNotificationPrefs({
        enabled: true,
        categories: {
          messages: true,
          likes: true,
          comments: true,
          views: true,
          orders: true,
          system: true,
        },
      });
    } else if (preset === 'messages_only') {
      updateNotificationPrefs({
        enabled: true,
        categories: {
          messages: true,
          likes: false,
          comments: false,
          views: false,
          orders: false,
          system: false,
        },
      });
    } else {
      updateNotificationPrefs({
        enabled: true,
        categories: {
          messages: false,
          likes: true,
          comments: true,
          views: true,
          orders: false,
          system: false,
        },
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={() => setNotificationModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Configuración de notificaciones"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Notificaciones y tonos
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Elige qué avisos recibir, su tono y alertas en tu celular
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar notificaciones"
            onClick={() => setNotificationModalOpen(false)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Mobile / Browser Permission Card */}
          <section className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/70 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Avisos en el celular o navegador
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {permission === 'granted'
                      ? 'Permiso concedido. Recibirás alertas aunque no tengas instalada la app.'
                      : permission === 'denied'
                      ? 'El navegador bloqueó los avisos. Actívalos desde el ícono de candado en la barra de direcciones.'
                      : permission === 'unsupported'
                      ? 'Este navegador no soporta alertas del sistema; recibirás avisos dentro de la app.'
                      : 'Activa el permiso para recibir notificaciones en tu celular incluso sin instalar la app.'}
                  </p>
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                  permission === 'granted'
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : permission === 'denied'
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                }`}
              >
                {permission === 'granted'
                  ? 'Activo'
                  : permission === 'denied'
                  ? 'Bloqueado'
                  : permission === 'unsupported'
                  ? 'Solo en app'
                  : 'Pendiente'}
              </span>
            </div>

            {isIOS && !isInstalled && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2">
                En iPhone/iPad (Safari), Apple exige pulsar Compartir → &quot;Añadir a pantalla de inicio&quot; para mostrar avisos fuera de la página.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {permission !== 'granted' && permission !== 'unsupported' && (
                <button
                  type="button"
                  disabled={requesting}
                  onClick={handleRequestPermission}
                  className="flex-1 min-h-[40px] px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  {requesting ? 'Solicitando permiso...' : 'Activar avisos en el celular'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void sendTestNotification()}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold cursor-pointer transition-colors"
              >
                Probar notificación ahora
              </button>
            </div>
          </section>

          {/* Master Toggles & App Icon Badge */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Control general e icono de la app
            </h3>

            {/* Master switch */}
            <button
              type="button"
              onClick={() => updateNotificationPrefs({ enabled: !notificationPrefs.enabled })}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                {notificationPrefs.enabled ? (
                  <Bell className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                ) : (
                  <BellOff className="w-4 h-4 text-zinc-400 shrink-0" />
                )}
                <div>
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Recibir notificaciones
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Activa o pausa todas las alertas de Kora Mercado
                  </p>
                </div>
              </div>
              <span
                className={`w-10 h-6 rounded-full transition-colors p-0.5 flex items-center shrink-0 ${
                  notificationPrefs.enabled ? 'bg-teal-700 justify-end' : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </span>
            </button>

            {/* Red Badge on Installed App Icon */}
            <button
              type="button"
              onClick={() => updateNotificationPrefs({ badgeEnabled: !notificationPrefs.badgeEnabled })}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="relative w-7 h-7 rounded-lg bg-teal-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  K
                  <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono-num font-bold flex items-center justify-center">
                    {unreadChatCount > 0 ? unreadChatCount : 1}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Burbuja roja con número en el icono
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Muestra el total de mensajes sin leer ({unreadChatCount}) sobre el ícono instalado
                  </p>
                </div>
              </div>
              <span
                className={`w-10 h-6 rounded-full transition-colors p-0.5 flex items-center shrink-0 ${
                  notificationPrefs.badgeEnabled ? 'bg-teal-700 justify-end' : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </span>
            </button>
          </section>

          {/* Notification Tones */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Tono de notificación
              </h3>
              <button
                type="button"
                onClick={() => updateNotificationPrefs({ soundEnabled: !notificationPrefs.soundEnabled })}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                {notificationPrefs.soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" /> Sonido activo
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-zinc-400" /> Silenciado
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {NOTIFICATION_TONE_OPTIONS.map((toneOption) => {
                const selected = notificationPrefs.tone === toneOption.id;
                return (
                  <div
                    key={toneOption.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors ${
                      selected
                        ? 'border-teal-700 bg-teal-50/70 dark:bg-teal-950/30'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectTone(toneOption.id)}
                      className="flex-1 flex items-center gap-2.5 text-left cursor-pointer min-h-[32px]"
                    >
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-zinc-300 dark:border-zinc-600'
                        }`}
                      >
                        {selected && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {toneOption.label}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {toneOption.description}
                        </p>
                      </div>
                    </button>
                    {toneOption.id !== 'silencio' && (
                      <button
                        type="button"
                        onClick={() => playNotificationTone(toneOption.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                        Probar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Category Filters */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                ¿Qué notificaciones quieres recibir?
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('messages_only')}
                  className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Solo mensajes
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('engagement_only')}
                  className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Solo likes y vistas
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('all')}
                  className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/30 cursor-pointer"
                >
                  Todas
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {CATEGORY_ROWS.map((row) => {
                const Icon = row.icon;
                const active = notificationPrefs.categories[row.key];
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => toggleCategory(row.key)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {row.label}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {row.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-10 h-6 rounded-full transition-colors p-0.5 flex items-center shrink-0 ${
                        active ? 'bg-teal-700 justify-end' : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Unread Inbox Preview */}
          {unreadInbox.length > 0 && (
            <section className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Avisos sin leer ({unreadInbox.length})
                </h3>
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Marcar todos leídos
                </button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {unreadInbox.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2">
                        {item.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(item.id)}
                      className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline shrink-0 cursor-pointer"
                    >
                      Leído
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => setNotificationModalOpen(false)}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
