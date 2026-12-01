import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MapPin,
  Play,
  Rows3,
  Search,
  SlidersHorizontal,
  Store as StoreIcon,
  Tag,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from './ProductCard';
import { SELLER_PRODUCT_TYPES } from '../data/defaults';
import { formatPrice, normalizeSearchText, safeUrl, buildWhatsAppUrl } from '../utils/format';

type PricePreset = 'all' | 'under_25k' | '25k_50k' | '50k_100k' | 'over_100k' | 'custom';
type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'best' | 'rating';

const COMMON_ZONES = [
  'San José',
  'Escazú',
  'Heredia',
  'Alajuela',
  'Cartago',
  'Guanacaste',
  'Puntarenas',
  'Limón',
];

type HeroSlideItem = {
  id: string;
  adId?: string;
  storeId?: string;
  storeName?: string;
  contactWhatsapp?: string;
  targetUrl?: string;
  isManagedByApp?: boolean;
  isSponsored?: boolean;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  targetCategory?: string;
  productId?: string;
  mediaType?: 'image' | 'video';
  mediaUrl: string;
};

interface HeroCarouselProps {
  heroItems: HeroSlideItem[];
  slideIntervalMs: number;
  getExternalAdHref: (ad: { storeId?: string; targetUrl?: string; contactWhatsapp?: string; title?: string }) => string;
  onOpenAdTarget: (ad: { id: string; storeId: string; productId?: string }) => void;
  onTrackAdClick: (adId: string) => void;
  onSelectProductById: (productId: string) => void;
  onBrowseCategory: (category: string) => void;
}

