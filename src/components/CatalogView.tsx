import React, { useMemo, useState } from 'react';
import { LayoutGrid, MapPin, Rows3, Share2, SlidersHorizontal, Store as StoreIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from './ProductCard';
import { buildWhatsAppUrl, normalizeSearchText, safeUrl } from '../utils/format';

export function CatalogView() {
  const {
    products,
    allSellerProducts,
    stores,
    selectedStoreId,
    setSelectedStoreId,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    setShareTarget,
    wallLayout,
    setWallLayout,
    activeStoreAds,
    boostedStorePriority,
    trackAdMetric,
    setSelectedProduct,
    setActiveView,
    setAdModalOpen,
    user,
    myStore,
    isAdmin,
    signInWithGoogle,
  } = useStore();

  const [onlyDeals, setOnlyDeals] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyDelivery, setOnlyDelivery] = useState(false);
  const [selectedZone, setSelectedZone] = useState('Todas');
  const [selectedCondition, setSelectedCondition] = useState('Todas');
  const [selectedBrand, setSelectedBrand] = useState('Todas');
  const [maxPrice, setMaxPrice] = useState<number>(300000);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'best'>('featured');

  const activeStore = selectedStoreId ? stores.find((s) => s.id === selectedStoreId) : null;

  const storeById = useMemo(() => {
    const map = new Map<string, (typeof stores)[number]>();
    stores.forEach((s) => map.set(s.id, s));
    return map;
  }, [stores]);

  const combinedProducts = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    products.forEach((p) => map.set(p.id, p));
    allSellerProducts.forEach((p) => map.set(p.id, p));
    return Array.from(map.values());
  }, [products, allSellerProducts]);

  const zones = useMemo(() => {
    const map = new Map<string, string>();
    map.set('todas', 'Todas');
    ['San José', 'Escazú', 'Heredia', 'Alajuela', 'Cartago', 'Guanacaste', 'Puntarenas', 'Limón'].forEach((z) =>
      map.set(normalizeSearchText(z), z)
    );
    stores.forEach((s) => {
      if (s.physicalAddress) {
        const part = s.physicalAddress.split(',')[0].trim();
        if (part) map.set(normalizeSearchText(part), part);
      }
    });
    return Array.from(map.values());
  }, [stores]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Todas']);
    combinedProducts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [combinedProducts]);

  const brands = useMemo(() => {
    const set = new Set<string>(['Todas']);
    combinedProducts.forEach((p) => {
      if (p.brand) set.add(p.brand);
    });
    return Array.from(set);
  }, [combinedProducts]);

  const filtered = useMemo(() => {
    if (!user) return [];
    const q = normalizeSearchText(searchQuery);
    const normCat = normalizeSearchText(selectedCategory);
    const normZone = normalizeSearchText(selectedZone);
    return combinedProducts
      .filter((p) => {
        const store = storeById.get(p.storeId);
        // Only show items belonging to the logged-in owner/seller
        const isOwner = p.sellerId === user.uid || (myStore && p.storeId === myStore.id) || isAdmin;
        if (!isOwner) return false;

        if (selectedStoreId && p.storeId !== selectedStoreId) return false;
        if (
          selectedCategory !== 'Todas' &&
          normalizeSearchText(p.category) !== normCat &&
          normalizeSearchText(store?.nicheCategory) !== normCat
        ) {
          return false;
        }
        if (selectedBrand !== 'Todas' && p.brand !== selectedBrand) return false;
        if (selectedCondition !== 'Todas' && (p.condition || 'nuevo') !== selectedCondition) return false;
        if (selectedZone !== 'Todas') {
          const locHay = normalizeSearchText([store?.physicalAddress || '', p.shippingInfo || ''].join(' '));
          if (!locHay.includes(normZone)) return false;
        }
        if (onlyDelivery && store && !store.deliveryEnabled) return false;
        if (onlyDeals && !(p.salePrice && p.salePrice > 0 && p.salePrice < p.price)) return false;
        if (onlyInStock && p.stock <= 0) return false;
        const effective = p.salePrice && p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
        if (effective > maxPrice) return false;
        if (q) {
          const hay = normalizeSearchText(
            [p.name, p.shortDescription, p.category, p.brand || '', p.sku, store?.name || '', ...(p.tags || [])].join(' ')
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = a.salePrice && a.salePrice > 0 ? a.salePrice : a.price;
        const pb = b.salePrice && b.salePrice > 0 ? b.salePrice : b.price;
        if (sortBy === 'price_asc') return pa - pb;
        if (sortBy === 'price_desc') return pb - pa;
        if (sortBy === 'best') return b.salesCount - a.salesCount;
        const boostDiff = (boostedStorePriority.get(b.storeId) || 0) - (boostedStorePriority.get(a.storeId) || 0);
        if (boostDiff !== 0) return boostDiff;
        return Number(b.featured) - Number(a.featured);
      });
  }, [
    combinedProducts,
    storeById,
    selectedStoreId,
    selectedCategory,
    selectedBrand,
    selectedCondition,
    selectedZone,
    onlyDelivery,
    onlyDeals,
    onlyInStock,
    maxPrice,
    searchQuery,
    sortBy,
    boostedStorePriority,
    user,
    myStore,
    isAdmin,
  ]);

  if (!user) {
    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-md mx-auto p-8 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-4 shadow-sm">
          <StoreIcon className="w-12 h-12 mx-auto text-teal-600" />
          <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-100">Mi Tienda</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Inicia sesión con Google para ver y administrar los artículos que tienes a la venta en tu tienda.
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
      {/* Store header if viewing a specific seller storefront */}
      {activeStore && (
        <section className="p-6 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <StoreIcon className="w-3.5 h-3.5" />
              <span>Escaparate oficial</span>
              <span aria-hidden="true">·</span>
              <span>SINPE: {activeStore.sinpePhone || 'Habilitado'}</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {activeStore.name}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
              {activeStore.description}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShareTarget({ type: 'store', store: activeStore })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir tienda</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedStoreId(null)}
              className="px-3.5 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium cursor-pointer"
            >
              Ver todas las tiendas
            </button>
          </div>
        </section>
      )}

      {/* Title & Sort */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {activeStore ? `Productos de ${activeStore.name}` : 'Catálogo de productos'}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono-num">
            {filtered.length} {filtered.length === 1 ? 'resultado disponible' : 'resultados disponibles'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 min-h-[40px] rounded-lg bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200"
          >
            <option value="featured">Ordenar: Destacados</option>
            <option value="price_asc">Precio: Menor a mayor</option>
            <option value="price_desc">Precio: Mayor a menor</option>
            <option value="best">Más vendidos</option>
          </select>
        </div>
      </div>

      {/* Category segmented filter bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === cat
                ? 'bg-teal-700 text-white'
                : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Filter toolbar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          <SlidersHorizontal className="w-4 h-4" />
          <span>Filtros</span>
        </div>

        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-700 dark:text-zinc-200">
          <MapPin className="w-3.5 h-3.5 text-zinc-500" />
          <select
            value={selectedZone}
            onChange={(e) => setSelectedZone(e.target.value)}
            className="bg-transparent focus:outline-none cursor-pointer"
          >
            {zones.map((z) => (
              <option key={z} value={z} className="bg-white dark:bg-zinc-900">
                Zona: {z}
              </option>
            ))}
          </select>
        </label>

        <select
          value={selectedCondition}
          onChange={(e) => setSelectedCondition(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-700 dark:text-zinc-200"
        >
          <option value="Todas">Tipo: Todos</option>
          <option value="nuevo">Artículo nuevo</option>
          <option value="usado">Artículo usado</option>
          <option value="servicio">Servicio</option>
        </select>

        <select
          value={selectedBrand}
          onChange={(e) => setSelectedBrand(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-700 dark:text-zinc-200"
        >
          {brands.map((b) => (
            <option key={b} value={b}>
              Marca: {b}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyDelivery}
            onChange={(e) => setOnlyDelivery(e.target.checked)}
            className="rounded border-zinc-300 text-teal-700 focus:ring-teal-600"
          />
          <span>Con envíos</span>
        </label>

        <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyDeals}
            onChange={(e) => setOnlyDeals(e.target.checked)}
            className="rounded border-zinc-300 text-teal-700 focus:ring-teal-600"
          />
          <span>Solo ofertas</span>
        </label>

        <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
            className="rounded border-zinc-300 text-teal-700 focus:ring-teal-600"
          />
          <span>Solo con stock</span>
        </label>

        <div className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
          <span>Hasta:</span>
          <input
            type="range"
            min={10000}
            max={300000}
            step={5000}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="w-28 accent-teal-700"
          />
          <span className="font-price font-medium text-zinc-800 dark:text-zinc-200">₡{maxPrice.toLocaleString('es-CR')}</span>
        </div>

        {(selectedCategory !== 'Todas' || selectedZone !== 'Todas' || selectedCondition !== 'Todas' || selectedBrand !== 'Todas' || onlyDelivery || onlyDeals || onlyInStock || searchQuery) && (
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Todas');
              setSelectedZone('Todas');
              setSelectedCondition('Todas');
              setSelectedBrand('Todas');
              setOnlyDelivery(false);
              setOnlyDeals(false);
              setOnlyInStock(false);
              setMaxPrice(300000);
              setSearchQuery('');
            }}
            className="ml-auto text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
          <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            No encontramos productos con esos filtros
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Prueba ampliando el rango de precio o seleccionando otra categoría.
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
          {filtered.map((p, idx) => {
            const isAdSlot = (idx + 1) % 20 === 0 && activeStoreAds.length > 0;
            const slotAd = isAdSlot ? activeStoreAds[Math.floor(idx / 20) % activeStoreAds.length] : null;
            return (
              <React.Fragment key={p.id}>
                <ProductCard product={p} layout={wallLayout} />
                {slotAd && (() => {
                  const extHref =
                    slotAd.storeId === 'app-promo'
                      ? safeUrl(slotAd.targetUrl) ||
                        buildWhatsAppUrl(slotAd.contactWhatsapp, `Hola, vi tu anuncio "${slotAd.title}" en Kora Mercado.`)
                      : '';
                  return (
                    <div className="col-span-full my-3 p-5 rounded-2xl bg-gradient-to-r from-amber-900 via-zinc-900 to-teal-950 text-white flex flex-col sm:flex-row items-center justify-between gap-4 border border-amber-500/30 shadow-lg">
                      <div className="space-y-1 min-w-0 text-center sm:text-left">
                        <span className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
                          Anuncio Patrocinado · {slotAd.storeName}
                        </span>
                        <h3 className="font-display text-lg font-bold truncate">{slotAd.title}</h3>
                        <p className="text-xs text-zinc-200 line-clamp-2">{slotAd.subtitle}</p>
                      </div>
                      {extHref ? (
                        <a
                          href={extHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackAdMetric(slotAd.id, 'clicksCount')}
                          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0"
                        >
                          {slotAd.ctaLabel || 'Contactar ahora'}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            trackAdMetric(slotAd.id, 'clicksCount');
                            if (slotAd.storeId === 'app-promo') {
                              setAdModalOpen(true);
                              return;
                            }
                            if (slotAd.productId) {
                              const found = products.find((item) => item.id === slotAd.productId);
                              if (found) {
                                setSelectedProduct(found);
                                return;
                              }
                            }
                            setSelectedStoreId(slotAd.storeId);
                            setActiveView('store');
                          }}
                          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {slotAd.ctaLabel || 'Visitar tienda'}
                        </button>
                      )}
                    </div>
                  );
                })()}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </main>
  );
}
