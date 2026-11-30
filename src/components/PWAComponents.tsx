import React, { useState } from 'react';
import {
  Code2,
  Download,
  LayoutDashboard,
  MessageSquare,
  Package,
  Share,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Store,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useStore } from '../context/StoreContext';
import type { AppView } from '../types';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-teal-700/30 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100 dark:hover:bg-teal-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-teal-700/30 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100 dark:hover:bg-teal-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
              : 'w-full flex items-center justify-center gap-2 rounded-lg border border-teal-700/30 bg-teal-50 dark:bg-teal-950/40 px-3 py-2 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-950/60 transition-colors cursor-pointer'
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>Instalar en iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
                <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-teal-600" />
                  <span>Instalar en iPhone / iPad</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar guía"
                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">1.</span>
                  <span>
                    Toca el botón <strong className="inline-flex items-center gap-1 text-zinc-900 dark:text-white">Compartir <Share className="w-3.5 h-3.5 inline" /></strong> en la barra inferior de Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">2.</span>
                  <span>
                    Desliza hacia abajo y selecciona <strong className="text-zinc-900 dark:text-white">Agregar a inicio</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">3.</span>
                  <span>
                    Toca <strong className="text-zinc-900 dark:text-white">Agregar</strong> y abre Kora Mercado como una app nativa desde tu pantalla.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Sin conexión — Mostrando datos guardados</span>
    </div>
  );
}

export function MobileBottomNav() {
  const {
    user,
    isAdmin,
    myStore,
    activeView,
    setActiveView,
    setSelectedStoreId,
    cart,
    setCartOpen,
    filterPanelOpen,
    setFilterPanelOpen,
    setAiOpen,
    signInWithGoogle,
    pushToast,
  } = useStore();

  const isSellerOrAdmin = Boolean(isAdmin || myStore);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navigate = (view: AppView) => {
    setSelectedStoreId(null);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <nav
      aria-label="Navegación móvil"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#16181A]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-safe"
    >
      <div className="flex items-stretch justify-around h-16 px-1">
        <button
          type="button"
          onClick={() => navigate('home')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
            activeView === 'home'
              ? 'text-teal-700 dark:text-teal-400 font-semibold'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Store className="w-5 h-5" />
          <span className="truncate max-w-[72px]">Tienda</span>
        </button>

        {isSellerOrAdmin ? (
          <>
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className={`flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                activeView === 'catalog' || activeView === 'store'
                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Package className="w-5 h-5" />
              <span className="truncate max-w-[72px]">Mi tienda</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  pushToast('info', 'Inicia sesión con Google para acceder a tu panel.');
                  signInWithGoogle();
                  return;
                }
                navigate('admin');
              }}
              className={`flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                activeView === 'admin'
                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="truncate max-w-[72px]">Panel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  pushToast('info', 'Inicia sesión con Google para usar el carrito.');
                  signInWithGoogle();
                  return;
                }
                setCartOpen(true);
              }}
              className="relative flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
            >
              <div className="relative">
                <ShoppingBag className="w-5 h-5" />
                {user && totalItems > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                    {totalItems}
                  </span>
                )}
              </div>
              <span className="truncate max-w-[72px]">Carrito</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('developer')}
                className={`flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                  activeView === 'developer'
                    ? 'text-teal-700 dark:text-teal-400 font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Code2 className="w-5 h-5" />
                <span className="truncate max-w-[72px]">Dev</span>
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                if (activeView !== 'home') {
                  navigate('home');
                  setFilterPanelOpen(true);
                } else {
                  setFilterPanelOpen(!filterPanelOpen);
                }
              }}
              className={`flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                filterPanelOpen
                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <SlidersHorizontal className="w-5 h-5" />
              <span className="truncate max-w-[72px]">Filtros</span>
            </button>

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-5 h-5" />
              <span className="truncate max-w-[72px]">Asistente</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  signInWithGoogle();
                } else {
                  navigate('admin');
                }
              }}
              className="flex-1 flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-semibold text-teal-700 dark:text-teal-400 transition-colors cursor-pointer"
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="truncate max-w-[72px]">Vender</span>
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
