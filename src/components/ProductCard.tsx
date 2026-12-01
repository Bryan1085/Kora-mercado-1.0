import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, MessageCircle, Package, Share2, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { buildWhatsAppUrl, formatPrice, PRODUCT_CONDITION_LABELS, safeUrl } from '../utils/format';

interface ProductCardProps {
  product: Product;
  layout?: 'grid' | 'feed';
}

export const ProductCard = React.memo(function ProductCard({ product, layout = 'grid' }: ProductCardProps) {
  const {
    stores,
    currency,
    config,
    wishlistIds,
    toggleWishlist,
    addToCart,
    setSelectedProduct,
    setCartOpen,
    setShareTarget,
    setSelectedStoreId,
    setActiveView,
    boostedStorePriority,
  } = useStore();

  const [imgIdx, setImgIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    setImgIdx((prev) => (prev === 0 ? prev : 0));
    setImgError((prev) => (prev ? false : prev));
  }, [product.id]);

  const store = stores.find((s) => s.id === product.storeId);
  const whatsappUrl = buildWhatsAppUrl(
    store?.whatsapp || store?.sinpePhone,
    `Hola, me interesa el artículo: ${product.name}`
  );
  const isFavorite = wishlistIds.includes(product.id);
  const hasSale = Boolean(product.salePrice && product.salePrice > 0 && product.salePrice < product.price);
  const activePrice = hasSale ? product.salePrice! : product.price;
  const discountPct = hasSale
    ? Math.round(((product.price - product.salePrice!) / product.price) * 100)
    : 0;
  const outOfStock = product.stock <= 0;
  const isSponsored = (boostedStorePriority.get(product.storeId) || 0) > 0;

  const images = product.images && product.images.length > 0 ? product.images : [];
  const safeImgIdx = images.length > 0 ? imgIdx % images.length : 0;
  const currentImage = safeUrl(images[safeImgIdx] || images[0]);

  const handleBuyNow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    await addToCart(product, 1, product.variants?.[0]?.label || '');
    setCartOpen(true);
  };

  const nextImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (images.length <= 1) return;
    setImgError(false);
    setImgIdx((prev) => (prev + 1) % images.length);
  };

  const prevImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (images.length <= 1) return;
    setImgError(false);
    setImgIdx((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    didSwipeRef.current = false;
    touchStartXRef.current = e.targetTouches[0].clientX;
    touchStartYRef.current = e.targetTouches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null || images.length <= 1) return;
    const dx = Math.abs(e.targetTouches[0].clientX - touchStartXRef.current);
    const dy = Math.abs(e.targetTouches[0].clientY - touchStartYRef.current);
    if (dx > 12 && dx > dy) {
      didSwipeRef.current = true;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || images.length <= 1) {
      touchStartXRef.current = null;
      touchStartYRef.current = null;
      return;
    }
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const diffX = touchStartXRef.current - touchEndX;
    const diffY = touchStartYRef.current !== null ? Math.abs(touchStartYRef.current - touchEndY) : 0;

    if (Math.abs(diffX) > 28 && Math.abs(diffX) > diffY) {
      didSwipeRef.current = true;
      if (diffX > 0) {
        nextImage();
      } else {
        prevImage();
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    didSwipeRef.current = false;
    pointerStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || pointerStartXRef.current === null || images.length <= 1) {
      pointerStartXRef.current = null;
      return;
    }
    const diffX = pointerStartXRef.current - e.clientX;
    if (Math.abs(diffX) > 35) {
      didSwipeRef.current = true;
      if (diffX > 0) {
        nextImage();
      } else {
        prevImage();
      }
    }
    pointerStartXRef.current = null;
  };

  const handleImageAreaClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    setSelectedProduct(product);
  };

  const isFeed = layout === 'feed';

  return (
    <article className="group flex flex-col bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-xl overflow-hidden transition-colors duration-150">
      {/* Social feed header shown at top in publication-by-publication view */}
      {isFeed && (
        <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => {
              if (store) {
                setSelectedStoreId(store.id);
                setActiveView('store');
              }
            }}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            {store?.logoUrl ? (
              <img
                src={safeUrl(store.logoUrl)}
                alt={store.name}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-xs font-semibold text-zinc-600 dark:text-zinc-300 shrink-0">
                {(store?.name || product.category || 'T').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {store?.name || product.category}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {isSponsored ? 'Patrocinado · ' : ''}
                {product.category} · {PRODUCT_CONDITION_LABELS[product.condition || 'nuevo']}
              </p>
            </div>
          </button>
          <span className={`text-xs font-medium shrink-0 ${outOfStock ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
            {outOfStock ? 'Agotado' : `${product.stock} disp.`}
          </span>
        </div>
      )}

      {/* Image area with touch swipe & photo carousel */}
      <div
        onClick={handleImageAreaClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`relative ${isFeed ? 'aspect-[4/3] sm:aspect-[16/10]' : 'aspect-[4/3]'} bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer select-none touch-pan-y`}
      >
        {currentImage && !imgError ? (
          <img
            src={currentImage}
            alt={product.name}
            draggable={false}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-900">
            <Package className="w-8 h-8 text-zinc-400 mb-2" />
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 line-clamp-2">
              {product.name}
            </span>
          </div>
        )}

        {/* Carousel arrows, counter, and indicator dots if multiple images */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Foto anterior"
              onClick={prevImage}
              className={`absolute ${isFeed ? 'left-2.5 w-8 h-8' : 'left-1.5 sm:left-2.5 w-7 h-7 sm:w-8 sm:h-8'} top-1/2 -translate-y-1/2 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 transition-opacity cursor-pointer shadow-md z-10`}
            >
              <ChevronLeft className={isFeed ? 'w-4 h-4' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} />
            </button>
            <button
              type="button"
              aria-label="Siguiente foto"
              onClick={nextImage}
              className={`absolute ${isFeed ? 'right-2.5 w-8 h-8' : 'right-1.5 sm:right-2.5 w-7 h-7 sm:w-8 sm:h-8'} top-1/2 -translate-y-1/2 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 transition-opacity cursor-pointer shadow-md z-10`}
            >
              <ChevronRight className={isFeed ? 'w-4 h-4' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} />
            </button>
            <div className={`absolute ${isFeed ? 'top-3 left-3 px-2 text-[11px]' : 'top-2 left-2 sm:top-3 sm:left-3 px-1.5 sm:px-2 text-[10px] sm:text-[11px]'} py-0.5 rounded-md bg-black/60 text-white font-mono-num tabular-nums z-10`}>
              {safeImgIdx + 1}/{images.length}
            </div>
            <div className={`absolute ${isFeed ? 'bottom-3 gap-1.5 px-2.5 py-1' : 'bottom-2 sm:bottom-3 gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1'} left-1/2 -translate-x-1/2 flex items-center rounded-full bg-black/55 z-10`}>
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Ver foto ${i + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgError(false);
                    setImgIdx(i);
                  }}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === safeImgIdx ? 'w-3.5 sm:w-4 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}

        {/* Top actions */}
        <div className={`absolute ${isFeed ? 'top-3 right-3 gap-1.5' : 'top-2 right-2 sm:top-3 sm:right-3 gap-1 sm:gap-1.5'} flex items-center z-10`}>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Contactar por WhatsApp"
              title="Contactar por WhatsApp"
              onClick={(e) => e.stopPropagation()}
              className={`${isFeed ? 'w-9 h-9' : 'w-7 h-7 sm:w-9 sm:h-9'} rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors shadow-xs`}
            >
              <MessageCircle className={isFeed ? 'w-4 h-4' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} />
            </a>
          )}
          <button
            type="button"
            aria-label="Compartir producto"
            onClick={(e) => {
              e.stopPropagation();
              setShareTarget({ type: 'product', product });
            }}
            className={`${isFeed ? 'w-9 h-9' : 'w-7 h-7 sm:w-9 sm:h-9'} rounded-lg bg-white/90 dark:bg-zinc-900/90 text-zinc-700 dark:text-zinc-200 flex items-center justify-center hover:bg-white dark:hover:bg-zinc-800 transition-colors cursor-pointer`}
          >
            <Share2 className={isFeed ? 'w-4 h-4' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} />
          </button>
          <button
            type="button"
            aria-label="Guardar en favoritos"
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            className={`${isFeed ? 'w-9 h-9' : 'w-7 h-7 sm:w-9 sm:h-9'} rounded-lg bg-white/90 dark:bg-zinc-900/90 flex items-center justify-center hover:bg-white dark:hover:bg-zinc-800 transition-colors cursor-pointer ${
              isFavorite ? 'text-rose-600' : 'text-zinc-700 dark:text-zinc-200'
            }`}
          >
            <Heart className={`${isFeed ? 'w-4 h-4' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Single clean offer or availability text label */}
        {(hasSale || outOfStock) && (
          <div className={`absolute ${isFeed ? 'bottom-3 left-3 px-2.5 py-1 text-[11px]' : 'bottom-2 left-2 sm:bottom-3 sm:left-3 px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px]'} rounded-md bg-zinc-900/85 text-white font-medium tracking-wide z-10`}>
            {outOfStock ? 'Agotado' : `Oferta -${discountPct}%`}
          </div>
        )}
      </div>

      {/* Swipeable thumbnail strip ("miniaturas") inside the publication when multiple photos exist */}
      {images.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`flex items-center ${isFeed ? 'gap-1.5 px-3 pt-2.5' : 'gap-1 sm:gap-1.5 px-2 sm:px-3 pt-2 sm:pt-2.5'} overflow-x-auto touch-auto`}
        >
          {images.map((img, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Miniatura ${i + 1} de ${product.name}`}
              onClick={() => {
                setImgError(false);
                setImgIdx(i);
              }}
              className={`${isFeed ? 'w-11 h-11 rounded-lg' : 'w-8 h-8 sm:w-11 sm:h-11 rounded-md sm:rounded-lg'} overflow-hidden border-2 shrink-0 transition-opacity cursor-pointer ${
                i === safeImgIdx
                  ? 'border-teal-700 dark:border-teal-400 opacity-100'
                  : 'border-transparent opacity-65 hover:opacity-95'
              }`}
            >
              <img
                src={safeUrl(img)}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div className={`${isFeed ? 'p-4 gap-3' : 'p-2.5 sm:p-4 gap-2 sm:gap-3'} flex-1 flex flex-col justify-between`}>
        <div className="space-y-1">
          {/* Unboxed metadata with typographic separator (shown in grid; feed shows store in top header) */}
          {!isFeed && (
            <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 min-w-0">
              {store?.logoUrl ? (
                <img
                  src={safeUrl(store.logoUrl)}
                  alt={store.name}
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                />
              ) : null}
              <span className="truncate">{store?.name || product.category}</span>
              {isSponsored && (
                <>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="text-amber-700 dark:text-amber-400 font-medium shrink-0">Patrocinado</span>
                </>
              )}
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline shrink-0">{PRODUCT_CONDITION_LABELS[product.condition || 'nuevo']}</span>
              <span aria-hidden="true" className="shrink-0">·</span>
              <span className={`shrink-0 ${outOfStock ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}`}>
                {outOfStock ? 'Sin stock' : `${product.stock} disp.`}
              </span>
            </div>
          )}

          <h3
            onClick={() => setSelectedProduct(product)}
            className={`${isFeed ? 'text-lg' : 'text-xs sm:text-base'} font-semibold text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-2 cursor-pointer hover:text-teal-700 dark:hover:text-teal-400 transition-colors`}
          >
            {product.name}
          </h3>

          {isFeed && product.shortDescription && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
              {product.shortDescription}
            </p>
          )}
        </div>

        <div className={`${isFeed ? 'space-y-3 pt-1' : 'space-y-2 sm:space-y-3 pt-0.5 sm:pt-1'}`}>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-price">
            <span className={`${isFeed ? 'text-lg' : 'text-sm sm:text-base'} font-semibold text-zinc-800 dark:text-zinc-100`}>
              {formatPrice(activePrice, currency, config.usdExchangeRate)}
            </span>
            {hasSale && (
              <span className="text-[11px] sm:text-xs text-zinc-400 dark:text-zinc-500 line-through">
                {formatPrice(product.price, currency, config.usdExchangeRate)}
              </span>
            )}
          </div>

          <div className={`grid grid-cols-2 ${isFeed ? 'gap-2' : 'gap-1.5 sm:gap-2'}`}>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(product, 1, product.variants?.[0]?.label || '')}
              className={`inline-flex items-center justify-center ${
                isFeed
                  ? 'gap-1.5 px-3 py-2 min-h-[40px] text-xs'
                  : 'gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 sm:py-2 min-h-[36px] sm:min-h-[40px] text-[11px] sm:text-xs'
              } rounded-lg border border-zinc-200 dark:border-zinc-700 font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer`}
            >
              <ShoppingBag className={isFeed ? 'w-3.5 h-3.5 shrink-0' : 'w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0'} />
              <span>Agregar</span>
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={handleBuyNow}
              className={`inline-flex items-center justify-center ${
                isFeed
                  ? 'px-3 py-2 min-h-[40px] text-xs'
                  : 'px-1.5 sm:px-3 py-1.5 sm:py-2 min-h-[36px] sm:min-h-[40px] text-[11px] sm:text-xs'
              } rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer`}
            >
              {outOfStock ? 'Agotado' : 'Comprar'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
});
