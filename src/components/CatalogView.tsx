import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  LayoutGrid,
  Package,
  Plus,
  Rows3,
  Share2,
  Store as StoreIcon,
  Trash2,
} from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import type { Product, Store } from '../types';
import { buildWhatsAppUrl, safeUrl } from '../utils/format';
import { ProductCard } from './ProductCard';
import { ProductEditorModal } from './ProductEditorModal';
import { StoreEditorModal } from './StoreEditorModal';

export function CatalogView() {
  const {
    activeView,
    setActiveView,
    products,
    allSellerProducts,
    stores,
    myStores,
    selectedStoreId,
    setSelectedStoreId,
    searchQuery,
    setShareTarget,
    wallLayout,
    setWallLayout,
    user,
    signInWithGoogle,
    saveProduct,
    deleteProduct,
    deleteStore,
    activeStoreAds,
    trackAdMetric,
    setSelectedProduct,
    setAdModalOpen,
  } = useStore();

  const [activeOwnedStoreId, setActiveOwnedStoreId] = useState<string | null>(null);
  const [storeModalState, setStoreModalState] = useState<{ open: boolean; store: Store | null }>({
    open: false,
    store: null,
  });
  const [deletingStore, setDeletingStore] = useState<Store | null>(null);
  const [deletingStoreLoading, setDeletingStoreLoading] = useState(false);

  const [editingProd, setEditingProd] = useState<Partial<Product> | null>(null);
  const [deletingProd, setDeletingProd] = useState<Product | null>(null);
  const [deletingProdLoading, setDeletingProdLoading] = useState(false);

  useRegisterBackHandler(
    storeModalState.open,
    () => setStoreModalState({ open: false, store: null }),
    'modal'
  );
  useRegisterBackHandler(Boolean(editingProd), () => setEditingProd(null), 'modal');
  useRegisterBackHandler(Boolean(deletingStore), () => setDeletingStore(null), 'modal');
  useRegisterBackHandler(Boolean(deletingProd), () => setDeletingProd(null), 'modal');

  const isPublicStoreMode = activeView === 'store' && Boolean(selectedStoreId);

  // Sync active owned store when myStores changes or selectedStoreId points to an owned store
  useEffect(() => {
    if (isPublicStoreMode) return;
    if (selectedStoreId && myStores.some((s) => s.id === selectedStoreId)) {
      setActiveOwnedStoreId(selectedStoreId);
      return;
    }
    if (activeOwnedStoreId && myStores.some((s) => s.id === activeOwnedStoreId)) {
      return;
    }
    setActiveOwnedStoreId(myStores[0]?.id || null);
  }, [isPublicStoreMode, selectedStoreId, myStores, activeOwnedStoreId]);

  const currentOwnedStore = useMemo(() => {
    if (myStores.length === 0) return null;
    return myStores.find((s) => s.id === activeOwnedStoreId) || myStores[0];
  }, [myStores, activeOwnedStoreId]);

  const publicStore = useMemo(() => {
    if (!isPublicStoreMode || !selectedStoreId) return null;
    return stores.find((s) => s.id === selectedStoreId) || null;
  }, [isPublicStoreMode, selectedStoreId, stores]);

  const myStoreIds = useMemo(() => new Set(myStores.map((s) => s.id)), [myStores]);

  // Deduplicated pool of live products
  const combinedProducts = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    for (const p of allSellerProducts) map.set(p.id, p);
    return Array.from(map.values());
  }, [products, allSellerProducts]);

  // Public Storefront View products (when visiting another seller's store from HomeView/ads)
  const publicStoreProducts = useMemo(() => {
    if (!publicStore) return [];
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (p.storeId !== publicStore.id || p.status !== 'published') return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription} ${p.category} ${p.brand || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publicStore, products, searchQuery]);

  // Strict Owner Products for "Mi tienda": ONLY items owned by the logged-in user in the selected owned store
  const myStoreProducts = useMemo(() => {
    if (!user || !currentOwnedStore) return [];
    const q = searchQuery.trim().toLowerCase();
    return combinedProducts.filter((p) => {
      const belongsToOwner = p.sellerId === user.uid || myStoreIds.has(p.storeId);
      if (!belongsToOwner) return false;
      if (p.storeId !== currentOwnedStore.id) return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription} ${p.category} ${p.brand || ''} ${p.sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [user, currentOwnedStore, combinedProducts, myStoreIds, searchQuery]);

  // Count products per owned store for quick display in the store selector
  const productCountByStore = useMemo(() => {
    const counts = new Map<string, number>();
    if (!user) return counts;
    for (const p of combinedProducts) {
      if (p.sellerId === user.uid || myStoreIds.has(p.storeId)) {
        counts.set(p.storeId, (counts.get(p.storeId) || 0) + 1);
      }
    }
    return counts;
  }, [user, combinedProducts, myStoreIds]);

  const openCreateProductModal = () => {
    if (!currentOwnedStore) {
      setStoreModalState({ open: true, store: null });
      return;
    }
    setEditingProd({
      storeId: currentOwnedStore.id,
      sellerId: user?.uid,
      name: '',
      shortDescription: '',
      description: '',
      sku: `ART-${Date.now().toString().slice(-4)}`,
      category: currentOwnedStore.nicheCategory || 'General',
      condition: 'nuevo',
      brand: currentOwnedStore.name || '',
      price: undefined,
      salePrice: undefined,
      cost: undefined,
      stock: undefined,
      minStockAlert: 3,
      images: [],
      status: 'published',
      featured: false,
      isDailyDeal: false,
      variants: [],
    });
  };

  // 1) Public Storefront Route (when user clicks a store card/banner from HomeView)
  if (isPublicStoreMode) {
    if (!publicStore) {
      return (
        <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-16">
          <div className="max-w-md mx-auto p-8 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-4">
            <StoreIcon className="w-10 h-10 mx-auto text-zinc-400" />
            <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-100">
              Tienda no disponible
            </h1>
            <button
              type="button"
              onClick={() => {
                setSelectedStoreId(null);
                setActiveView('home');
              }}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
            >
              Volver al inicio
            </button>
          </div>
        </main>
      );
    }

    const headerAds = activeStoreAds.filter((ad) => ad.placement === 'hero' || ad.placement === 'both');
    const publicationAds = activeStoreAds.filter((ad) => ad.placement === 'wall' || ad.placement === 'both');
    const smallBannerAds = activeStoreAds.filter(
      (ad) => ad.placement === 'banner' || ad.placement === 'wall' || ad.placement === 'both'
    );
    const activeHeaderAd = headerAds[0] || null;

    const getExternalAdHref = (ad: (typeof activeStoreAds)[number]) => {
      if (ad.storeId !== 'app-promo') return '';
      const direct = safeUrl(ad.targetUrl);
      if (direct) return direct;
      return buildWhatsAppUrl(ad.contactWhatsapp, `Hola, vi tu anuncio "${ad.title || ''}" en Kora Mercado.`);
    };

    const handleOpenAd = (ad: (typeof activeStoreAds)[number]) => {
      trackAdMetric(ad.id, 'clicksCount');
      if (ad.storeId === 'app-promo') {
        setAdModalOpen(true);
        return;
      }
      if (ad.productId) {
        const linked = products.find((p) => p.id === ad.productId);
        if (linked) {
          setSelectedProduct(linked);
          return;
        }
      }
      setSelectedStoreId(ad.storeId);
      setActiveView('store');
    };

    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        {activeHeaderAd && (
          <section className="px-3.5 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-gradient-to-r from-zinc-950 via-teal-950 to-amber-950 text-white border border-amber-500/35 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={safeUrl(activeHeaderAd.imageUrl)}
                alt={activeHeaderAd.title}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-white/20 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider truncate">
                  Encabezado patrocinado · {activeHeaderAd.storeName}
                </p>
                <p className="text-xs sm:text-sm font-bold truncate">{activeHeaderAd.title}</p>
              </div>
            </div>
            {getExternalAdHref(activeHeaderAd) ? (
              <a
                href={getExternalAdHref(activeHeaderAd)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackAdMetric(activeHeaderAd.id, 'clicksCount')}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {activeHeaderAd.ctaLabel || 'Ver'}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenAd(activeHeaderAd)}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {activeHeaderAd.ctaLabel || 'Visitar'}
              </button>
            )}
          </section>
        )}

        <section className="p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <StoreIcon className="w-3.5 h-3.5" />
              <span>Escaparate oficial</span>
              <span aria-hidden="true">·</span>
              <span>SINPE: {publicStore.sinpePhone || 'Habilitado'}</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {publicStore.name}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
              {publicStore.description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShareTarget({ type: 'store', store: publicStore })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir tienda</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedStoreId(null);
                setActiveView('home');
              }}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium cursor-pointer"
            >
              Volver al inicio
            </button>
          </div>
        </section>

        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
            {publicStoreProducts.length}{' '}
            {publicStoreProducts.length === 1 ? 'artículo publicado' : 'artículos publicados'}
          </p>
          <div
            role="group"
            aria-label="Modo de visualización"
            className="inline-flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
          >
            <button
              type="button"
              onClick={() => setWallLayout('grid')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                wallLayout === 'grid'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cuadrícula</span>
            </button>
            <button
              type="button"
              onClick={() => setWallLayout('feed')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                wallLayout === 'feed'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Rows3 className="w-3.5 h-3.5" />
              <span>Publicación a publicación</span>
            </button>
          </div>
        </div>

        {publicStoreProducts.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
            <Package className="w-10 h-10 mx-auto text-zinc-400" />
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Esta tienda aún no tiene artículos publicados
            </p>
          </div>
        ) : (
          <div
            className={
              wallLayout === 'feed'
                ? 'max-w-2xl mx-auto flex flex-col gap-6'
                : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
            }
          >
            {publicStoreProducts.map((p, idx) => {
              const count = idx + 1;
              const pubAd =
                count % 20 === 0 && publicationAds.length > 0
                  ? publicationAds[Math.floor(idx / 20) % publicationAds.length]
                  : null;
              const bannerAd =
                count % 30 === 0 && smallBannerAds.length > 0
                  ? smallBannerAds[Math.floor(idx / 30) % smallBannerAds.length]
                  : null;
              const linkedPubProd = pubAd?.productId ? products.find((x) => x.id === pubAd.productId) : undefined;
              return (
                <React.Fragment key={p.id}>
                  <ProductCard product={p} layout={wallLayout} />
                  {pubAd && linkedPubProd && (
                    <ProductCard
                      product={linkedPubProd}
                      layout={wallLayout}
                      sponsoredLabel="Publicación patrocinada"
                      onSponsoredClick={() => trackAdMetric(pubAd.id, 'clicksCount')}
                    />
                  )}
                  {bannerAd && (
                    <div className="col-span-full my-1 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-950 via-zinc-900 to-teal-950 text-white flex items-center justify-between gap-3 border border-amber-500/35">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={safeUrl(bannerAd.imageUrl)}
                          alt={bannerAd.storeName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider block truncate">
                            Publicidad · {bannerAd.storeName}
                          </span>
                          <p className="text-xs sm:text-sm font-bold truncate">{bannerAd.title}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenAd(bannerAd)}
                        className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {bannerAd.ctaLabel || 'Visitar'}
                      </button>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </main>
    );
  }

  // 2) "Mi tienda" View (Owner's stores & published products)
  if (!user) {
    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-md mx-auto p-8 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-4 shadow-sm">
          <StoreIcon className="w-12 h-12 mx-auto text-teal-600" />
          <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-100">Mi Tienda</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Inicia sesión con Google para crear tiendas, editarlas y administrar los artículos que tienes publicados.
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer transition-transform active:scale-95"
          >
            Iniciar sesión con Google
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Header: Mi tienda + Create Store + Layout Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            Mi tienda
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {myStores.length === 0
              ? 'Crea tu primera tienda para publicar tus artículos.'
              : `${myStores.length} ${myStores.length === 1 ? 'tienda en tu perfil' : 'tiendas en tu perfil'} · Solo ves tus propios artículos publicados`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStoreModalState({ open: true, store: null })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-teal-700/30 dark:border-teal-500/40 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{myStores.length > 0 ? 'Crear otra tienda' : 'Crear tienda'}</span>
          </button>

          {currentOwnedStore && (
            <button
              type="button"
              onClick={openCreateProductModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo artículo</span>
            </button>
          )}

          <div
            role="group"
            aria-label="Modo de visualización"
            className="inline-flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
          >
            <button
              type="button"
              onClick={() => setWallLayout('grid')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                wallLayout === 'grid'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cuadrícula</span>
            </button>
            <button
              type="button"
              onClick={() => setWallLayout('feed')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                wallLayout === 'feed'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Rows3 className="w-3.5 h-3.5" />
              <span>Publicación a publicación</span>
            </button>
          </div>
        </div>
      </div>

      {/* Owner's Stores Selector Cards */}
      {myStores.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Tus tiendas ({myStores.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {myStores.map((store) => {
              const isSelected = currentOwnedStore?.id === store.id;
              const count = productCountByStore.get(store.id) || 0;
              return (
                <div
                  key={store.id}
                  onClick={() => {
                    setActiveOwnedStoreId(store.id);
                    setSelectedStoreId(store.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveOwnedStoreId(store.id);
                      setSelectedStoreId(store.id);
                    }
                  }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-teal-50/70 dark:bg-teal-950/25 border-teal-600 dark:border-teal-500 shadow-xs'
                      : 'bg-white dark:bg-[#16181A] border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 font-display font-bold text-sm"
                      style={{ backgroundColor: store.accentColor || '#0F766E' }}
                    >
                      {store.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="font-display font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                          {store.name}
                        </p>
                        {store.status === 'paused' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                            Pausada
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {store.nicheCategory || 'Tienda en línea'}
                      </p>
                      <p className="text-[11px] font-mono-num text-zinc-600 dark:text-zinc-400">
                        {count} {count === 1 ? 'artículo' : 'artículos'}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`Editar tienda ${store.name}`}
                      title="Editar tienda"
                      onClick={() => setStoreModalState({ open: true, store })}
                      className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar tienda ${store.name}`}
                      title="Eliminar tienda"
                      onClick={() => setDeletingStore(store)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Selected Store Banner + Actions */}
      {currentOwnedStore && (
        <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <StoreIcon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>Tienda seleccionada</span>
              {currentOwnedStore.nicheCategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{currentOwnedStore.nicheCategory}</span>
                </>
              )}
              {currentOwnedStore.sinpePhone && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>SINPE: {currentOwnedStore.sinpePhone}</span>
                </>
              )}
            </div>
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-100 truncate">
              {currentOwnedStore.name}
            </h2>
            {currentOwnedStore.description && (
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
                {currentOwnedStore.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShareTarget({ type: 'store', store: currentOwnedStore })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir</span>
            </button>
            <button
              type="button"
              onClick={() => setStoreModalState({ open: true, store: currentOwnedStore })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar tienda</span>
            </button>
            <button
              type="button"
              onClick={() => setDeletingStore(currentOwnedStore)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Eliminar tienda</span>
            </button>
          </div>
        </section>
      )}

      {/* Owner's Products Inside the Selected Store */}
      {!currentOwnedStore ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-4">
          <StoreIcon className="w-10 h-10 mx-auto text-teal-600" />
          <div className="space-y-1">
            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Aún no tienes tiendas creadas
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Crea tu tienda para empezar a agregar, editar y administrar tus propios productos publicados.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStoreModalState({ open: true, store: null })}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear mi primera tienda</span>
          </button>
        </div>
      ) : myStoreProducts.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-4">
          <Package className="w-10 h-10 mx-auto text-zinc-400" />
          <div className="space-y-1">
            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {searchQuery.trim()
                ? 'No encontramos artículos tuyos con esa búsqueda'
                : `${currentOwnedStore.name} aún no tiene productos publicados`}
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {searchQuery.trim()
                ? 'Limpia el texto del buscador para ver todos los artículos de esta tienda.'
                : 'Agrega tu primer producto en esta tienda para que quede publicado y visible para tus clientes.'}
            </p>
          </div>
          {!searchQuery.trim() && (
            <button
              type="button"
              onClick={openCreateProductModal}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear primer producto</span>
            </button>
          )}
        </div>
      ) : (
        <div
          className={
            wallLayout === 'feed'
              ? 'max-w-2xl mx-auto flex flex-col gap-6'
              : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
          }
        >
          {myStoreProducts.map((p) => (
            <div key={p.id} className="flex flex-col gap-2">
              <div className="relative flex-1 flex flex-col">
                <ProductCard product={p} layout={wallLayout} />
                {p.status !== 'published' && (
                  <span className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-black/80 text-white text-[11px] font-semibold pointer-events-none">
                    {p.status === 'archived' ? 'Pausado' : 'Borrador'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 p-2 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setEditingProd(p)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveProduct({
                      ...p,
                      status: p.status === 'published' ? 'archived' : 'published',
                    })
                  }
                  className="py-1.5 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  {p.status === 'published' ? 'Pausar' : 'Activar'}
                </button>
                <button
                  type="button"
                  aria-label={`Eliminar ${p.name}`}
                  onClick={() => setDeletingProd(p)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Floating "+" button to create product directly inside the active store */}
      {currentOwnedStore && !editingProd && !deletingProd && !storeModalState.open && !deletingStore && (
        <button
          type="button"
          onClick={openCreateProductModal}
          aria-label="Crear nuevo artículo"
          title="Crear nuevo artículo"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 w-14 h-14 rounded-full bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white shadow-xl hover:shadow-2xl flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-7 h-7" />
        </button>
      )}

      {/* Store Create / Edit Modal */}
      <StoreEditorModal
        open={storeModalState.open}
        store={storeModalState.store}
        onClose={() => setStoreModalState({ open: false, store: null })}
        onSaved={(savedStoreId) => {
          setActiveOwnedStoreId(savedStoreId);
          setSelectedStoreId(savedStoreId);
        }}
      />

      {/* Product Create / Edit Modal */}
      <ProductEditorModal
        product={editingProd}
        activeStore={currentOwnedStore}
        onClose={() => setEditingProd(null)}
      />

      {/* Delete Store Confirmation Modal (click-outside to dismiss) */}
      {deletingStore && (
        <div
          onClick={() => !deletingStoreLoading && setDeletingStore(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                ¿Eliminar tienda?
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Vas a eliminar <strong className="text-zinc-900 dark:text-zinc-100">{deletingStore.name}</strong> y todos los artículos publicados dentro de ella. Esta acción no se puede deshacer.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingStoreLoading}
                onClick={() => setDeletingStore(null)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingStoreLoading}
                onClick={async () => {
                  setDeletingStoreLoading(true);
                  try {
                    await deleteStore(deletingStore.id);
                    setDeletingStore(null);
                  } finally {
                    setDeletingStoreLoading(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {deletingStoreLoading ? 'Eliminando...' : 'Eliminar tienda'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe Delete Product Confirmation Modal (click-outside to dismiss) */}
      {deletingProd && (
        <div
          onClick={() => !deletingProdLoading && setDeletingProd(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                ¿Eliminar artículo?
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Vas a eliminar <strong className="text-zinc-900 dark:text-zinc-100">{deletingProd.name}</strong> de tu tienda. Esta acción no se puede deshacer.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingProdLoading}
                onClick={() => setDeletingProd(null)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingProdLoading}
                onClick={async () => {
                  setDeletingProdLoading(true);
                  try {
                    await deleteProduct(deletingProd.id);
                    setDeletingProd(null);
                  } finally {
                    setDeletingProdLoading(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {deletingProdLoading ? 'Eliminando...' : 'Eliminar artículo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
