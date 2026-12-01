import React, { useEffect, useRef } from 'react';
import { MessageSquare } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { VideoFeedView } from './components/VideoFeedView';
import { RewardsWalletView } from './components/RewardsWalletView';
import { SellerAdminPanel } from './components/SellerAdminPanel';
import { DeveloperPanel } from './components/DeveloperPanel';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { AdvertiseModal } from './components/AdvertiseModal';
import { ShareModal } from './components/ShareModal';
import { OnboardingModal } from './components/OnboardingModal';
import { NotificationSettingsModal } from './components/NotificationSettingsModal';
import { MobileBottomNav, OfflineIndicator, PWAInstallButton } from './components/PWAComponents';

function DeepLinkHandler() {
  const { products, stores, setSelectedProduct, setSelectedStoreId, setActiveView } = useStore();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const prodId = params.get('product');
    const storeId = params.get('store');

    if (prodId && products.length > 0) {
      const found = products.find((p) => p.id === prodId);
      if (found) {
        handledRef.current = true;
        setSelectedStoreId(null);
        setActiveView('home');
        setSelectedProduct(found);
      }
    } else if (storeId && stores.length > 0) {
      const found = stores.find((s) => s.id === storeId);
      if (found) {
        handledRef.current = true;
        setSelectedProduct(null);
        setSelectedStoreId(found.id);
        setActiveView('store');
      }
    }
  }, [products, stores, setSelectedProduct, setSelectedStoreId, setActiveView]);

  return null;
}

function FloatingChatButton() {
  const { setAiOpen, notifications, unreadChatCount } = useStore();
  const unreadCount = notifications.filter((n) => !n.read).length + unreadChatCount;

  return (
    <button
      type="button"
      aria-label="Abrir chat"
      onClick={() => setAiOpen(true)}
      className="hidden md:flex fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white shadow-xl items-center justify-center transition-transform hover:scale-105 cursor-pointer group"
    >
      <MessageSquare className="w-6 h-6" />
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-xs font-mono-num font-bold flex items-center justify-center shadow-md animate-pulse">
          {unreadCount}
        </span>
      )}
      <span className="absolute right-16 px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg pointer-events-none">
        Mensajes y asistente {unreadCount > 0 ? `(${unreadCount})` : ''}
      </span>
    </button>
  );
}

function ToastContainer() {
  const { toasts } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-36 md:bottom-24 right-4 sm:right-6 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto px-4 py-3 rounded-xl border shadow-lg text-xs font-medium ${
            t.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : t.type === 'success'
              ? 'bg-teal-50 dark:bg-teal-950 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-100'
              : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200'
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

function AppShell() {
  const { activeView, setActiveView, setAiOpen, setAdModalOpen, isAdmin, user, signInWithGoogle, pushToast } = useStore();

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[#F8F8F7] text-[#18181B] dark:bg-[#0D0F10] dark:text-[#F4F4F5] transition-colors pb-20 md:pb-0">
      <DeepLinkHandler />
      <Navbar />

      <div className="flex-1">
        {activeView === 'home' && <HomeView />}
        {(activeView === 'catalog' || activeView === 'store') && <CatalogView />}
        {activeView === 'videos' && <VideoFeedView />}
        {activeView === 'rewards' && <RewardsWalletView />}
        {activeView === 'admin' && <SellerAdminPanel />}
        {activeView === 'developer' && <DeveloperPanel />}
      </div>

      <footer className="mt-16 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#16181A]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <p>© {new Date().getFullYear()} Kora Mercado · Plataforma de comercio automatizado para Costa Rica.</p>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => setActiveView('catalog')} className="hover:text-zinc-900 dark:hover:text-white cursor-pointer">
              Mi tienda
            </button>
            <button type="button" onClick={() => setActiveView('rewards')} className="hover:text-zinc-900 dark:hover:text-white cursor-pointer">
              Mis Recompensas
            </button>
            <button type="button" onClick={() => setAdModalOpen(true)} className="font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer">
              Publicidad paga
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  pushToast('info', 'Inicia sesión con Google para crear tu tienda y vender.');
                  signInWithGoogle();
                  return;
                }
                setActiveView('admin');
              }}
              className="hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              Vender aquí
            </button>
            <button type="button" onClick={() => setAiOpen(true)} className="hover:text-zinc-900 dark:hover:text-white cursor-pointer">
              Asistente IA
            </button>
            {isAdmin && (
              <button type="button" onClick={() => setActiveView('developer')} className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
                Desarrollador
              </button>
            )}
            <PWAInstallButton compact />
          </div>
        </div>
      </footer>

      <ProductDetailModal />
      <CartCheckoutDrawer />
      <AiAssistantDrawer />
      <AdvertiseModal />
      <ShareModal />
      <OnboardingModal />
      <NotificationSettingsModal />
      <OfflineIndicator />
      <MobileBottomNav />
      {activeView !== 'admin' && activeView !== 'developer' && activeView !== 'catalog' && activeView !== 'store' && (
        <FloatingChatButton />
      )}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
