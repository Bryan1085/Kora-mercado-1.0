import React, { useState } from 'react';
import { Bell, BookOpen, ChevronDown, Code2, Coins, Megaphone, MessageSquare, Moon, Package, Search, Settings, ShoppingBag, SlidersHorizontal, Store as StoreIcon, Sun, UserCheck, X } from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import type { AppView } from '../types';
import { NOTIFICATION_TONE_OPTIONS } from '../utils/notifications';
import { PWAInstallButton } from './PWAComponents';

export function Navbar() {
  const {
    isAdmin,
    user,
    signInWithGoogle,
    pushToast,
    activeView,
    setActiveView,
    setSelectedStoreId,
    cart,
    setCartOpen,
    filterPanelOpen,
    setFilterPanelOpen,
    setAiOpen,
    setAdModalOpen,
    currency,
    setCurrency,
    theme,
    toggleTheme,
    logout,
    myStore,
    setTutorialRole,
    unreadChatCount,
    notifications,
    notificationPrefs,
    setNotificationModalOpen,
    searchQuery,
    setSearchQuery,
  } = useStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useRegisterBackHandler(brandMenuOpen, () => setBrandMenuOpen(false), 'modal');
  useRegisterBackHandler(settingsOpen, () => setSettingsOpen(false), 'modal');

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const currentToneLabel =
    NOTIFICATION_TONE_OPTIONS.find((t) => t.id === notificationPrefs.tone)?.label || 'Cristal';
  const isSellerOrAdmin = Boolean(isAdmin || myStore);

  const navItems: Array<{ id: AppView; label: string }> = isSellerOrAdmin
    ? [
        { id: 'home', label: 'Mall' },
        { id: 'catalog', label: 'Mi tienda' },
        { id: 'admin', label: 'Mi muro' },
      ]
    : [{ id: 'home', label: 'Mall' }];

  const handleNav = (view: AppView) => {
    if (view === 'admin' && !user) {
      pushToast('info', 'Inicia sesión con Google para acceder a tu perfil, tienda y panel.');
      signInWithGoogle();
      return;
    }
    setSelectedStoreId(null);
    setActiveView(view);
  };

  return (
    <>
      {(settingsOpen || brandMenuOpen) && (
        <div
          className="fixed inset-0 z-30 bg-transparent"
          onClick={() => {
            setSettingsOpen(false);
            setBrandMenuOpen(false);
          }}
        />
      )}
      <header className="sticky top-0 z-40 h-14 bg-white/95 dark:bg-[#16181A]/95 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800">
      <div className="max-w-[1380px] mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand Wordmark Dropdown Menu (Perfil, Mi tienda, Tiendas) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setBrandMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 font-display text-base sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap cursor-pointer hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
          >
            <span>Kora Mercado</span>
            <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${brandMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {brandMenuOpen && (
            <div className="absolute left-0 mt-2 w-64 bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl z-50 p-2 space-y-1">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                Menú Comercial
              </div>
              <button
                type="button"
                onClick={() => {
                  handleNav('home');
                  setBrandMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center gap-2.5"
              >
                <StoreIcon className="w-4 h-4 text-teal-600" />
                <span>Tiendas y Muro Principal</span>
              </button>
              {isSellerOrAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleNav('catalog');
                      setBrandMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <Package className="w-4 h-4 text-teal-600" />
                    <span>Mi Tienda</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleNav('admin');
                      setBrandMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <UserCheck className="w-4 h-4 text-teal-600" />
                    <span>Perfil y Panel del Vendedor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdModalOpen(true);
                      setBrandMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Anunciarse en la app</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        handleNav('developer');
                        setBrandMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-teal-700 dark:text-teal-400 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100/70 dark:hover:bg-teal-950/50 transition-colors cursor-pointer flex items-center gap-2.5"
                    >
                      <Code2 className="w-4 h-4" />
                      <span>Panel de Desarrollador</span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      signInWithGoogle();
                    } else {
                      setActiveView('admin');
                    }
                    setBrandMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-950/60 transition-colors cursor-pointer flex items-center gap-2.5"
                >
                  <StoreIcon className="w-4 h-4" />
                  <span>¿Quieres ser vendedor? Crea tu tienda</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const role = isAdmin ? 'developer' : myStore ? 'seller' : 'buyer';
                  setTutorialRole(role);
                  setBrandMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center gap-2.5"
              >
                <BookOpen className="w-4 h-4 text-teal-600" />
                <span>Guía de uso de mi rol</span>
              </button>
            </div>
          )}
        </div>

        {/* Zone 2: Clean navigation links */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  isActive
                    ? 'border-teal-700 dark:border-teal-400 text-zinc-900 dark:text-white font-semibold'
                    : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Filter, Assistant, Cart, Settings (Compact) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
          <div className="hidden sm:inline-flex">
            <PWAInstallButton compact />
          </div>
          {/* Filter button — only shown on Mall (home) interface */}
          {activeView === 'home' && (
            <>
              <button
                type="button"
                aria-label="Filtros de búsqueda"
                onClick={() => setFilterPanelOpen(!filterPanelOpen)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterPanelOpen
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Filtros</span>
              </button>

              {!searchOpen && !searchQuery ? (
                <button
                  type="button"
                  aria-label="Buscar en Mall"
                  onClick={() => setSearchOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Buscar</span>
                </button>
              ) : (
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar..."
                    aria-label="Buscar en Mall"
                    className="w-32 sm:w-44 pl-8 pr-7 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-teal-600 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      aria-label="Limpiar búsqueda"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="Cerrar búsqueda"
                      onClick={() => setSearchOpen(false)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* Chat / Assistant button */}
          <button
            type="button"
            aria-label="Chat y asistente"
            onClick={() => setAiOpen(true)}
            className="relative inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chat</span>
            {unreadChatCount > 0 && (
              <span className="ml-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                {unreadChatCount}
              </span>
            )}
          </button>

          {/* Icon-only Cart button so Settings icon stays visible on all screens */}
          <button
            type="button"
            aria-label={`Carrito (${user ? totalItems : 0})`}
            title="Carrito"
            onClick={() => {
              if (!user) {
                pushToast('info', 'Inicia sesión con Google para usar el carrito y realizar compras.');
                signInWithGoogle();
                return;
              }
              setCartOpen(true);
            }}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono-num font-bold flex items-center justify-center shadow-xs">
                {totalItems}
              </span>
            )}
          </button>

          {/* Settings button */}
          <div className="relative">
            <button
              type="button"
              aria-label="Configuración de la app"
              onClick={() => setSettingsOpen((v) => !v)}
              className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
                settingsOpen
                  ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                  : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Settings className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white dark:ring-[#16181A]" />
              )}
            </button>

            {/* Settings Dropdown */}
            {settingsOpen && (
              <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-24px)] bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl z-50 p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-2">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5 text-teal-600" />
                    Configuración
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className="text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Active account info */}
                <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Cuenta activa'}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {(user?.displayName || user?.email || 'IN').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
                      Cuenta activa
                    </p>
                    {user ? (
                      <>
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {user.displayName || 'Usuario Kora'}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {user.email || user.uid}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        Invitado (sin sesión)
                      </p>
                    )}
                  </div>
                </div>

                {/* Currency preference */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <Coins className="w-3 h-3" /> Moneda
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCurrency('CRC')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        currency === 'CRC'
                          ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-semibold'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      ₡ CRC
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrency('USD')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        currency === 'USD'
                          ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-semibold'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      $ USD
                    </button>
                  </div>
                </div>

                {/* Theme mode preference */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    {theme === 'dark' ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />} Apariencia
                  </span>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <span>Modo {theme === 'dark' ? 'Oscuro' : 'Claro'}</span>
                    {theme === 'dark' ? <Moon className="w-3.5 h-3.5 text-teal-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
                  </button>
                </div>

                {/* Notifications preference */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <Bell className="w-3 h-3" /> Notificaciones y tonos
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationModalOpen(true);
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <div className="text-left min-w-0">
                      <span className="block font-semibold">
                        {notificationPrefs.enabled ? `Activas · ${currentToneLabel}` : 'Pausadas'}
                      </span>
                      <span className="block text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                        Elegir tonos, likes, vistas y mensajes
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {unreadNotifCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                          {unreadNotifCount}
                        </span>
                      )}
                      <Bell className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    </div>
                  </button>
                </div>

                {/* App Customization shortcut / Seller Invite */}
                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                  {isSellerOrAdmin ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAdModalOpen(true);
                          setSettingsOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-50/60 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs font-semibold text-center transition-colors cursor-pointer"
                      >
                        Pagar publicidad en la app
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStoreId(null);
                            setActiveView('developer');
                            setSettingsOpen(false);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold text-center transition-colors cursor-pointer"
                        >
                          Panel de Desarrollador
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStoreId(null);
                          setActiveView('admin');
                          setSettingsOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium text-center transition-colors cursor-pointer"
                      >
                        Panel del Vendedor
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          signInWithGoogle();
                        } else {
                          setActiveView('admin');
                        }
                        setSettingsOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold text-center transition-colors cursor-pointer"
                    >
                      ¿Quieres vender tus productos? Vende aquí
                    </button>
                  )}
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={() => {
                      const role = isAdmin ? 'developer' : myStore ? 'seller' : 'buyer';
                      setTutorialRole(role);
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-teal-600" />
                    <span>Ver tutoría de mi rol</span>
                  </button>
                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    {user ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await logout();
                          setSettingsOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold text-center transition-colors cursor-pointer"
                      >
                        Cerrar sesión / Cambiar cuenta
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          signInWithGoogle();
                          setSettingsOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold text-center transition-colors cursor-pointer"
                      >
                        Iniciar sesión con Google
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
    </>
  );
}