function HeroCarousel({
  heroItems,
  slideIntervalMs,
  getExternalAdHref,
  onOpenAdTarget,
  onTrackAdClick,
  onSelectProductById,
  onBrowseCategory,
}: HeroCarouselProps) {
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (heroItems.length <= 1) return;
    const interval = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % heroItems.length);
    }, Math.max(2500, slideIntervalMs || 5500));
    return () => clearInterval(interval);
  }, [heroItems.length, slideIntervalMs]);

  const currentSlide = heroItems[slideIdx % Math.max(1, heroItems.length)];
  if (!currentSlide) return null;

  const handleSlideCta = () => {
    if (currentSlide.isSponsored && currentSlide.adId && currentSlide.storeId) {
      onOpenAdTarget({
        id: currentSlide.adId,
        storeId: currentSlide.storeId,
        productId: currentSlide.productId,
      });
      return;
    }
    if (currentSlide.productId) {
      onSelectProductById(currentSlide.productId);
      return;
    }
    onBrowseCategory(currentSlide.targetCategory && currentSlide.targetCategory !== 'Todas' ? currentSlide.targetCategory : 'Todas');
  };

  const extHeroHref = currentSlide.isSponsored ? getExternalAdHref(currentSlide) : '';

  return (
    <section className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900 h-[400px] sm:h-[440px] lg:h-[470px] flex items-end">
      {currentSlide.mediaType === 'video' && safeUrl(currentSlide.mediaUrl) ? (
        <video
          src={safeUrl(currentSlide.mediaUrl)}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <img
          src={safeUrl(currentSlide.mediaUrl)}
          alt={currentSlide.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {/* Measured contrast scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />

      <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <p className={`text-xs font-medium tracking-wider ${currentSlide.isSponsored ? 'text-amber-300' : 'text-teal-300'}`}>
            {currentSlide.isSponsored
              ? `Anuncio patrocinado · ${currentSlide.storeName}`
              : 'Costa Rica · Compra Segura · Mis Recompensas'}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight [text-wrap:balance]">
            {currentSlide.title}
          </h1>
          <p className="text-sm sm:text-base text-zinc-200 max-w-xl leading-relaxed">
            {currentSlide.subtitle}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {extHeroHref ? (
              <a
                href={extHeroHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => currentSlide.adId && onTrackAdClick(currentSlide.adId)}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-lg text-sm font-semibold transition-colors bg-amber-400 hover:bg-amber-300 text-zinc-950"
              >
                <span>{currentSlide.ctaLabel || 'Contactar ahora'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleSlideCta}
                className={`inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  currentSlide.isSponsored
                    ? 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
                    : 'bg-teal-600 hover:bg-teal-500 text-white'
                }`}
              >
                <span>{currentSlide.ctaLabel || 'Explorar ahora'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {heroItems.length > 1 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Diapositiva anterior"
              onClick={() => setSlideIdx((prev) => (prev - 1 + heroItems.length) % heroItems.length)}
              className="w-10 h-10 rounded-lg bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5">
              {heroItems.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Ir a diapositiva ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === slideIdx % heroItems.length
                      ? s.isSponsored
                        ? 'w-6 bg-amber-400'
                        : 'w-6 bg-teal-400'
                      : 'w-2 bg-white/40'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Siguiente diapositiva"
              onClick={() => setSlideIdx((prev) => (prev + 1) % heroItems.length)}
              className="w-10 h-10 rounded-lg bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export function HomeView() {
  const {
    config,
    products,
    stores,
    videos,
    currency,
    searchQuery,
    setSearchQuery,
    setActiveView,
    setSelectedCategory,
    setSelectedProduct,
    setSelectedStoreId,
    usingStarterFallback,
    isAdmin,
    seedStarterCatalog,
    filterPanelOpen,
    setFilterPanelOpen,
    wallLayout,
    setWallLayout,
    activeStoreAds,
    boostedStorePriority,
    trackAdMetric,
    setAdModalOpen,
  } = useStore();

  const [selectedNiche, setSelectedNiche] = useState<string>('Todas');
  const [selectedZone, setSelectedZone] = useState<string>('Todas');
  const [pricePreset, setPricePreset] = useState<PricePreset>('all');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [selectedSellerStore, setSelectedSellerStore] = useState<string>('Todas');
  const [selectedCondition, setSelectedCondition] = useState<string>('Todas');
  const [onlyDelivery, setOnlyDelivery] = useState(false);
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const heroItems = useMemo(() => {
    const adSlides = activeStoreAds
      .filter((ad) => ad.placement === 'hero' || ad.placement === 'both')
      .map((ad) => ({
        id: `ad-${ad.id}`,
        adId: ad.id,
        storeId: ad.storeId,
        storeName: ad.storeName,
        contactWhatsapp: ad.contactWhatsapp,
        targetUrl: ad.targetUrl,
        isManagedByApp: ad.isManagedByApp,
        isSponsored: true,
        title: ad.title,
        subtitle: ad.subtitle,
        ctaLabel: ad.ctaLabel,
        targetCategory: 'Todas',
        productId: ad.productId,
        mediaType: 'image' as const,
        mediaUrl: ad.imageUrl,
      }));
    const baseSlides = config.slides.map((s) => ({
      ...s,
      adId: undefined as string | undefined,
      storeId: undefined as string | undefined,
      storeName: undefined as string | undefined,
      contactWhatsapp: undefined as string | undefined,
      targetUrl: undefined as string | undefined,
      isManagedByApp: false,
      isSponsored: false,
    }));
    return [...adSlides, ...baseSlides];
  }, [activeStoreAds, config.slides]);

  const wallAds = useMemo(
    () => activeStoreAds.filter((ad) => ad.placement === 'wall' || ad.placement === 'both'),
    [activeStoreAds]
  );

  const storeById = useMemo(() => {
    const map = new Map<string, (typeof stores)[number]>();
    for (const s of stores) map.set(s.id, s);
    return map;
  }, [stores]);

  // Dynamic niches from products + seller store niches + standard categories
  const nicheOptions = useMemo(() => {
    const set = new Set<string>(['Todas']);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    stores.forEach((s) => {
      if (s.nicheCategory) set.add(s.nicheCategory);
    });
    SELLER_PRODUCT_TYPES.forEach((t) => set.add(t));
    return Array.from(set);
  }, [products, stores]);

  // Dynamic zones from seller locations + Costa Rica zones
  const zoneOptions = useMemo(() => {
    const map = new Map<string, string>();
    map.set('todas', 'Todas');
    for (const z of COMMON_ZONES) {
      map.set(normalizeSearchText(z), z);
    }
    for (const s of stores) {
      if (s.physicalAddress) {
        const firstPart = s.physicalAddress.split(',')[0].trim();
        if (firstPart) {
          const norm = normalizeSearchText(firstPart);
          if (!map.has(norm)) map.set(norm, firstPart);
        }
      }
    }
    return Array.from(map.values());
  }, [stores]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedNiche !== 'Todas' ||
      selectedZone !== 'Todas' ||
      pricePreset !== 'all' ||
      minPrice.trim() ||
      maxPrice.trim() ||
      selectedSellerStore !== 'Todas' ||
      selectedCondition !== 'Todas' ||
      onlyDelivery ||
      onlyDeals ||
      onlyInStock ||
      sortBy !== 'featured'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedNiche('Todas');
    setSelectedZone('Todas');
    setPricePreset('all');
    setMinPrice('');
    setMaxPrice('');
    setSelectedSellerStore('Todas');
    setSelectedCondition('Todas');
    setOnlyDelivery(false);
    setOnlyDeals(false);
    setOnlyInStock(false);
    setSortBy('featured');
  };

  const filteredWallProducts = useMemo(() => {
    const normQuery = normalizeSearchText(searchQuery);
    const normNiche = normalizeSearchText(selectedNiche);
    const normZone = normalizeSearchText(selectedZone);
    const customMin = minPrice.trim() ? Number(minPrice) : null;
    const customMax = maxPrice.trim() ? Number(maxPrice) : null;

    return products
      .filter((p) => {
        const store = storeById.get(p.storeId);
        const effectivePrice =
          p.salePrice && p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;

        if (normQuery) {
          const searchable = normalizeSearchText(
            [p.name, p.shortDescription, p.category, p.brand || '', store?.name || '', ...(p.tags || [])].join(' ')
          );
          if (!searchable.includes(normQuery)) return false;
        }

        if (selectedNiche !== 'Todas') {
          const prodCat = normalizeSearchText(p.category);
          const storeNiche = normalizeSearchText(store?.nicheCategory);
          if (prodCat !== normNiche && storeNiche !== normNiche) return false;
        }

        if (selectedZone !== 'Todas') {
          const locationHay = normalizeSearchText(
            [store?.physicalAddress || '', p.shippingInfo || ''].join(' ')
          );
          if (!locationHay.includes(normZone)) return false;
        }

        if (selectedSellerStore !== 'Todas' && p.storeId !== selectedSellerStore) {
          return false;
        }

        if (selectedCondition !== 'Todas' && (p.condition || 'nuevo') !== selectedCondition) {
          return false;
        }

        if (onlyDelivery && store && !store.deliveryEnabled) return false;
        if (onlyDeals && !(p.salePrice && p.salePrice > 0 && p.salePrice < p.price)) return false;
        if (onlyInStock && p.stock <= 0) return false;

        if (pricePreset === 'under_25k' && effectivePrice > 25000) return false;
        if (pricePreset === '25k_50k' && (effectivePrice < 25000 || effectivePrice > 50000)) return false;
        if (pricePreset === '50k_100k' && (effectivePrice < 50000 || effectivePrice > 100000)) return false;
        if (pricePreset === 'over_100k' && effectivePrice < 100000) return false;
        if (pricePreset === 'custom') {
          if (customMin !== null && Number.isFinite(customMin) && effectivePrice < customMin) return false;
          if (customMax !== null && Number.isFinite(customMax) && effectivePrice > customMax) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const pa = a.salePrice && a.salePrice > 0 ? a.salePrice : a.price;
        const pb = b.salePrice && b.salePrice > 0 ? b.salePrice : b.price;
        if (sortBy === 'price_asc') return pa - pb;
        if (sortBy === 'price_desc') return pb - pa;
        if (sortBy === 'best') return b.salesCount - a.salesCount;
        if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
        const boostDiff = (boostedStorePriority.get(b.storeId) || 0) - (boostedStorePriority.get(a.storeId) || 0);
        if (boostDiff !== 0) return boostDiff;
        return Number(b.featured) - Number(a.featured);
      });
  }, [
    products,
    storeById,
    searchQuery,
    selectedNiche,
    selectedZone,
    selectedSellerStore,
    selectedCondition,
    onlyDelivery,
    onlyDeals,
    onlyInStock,
    pricePreset,
    minPrice,
    maxPrice,
    sortBy,
    boostedStorePriority,
  ]);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.category, (map.get(p.category) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [products]);

  const featuredProducts = useMemo(
    () =>
      [...products]
        .filter((p) => p.featured || (boostedStorePriority.get(p.storeId) || 0) > 0)
        .sort((a, b) => (boostedStorePriority.get(b.storeId) || 0) - (boostedStorePriority.get(a.storeId) || 0))
        .slice(0, 8),
    [products, boostedStorePriority]
  );
  const dailyDeals = useMemo(() => products.filter((p) => p.isDailyDeal || (p.salePrice && p.salePrice > 0)).slice(0, 4), [products]);
  const newArrivals = useMemo(() => products.slice(0, 4), [products]);
  const bestSellers = useMemo(() => [...products].sort((a, b) => b.salesCount - a.salesCount).slice(0, 4), [products]);

  const getExternalAdHref = (ad: { storeId?: string; targetUrl?: string; contactWhatsapp?: string; title?: string }) => {
    if (ad.storeId !== 'app-promo') return '';
    const direct = safeUrl(ad.targetUrl);
    if (direct) return direct;
    return buildWhatsAppUrl(ad.contactWhatsapp, `Hola, vi tu anuncio "${ad.title || ''}" en Kora Mercado.`);
  };

  const handleOpenAdTarget = (ad: { id: string; storeId: string; productId?: string }) => {
    trackAdMetric(ad.id, 'clicksCount');
    if (ad.storeId === 'app-promo') {
      setAdModalOpen(true);
      return;
    }
    if (ad.productId) {
      const found = products.find((p) => p.id === ad.productId);
      if (found) {
        setSelectedProduct(found);
        return;
      }
    }
    setSelectedStoreId(ad.storeId);
    setActiveView('store');
  };

  const handleSelectProductById = (productId: string) => {
    const found = products.find((p) => p.id === productId);
    if (found) {
      setSelectedProduct(found);
      return;
    }
    setSelectedCategory('Todas');
    setActiveView('catalog');
  };

  const handleBrowseCategory = (category: string) => {
    setSelectedCategory(category || 'Todas');
    setActiveView('catalog');
  };

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10">
      {/* Main Wall Search & Collapsible Filter Panel */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-3.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Article Name Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar artículo por nombre (ej. perfume, cafetera, audífonos)..."
              aria-label="Buscar por nombre de artículo"
              className="w-full pl-10 pr-9 py-2.5 min-h-[44px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Layout Mode Segmented Control: Publicación a publicación vs Cuadrícula */}
          <div
            role="group"
            aria-label="Modo de visualización"
            className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shrink-0 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setWallLayout('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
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
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                wallLayout === 'feed'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Rows3 className="w-3.5 h-3.5" />
              <span>Publicación a publicación</span>
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>

        {/* Collapsible Filter Panel (pestaña que se abre y cierra) */}
        {filterPanelOpen && (
          <div className="pt-3.5 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
                Filtros avanzados y ordenamiento
              </span>
              <button
                type="button"
                onClick={() => setFilterPanelOpen(false)}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                Cerrar pestaña
              </button>
            </div>

            {/* Primary Filter Controls: Nicho, Zona, Precio, Orden */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {/* Nicho */}
              <label className="flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <Tag className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Nicho:</span>
                <select
                  value={selectedNiche}
                  onChange={(e) => setSelectedNiche(e.target.value)}
                  aria-label="Filtrar por nicho"
                  className="w-full bg-transparent text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none cursor-pointer truncate"
                >
                  {nicheOptions.map((niche) => (
                    <option key={niche} value={niche} className="bg-white dark:bg-zinc-900">
                      {niche}
                    </option>
                  ))}
                </select>
              </label>

              {/* Zona */}
              <label className="flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Zona:</span>
                <select
                  value={selectedZone}
                  onChange={(e) => setSelectedZone(e.target.value)}
                  aria-label="Filtrar por zona"
                  className="w-full bg-transparent text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none cursor-pointer truncate"
                >
                  {zoneOptions.map((zone) => (
                    <option key={zone} value={zone} className="bg-white dark:bg-zinc-900">
                      {zone}
                    </option>
                  ))}
                </select>
              </label>

              {/* Precio */}
              <label className="flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0 font-mono-num">₡</span>
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Precio:</span>
                <select
                  value={pricePreset}
                  onChange={(e) => setPricePreset(e.target.value as PricePreset)}
                  aria-label="Filtrar por rango de precio"
                  className="w-full bg-transparent text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none cursor-pointer truncate"
                >
                  <option value="all" className="bg-white dark:bg-zinc-900">Todos</option>
                  <option value="under_25k" className="bg-white dark:bg-zinc-900">Hasta ₡25,000</option>
                  <option value="25k_50k" className="bg-white dark:bg-zinc-900">₡25,000 – ₡50,000</option>
                  <option value="50k_100k" className="bg-white dark:bg-zinc-900">₡50,000 – ₡100,000</option>
                  <option value="over_100k" className="bg-white dark:bg-zinc-900">Más de ₡100,000</option>
                  <option value="custom" className="bg-white dark:bg-zinc-900">Personalizado</option>
                </select>
              </label>

              {/* Orden */}
              <label className="flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Orden:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Ordenar resultados"
                  className="w-full bg-transparent text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none cursor-pointer truncate"
                >
                  <option value="featured" className="bg-white dark:bg-zinc-900">Destacados</option>
                  <option value="price_asc" className="bg-white dark:bg-zinc-900">Menor precio</option>
                  <option value="price_desc" className="bg-white dark:bg-zinc-900">Mayor precio</option>
                  <option value="best" className="bg-white dark:bg-zinc-900">Más vendidos</option>
                  <option value="rating" className="bg-white dark:bg-zinc-900">Mejor calificados</option>
                </select>
              </label>
            </div>

            {/* Custom Min/Max Price inputs when custom range is selected */}
            {pricePreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-zinc-500">Mínimo (₡):</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="0"
                    className="w-28 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 font-mono-num"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-zinc-500">Máximo (₡):</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="300000"
                    className="w-28 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 font-mono-num"
                  />
                </div>
              </div>
            )}

            {/* Extra Filters Row (Store, Delivery, Deals, Stock) */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <StoreIcon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span className="text-zinc-500">Vendedor:</span>
                <select
                  value={selectedSellerStore}
                  onChange={(e) => setSelectedSellerStore(e.target.value)}
                  className="bg-transparent text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none cursor-pointer"
                >
                  <option value="Todas" className="bg-white dark:bg-zinc-900">Todas las tiendas</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id} className="bg-white dark:bg-zinc-900">
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <span className="text-zinc-500">Tipo:</span>
                <select
                  value={selectedCondition}
                  onChange={(e) => setSelectedCondition(e.target.value)}
                  className="bg-transparent text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none cursor-pointer"
                >
                  <option value="Todas" className="bg-white dark:bg-zinc-900">Todos</option>
                  <option value="nuevo" className="bg-white dark:bg-zinc-900">Artículo nuevo</option>
                  <option value="usado" className="bg-white dark:bg-zinc-900">Artículo usado</option>
                  <option value="servicio" className="bg-white dark:bg-zinc-900">Servicio</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyDelivery}
                  onChange={(e) => setOnlyDelivery(e.target.checked)}
                  className="rounded border-zinc-300 text-teal-700"
                />
                <span>Con envíos</span>
              </label>

              <label className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyDeals}
                  onChange={(e) => setOnlyDeals(e.target.checked)}
                  className="rounded border-zinc-300 text-teal-700"
                />
                <span>Solo ofertas</span>
              </label>

              <label className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="rounded border-zinc-300 text-teal-700"
                />
                <span>Solo disponibles</span>
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Live Filtered Wall Results when searching or filtering */}
      {hasActiveFilters && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                Resultados en el muro
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono-num">
                {filteredWallProducts.length}{' '}
                {filteredWallProducts.length === 1 ? 'artículo encontrado' : 'artículos encontrados'}
                {pricePreset === 'custom' && (minPrice || maxPrice)
                  ? ` · Rango ${minPrice ? formatPrice(Number(minPrice), currency, config.usdExchangeRate) : '₡0'} – ${maxPrice ? formatPrice(Number(maxPrice), currency, config.usdExchangeRate) : 'Sin límite'}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Ver todo el muro
            </button>
          </div>

          {filteredWallProducts.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
              <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                No encontramos artículos con esos criterios
              </p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Intenta buscando otro nombre o ajustando los filtros de precio, zona o nicho.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                Restablecer filtros
              </button>
            </div>
          ) : (
            <div
              className={
                wallLayout === 'feed'
                  ? 'max-w-2xl mx-auto flex flex-col gap-6'
                  : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
              }
            >
              {filteredWallProducts.map((p, idx) => {
                const isBannerSlot = (idx + 1) % 20 === 0;
                const slotNum = Math.floor(idx / 20);
                const sponsoredAd = wallAds.length > 0 ? wallAds[slotNum % wallAds.length] : null;
                const banner = config.slides[slotNum % Math.max(1, config.slides.length)] || config.slides[0];
                return (
                  <React.Fragment key={p.id}>
                    <ProductCard product={p} layout={wallLayout} />
                    {isBannerSlot && sponsoredAd && (() => {
                      const extHref = getExternalAdHref(sponsoredAd);
                      return (
                        <div className="col-span-full my-3 p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-amber-900 via-zinc-900 to-teal-950 text-white flex flex-col sm:flex-row items-center justify-between gap-4 border border-amber-500/30 shadow-xl">
                          <div className="flex items-center gap-4 min-w-0">
                            <img
                              src={safeUrl(sponsoredAd.imageUrl)}
                              alt={sponsoredAd.storeName}
                              referrerPolicy="no-referrer"
                              className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
                            />
                            <div className="space-y-1 min-w-0">
                              <span className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
                                Anuncio Patrocinado · {sponsoredAd.storeName}
                              </span>
                              <h3 className="font-display text-lg sm:text-xl font-bold truncate">{sponsoredAd.title}</h3>
                              <p className="text-xs text-zinc-200 line-clamp-2">{sponsoredAd.subtitle}</p>
                            </div>
                          </div>
                          {extHref ? (
                            <a
                              href={extHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => trackAdMetric(sponsoredAd.id, 'clicksCount')}
                              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold transition-colors shrink-0 whitespace-nowrap"
                            >
                              {sponsoredAd.ctaLabel || 'Contactar ahora'}
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenAdTarget(sponsoredAd)}
                              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                            >
                              {sponsoredAd.ctaLabel || 'Visitar tienda'}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                    {isBannerSlot && !sponsoredAd && banner && (
                      <div className="col-span-full my-4 p-6 rounded-2xl bg-gradient-to-r from-teal-800 to-teal-950 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
                        <div className="space-y-1 text-center sm:text-left">
                          <span className="text-[11px] font-semibold text-teal-300 uppercase tracking-wider">Destacado Comercial</span>
                          <h3 className="font-display text-xl font-bold">{banner.title}</h3>
                          <p className="text-xs text-zinc-200">{banner.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (banner.targetCategory) setSelectedCategory(banner.targetCategory);
                            setActiveView('catalog');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-white text-teal-950 text-xs font-semibold hover:bg-teal-50 transition-colors shrink-0 cursor-pointer"
                        >
                          {banner.ctaLabel || 'Ver oferta'}
                        </button>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Admin seed notice if Firestore catalog hasn't been initialized yet */}
      {!hasActiveFilters && usingStarterFallback && isAdmin && (
        <div className="p-4 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/60 dark:bg-teal-950/30 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-zinc-800 dark:text-zinc-200">
            Tu base de datos Firestore está conectada. Inicializa el catálogo base de Costa Rica para habilitar compras reales en línea.
          </p>
          <button
            type="button"
            onClick={seedStarterCatalog}
            className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium cursor-pointer"
          >
            Inicializar Catálogo en Firestore
          </button>
        </div>
      )}

      {/* Dynamic Hero Carousel (isolated timer state so cards below never re-render on slide change) */}
      {!hasActiveFilters && heroItems.length > 0 && (
        <HeroCarousel
          heroItems={heroItems}
          slideIntervalMs={config.slideIntervalMs}
          getExternalAdHref={getExternalAdHref}
          onOpenAdTarget={handleOpenAdTarget}
          onTrackAdClick={(adId) => trackAdMetric(adId, 'clicksCount')}
          onSelectProductById={handleSelectProductById}
          onBrowseCategory={handleBrowseCategory}
        />
      )}

      {/* Sponsored Stores Showcase */}
      {!hasActiveFilters && activeStoreAds.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-2.5">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100">
                Espacios patrocinados
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tiendas y negocios promocionados directamente en Kora Mercado
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdModalOpen(true)}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Anunciar mi negocio
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeStoreAds.slice(0, 4).map((ad) => {
              const extHref = getExternalAdHref(ad);
              const cardBody = (
                <>
                  <img
                    src={safeUrl(ad.imageUrl)}
                    alt={ad.title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-xl object-cover shrink-0 bg-zinc-100 dark:bg-zinc-900"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      {ad.storeLogoUrl && (
                        <img
                          src={safeUrl(ad.storeLogoUrl)}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded-full object-cover"
                        />
                      )}
                      <span className="truncate">Patrocinado · {ad.storeName}</span>
                    </div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1">{ad.title}</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">{ad.subtitle}</p>
                  </div>
                  <span className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-semibold whitespace-nowrap shrink-0">
                    {ad.ctaLabel || 'Ver'}
                  </span>
                </>
              );

              if (extHref) {
                return (
                  <a
                    key={ad.id}
                    href={extHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackAdMetric(ad.id, 'clicksCount')}
                    className="p-4 rounded-2xl bg-white dark:bg-[#16181A] border border-amber-500/30 dark:border-amber-500/25 flex items-center gap-4 hover:border-amber-600 transition-colors"
                  >
                    {cardBody}
                  </a>
                );
              }

              return (
                <div
                  key={ad.id}
                  onClick={() => handleOpenAdTarget(ad)}
                  className="p-4 rounded-2xl bg-white dark:bg-[#16181A] border border-amber-500/30 dark:border-amber-500/25 flex items-center gap-4 cursor-pointer hover:border-amber-600 transition-colors"
                >
                  {cardBody}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Configurable Homepage Sections */}
      {!hasActiveFilters &&
        config.sectionsConfig
        .filter((s) => s.enabled)
        .map((section) => {
          if (section.id === 'featured' && featuredProducts.length > 0) {
            return (
              <section key={section.id} className="space-y-6">
                <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                    {section.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('Todas');
                      setActiveView('catalog');
                    }}
                    className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Ver todo el catálogo
                  </button>
                </div>
                <div
                  className={
                    wallLayout === 'feed'
                      ? 'max-w-2xl mx-auto flex flex-col gap-6'
                      : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
                  }
                >
                  {featuredProducts.map((p) => (
                    <ProductCard key={p.id} product={p} layout={wallLayout} />
                  ))}
                </div>
              </section>
            );
          }

          if (section.id === 'daily_deals' && dailyDeals.length > 0) {
            return (
              <section key={section.id} className="space-y-6">
                <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                    {section.title}
                  </h2>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Precios especiales por tiempo limitado
                  </span>
                </div>
                <div
                  className={
                    wallLayout === 'feed'
                      ? 'max-w-2xl mx-auto flex flex-col gap-6'
                      : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
                  }
                >
                  {dailyDeals.map((p) => (
                    <ProductCard key={p.id} product={p} layout={wallLayout} />
                  ))}
                </div>
              </section>
            );
          }

          if (section.id === 'videos' && videos.length > 0) {
            return (
              <section key={section.id} className="space-y-6">
                <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                    {section.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveView('videos')}
                    className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Abrir feed vertical
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {videos.slice(0, 3).map((v) => (
                    <div
                      key={v.id}
                      onClick={() => setActiveView('videos')}
                      className="relative aspect-[9/12] max-h-[380px] rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900 cursor-pointer group"
                    >
                      <img
                        src={safeUrl(v.posterUrl)}
                        alt={v.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center">
                        <Play className="w-4 h-4 fill-current" />
                      </div>
                      <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
                        <p className="text-sm font-semibold line-clamp-2">{v.title}</p>
                        <p className="text-xs text-zinc-300 line-clamp-1">{v.caption}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (section.id === 'new_arrivals' && newArrivals.length > 0) {
            return (
              <section key={section.id} className="space-y-6">
                <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                    {section.title}
                  </h2>
                </div>
                <div
                  className={
                    wallLayout === 'feed'
                      ? 'max-w-2xl mx-auto flex flex-col gap-6'
                      : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
                  }
                >
                  {newArrivals.map((p) => (
                    <ProductCard key={p.id} product={p} layout={wallLayout} />
                  ))}
                </div>
              </section>
            );
          }

          if (section.id === 'best_sellers' && bestSellers.length > 0) {
            return (
              <section key={section.id} className="space-y-6">
                <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                    {section.title}
                  </h2>
                </div>
                <div
                  className={
                    wallLayout === 'feed'
                      ? 'max-w-2xl mx-auto flex flex-col gap-6'
                      : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
                  }
                >
                  {bestSellers.map((p) => (
                    <ProductCard key={p.id} product={p} layout={wallLayout} />
                  ))}
                </div>
              </section>
            );
          }

          if (section.id === 'stores' && stores.length > 0) {
            return (
              <section key={section.id} className="space-y-6">
                <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                    {section.title}
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {stores.map((store) => (
                    <div
                      key={store.id}
                      onClick={() => {
                        setSelectedStoreId(store.id);
                        setActiveView('store');
                      }}
                      className="p-6 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-4 cursor-pointer hover:border-teal-700 dark:hover:border-teal-500 transition-colors"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                          <StoreIcon className="w-3.5 h-3.5" />
                          <span>Tienda verificada</span>
                          <span aria-hidden="true">·</span>
                          <span>SINPE Móvil activo</span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                          {store.name}
                        </h3>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                          {store.description}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap shrink-0">
                        Visitar tienda
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (section.id === 'categories' && categories.length > 0) {
            return (
              <section key={section.id} className="space-y-4">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  {section.title}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {categories.map(([cat, count]) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setActiveView('catalog');
                      }}
                      className="p-4 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-left hover:border-teal-700 dark:hover:border-teal-500 transition-colors cursor-pointer"
                    >
                      <p className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">{cat}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono-num">
                        {count} {count === 1 ? 'producto' : 'productos'}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            );
          }

          return null;
        })}
    </main>
  );
}
