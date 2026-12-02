import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Package,
  Phone,
  Send,
  Share2,
  ShoppingBag,
} from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import type { Product, SocialComment } from '../types';
import { buildWhatsAppUrl, formatPrice, PRODUCT_CONDITION_LABELS, safeUrl } from '../utils/format';

interface ProductCardProps {
  product: Product;
  layout?: 'grid' | 'feed';
  sponsoredLabel?: string;
  onSponsoredClick?: () => void;
}

function getTimeMs(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export const ProductCard = React.memo(function ProductCard({
  product,
  layout = 'grid',
  sponsoredLabel,
  onSponsoredClick,
}: ProductCardProps) {
  const {
    stores,
    currency,
    config,
    wishlistIds,
    toggleWishlist,
    likedProductIds,
    toggleProductLike,
    fallbackCommentsByTarget,
    addProductComment,
    openChatWithSeller,
    addToCart,
    setSelectedProduct,
    setCartOpen,
    setShareTarget,
    setSelectedStoreId,
    setActiveView,
    boostedStorePriority,
  } = useStore();

  const [imgIdx, setImgIdx] = useState(0);
  const [heartBurst, setHeartBurst] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [liveComments, setLiveComments] = useState<SocialComment[]>([]);

  useRegisterBackHandler(commentsOpen, () => setCommentsOpen(false), 'modal');

  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);
  const lastTapRef = useRef<number>(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setImgIdx((prev) => (prev === 0 ? prev : 0));
    setCommentsOpen(false);
    setCommentText('');
  }, [product.id]);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    };
  }, []);

  // Live comments subscription for this publication
  useEffect(() => {
    if (!product.id) return;
    const unsub = onSnapshot(
      collection(db, 'products', product.id, 'comments'),
      (snap) => {
        const items: SocialComment[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SocialComment, 'id'>),
        }));
        items.sort((a, b) => getTimeMs(a.createdAt) - getTimeMs(b.createdAt));
        setLiveComments(items);
      },
      () => {
        setLiveComments([]);
      }
    );
    return unsub;
  }, [product.id]);

  const comments = useMemo(() => {
    const localFallback = fallbackCommentsByTarget[`product:${product.id}`] || [];
    if (liveComments.length === 0) return localFallback;
    if (localFallback.length === 0) return liveComments;
    const seen = new Set(liveComments.map((c) => c.id));
    return [...liveComments, ...localFallback.filter((c) => !seen.has(c.id))];
  }, [liveComments, fallbackCommentsByTarget, product.id]);

  const store = stores.find((s) => s.id === product.storeId);
  const whatsappUrl = buildWhatsAppUrl(
    store?.whatsapp || store?.sinpePhone,
    `Hola, vi tu publicación "${product.name}" en Kora Mercado y me interesa.`
  );
  const isSaved = wishlistIds.includes(product.id);
  const isLiked = likedProductIds.includes(product.id);
  const likesCount = Math.max(0, Math.round(Number(product.likesCount || 0)));
  const hasSale = Boolean(product.salePrice && product.salePrice > 0 && product.salePrice < product.price);
  const activePrice = hasSale ? product.salePrice! : product.price;
  const discountPct = hasSale
    ? Math.round(((product.price - product.salePrice!) / product.price) * 100)
    : 0;
  const outOfStock = product.stock <= 0;
  const isSponsored = Boolean(sponsoredLabel) || (boostedStorePriority.get(product.storeId) || 0) > 0;

  const rawImages =
    product.images && product.images.length > 0
      ? product.images
      : [(product as any).image, (product as any).imageUrl].filter(Boolean);
  const images = rawImages.length > 0 ? rawImages : [];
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
    setImgIdx((prev) => (prev + 1) % images.length);
  };

  const prevImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (images.length <= 1) return;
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

  const triggerHeartBurst = () => {
    setHeartBurst(true);
    if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    heartTimerRef.current = setTimeout(() => setHeartBurst(false), 750);
  };

  const handleImageAreaClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }

    if (layout !== 'feed') {
      onSponsoredClick?.();
      setSelectedProduct(product);
      return;
    }

    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      triggerHeartBurst();
      if (!isLiked) {
        void toggleProductLike(product.id);
      }
    } else {
      lastTapRef.current = now;
      singleTapTimerRef.current = setTimeout(() => {
        onSponsoredClick?.();
        setSelectedProduct(product);
        singleTapTimerRef.current = null;
      }, 260);
    }
  };

  const handleToggleComments = () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next) {
      setTimeout(() => {
        commentInputRef.current?.focus();
      }, 60);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    const ok = await addProductComment(product.id, commentText);
    if (ok) {
      setCommentText('');
      setCommentsOpen(true);
    }
    setSubmittingComment(false);
  };

  const visitStore = () => {
    if (store) {
      setSelectedStoreId(store.id);
      setActiveView('store');
    }
  };

  const isFeed = layout === 'feed';

  return (
    <article className="group flex flex-col bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-2xl overflow-hidden transition-colors duration-150">
      {/* Instagram-style publication header */}
      {isFeed && (
        <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={visitStore}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            {store?.logoUrl ? (
              <img
                src={safeUrl(store.logoUrl)}
                alt={store.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-teal-700/10 dark:bg-teal-500/15 flex items-center justify-center text-xs font-bold text-teal-700 dark:text-teal-300 shrink-0">
                {(store?.name || product.category || 'T').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate hover:text-teal-700 dark:hover:text-teal-400 transition-colors">
                {store?.name || product.category}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {isSponsored ? (
                  <span className="text-amber-700 dark:text-amber-400 font-semibold">
                    {sponsoredLabel || 'Patrocinado'} ·{' '}
                  </span>
                ) : null}
                {store?.physicalAddress ? store.physicalAddress.split(',')[0].trim() : product.category}
                {' · '}
                {PRODUCT_CONDITION_LABELS[product.condition || 'nuevo']}
                {' · '}
                <span className={outOfStock ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}>
                  {outOfStock ? 'Agotado' : `${product.stock} disp.`}
                </span>
              </p>
            </div>
          </button>

          {store && (
            <button
              type="button"
              onClick={visitStore}
              className="px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Visitar tienda
            </button>
          )}
        </div>
      )}

      {/* Image area with touch swipe, photo carousel & double-tap heart in feed mode */}
      <div
        onClick={handleImageAreaClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`relative ${isFeed ? 'aspect-[4/5] sm:aspect-[4/3]' : 'aspect-[4/3]'} bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer select-none touch-pan-y`}
      >
        {currentImage ? (
          <img
            src={currentImage}
            alt={product.name}
            draggable={false}
            decoding="async"
            referrerPolicy="no-referrer"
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

        {/* Double-tap heart burst feedback */}
        {heartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div className="w-20 h-20 rounded-full bg-black/40 backdrop-blur-xs flex items-center justify-center scale-110 transition-transform duration-150 shadow-xl">
              <Heart className="w-11 h-11 text-rose-500 fill-rose-500 drop-shadow-lg" />
            </div>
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

        {/* Top-right compact quick actions in Grid mode only (Feed mode uses the social bar below image) */}
        {!isFeed && (
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 gap-1 sm:gap-1.5 flex items-center z-10">
            <button
              type="button"
              aria-label="Compartir producto"
              onClick={(e) => {
                e.stopPropagation();
                setShareTarget({ type: 'product', product });
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-white/90 dark:bg-zinc-900/90 text-zinc-700 dark:text-zinc-200 flex items-center justify-center hover:bg-white dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              aria-label={isLiked ? 'Quitar Me gusta' : 'Dar Me gusta'}
              onClick={(e) => {
                e.stopPropagation();
                void toggleProductLike(product.id);
              }}
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-white/90 dark:bg-zinc-900/90 flex items-center justify-center hover:bg-white dark:hover:bg-zinc-800 transition-colors cursor-pointer ${
                isLiked ? 'text-rose-600' : 'text-zinc-700 dark:text-zinc-200'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          </div>
        )}

        {/* Single clean offer or availability text label */}
        {(hasSale || outOfStock) && (
          <div className={`absolute ${isFeed ? 'bottom-3 left-3 px-2.5 py-1 text-[11px]' : 'bottom-2 left-2 sm:bottom-3 sm:left-3 px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px]'} rounded-md bg-zinc-900/85 text-white font-medium tracking-wide z-10`}>
            {outOfStock ? 'Agotado' : `Oferta -${discountPct}%`}
          </div>
        )}
      </div>

      {/* Swipeable thumbnail strip when multiple photos exist */}
      {images.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`flex items-center ${isFeed ? 'gap-1.5 px-4 pt-2.5' : 'gap-1 sm:gap-1.5 px-2 sm:px-3 pt-2 sm:pt-2.5'} overflow-x-auto touch-auto`}
        >
          {images.map((img, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Miniatura ${i + 1} de ${product.name}`}
              onClick={() => {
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

      {/* Instagram-style Social Action Bar in Feed mode */}
      {isFeed && (
        <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => void toggleProductLike(product.id)}
              aria-label={isLiked ? 'Quitar Me gusta' : 'Me gusta'}
              className={`inline-flex items-center gap-1.5 px-2 py-1.5 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isLiked
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
              <span className="font-mono-num tabular-nums">{likesCount}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleComments}
              aria-label="Ver o escribir comentarios"
              className={`inline-flex items-center gap-1.5 px-2 py-1.5 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                commentsOpen
                  ? 'text-teal-700 dark:text-teal-400 bg-teal-50/70 dark:bg-teal-950/30'
                  : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              <span className="font-mono-num tabular-nums">{comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => void openChatWithSeller(product)}
              aria-label="Enviar mensaje al vendedor"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-lg text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Mensaje</span>
            </button>

            <button
              type="button"
              onClick={() => setShareTarget({ type: 'product', product })}
              aria-label="Compartir publicación"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp del vendedor"
                title="Consultar por WhatsApp"
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
              >
                <Phone className="w-4 h-4" />
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={() => void toggleWishlist(product.id)}
            aria-label={isSaved ? 'Quitar de guardados' : 'Guardar publicación'}
            className={`inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isSaved
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>
      )}

      {/* Content */}
      <div className={`${isFeed ? 'px-4 pb-4 pt-1.5 gap-3' : 'p-2.5 sm:p-4 gap-2 sm:gap-3'} flex-1 flex flex-col justify-between`}>
        <div className="space-y-1.5">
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

          {isFeed ? (
            <div className="space-y-1">
              <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                <button
                  type="button"
                  onClick={visitStore}
                  className="font-semibold text-zinc-900 dark:text-white mr-1.5 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                >
                  {store?.name || product.category}
                </button>
                <span
                  onClick={() => setSelectedProduct(product)}
                  className="font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer hover:text-teal-700 dark:hover:text-teal-400"
                >
                  {product.name}
                </span>
              </p>
              {product.shortDescription && (
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                  {product.shortDescription}
                </p>
              )}
            </div>
          ) : (
            <h3
              onClick={() => setSelectedProduct(product)}
              className="text-xs sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-2 cursor-pointer hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
            >
              {product.name}
            </h3>
          )}
        </div>

        <div className={`${isFeed ? 'space-y-3 pt-0.5' : 'space-y-2 sm:space-y-3 pt-0.5 sm:pt-1'}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-price">
              <span className={`${isFeed ? 'text-lg' : 'text-sm sm:text-base'} font-semibold text-zinc-900 dark:text-zinc-100`}>
                {formatPrice(activePrice, currency, config.usdExchangeRate)}
              </span>
              {hasSale && (
                <span className="text-[11px] sm:text-xs text-zinc-400 dark:text-zinc-500 line-through">
                  {formatPrice(product.price, currency, config.usdExchangeRate)}
                </span>
              )}
            </div>
            {!isFeed && (
              <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
                <span>{likesCount} ♥</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void openChatWithSeller(product);
                  }}
                  title="Enviar mensaje al vendedor"
                  className="p-1 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className={`grid grid-cols-2 ${isFeed ? 'gap-2.5' : 'gap-1.5 sm:gap-2'}`}>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(product, 1, product.variants?.[0]?.label || '')}
              className={`inline-flex items-center justify-center ${
                isFeed
                  ? 'gap-1.5 px-3 py-2.5 min-h-[44px] text-xs'
                  : 'gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 sm:py-2 min-h-[36px] sm:min-h-[40px] text-[11px] sm:text-xs'
              } rounded-xl border border-zinc-200 dark:border-zinc-700 font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer`}
            >
              <ShoppingBag className={isFeed ? 'w-4 h-4 shrink-0' : 'w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0'} />
              <span>Agregar</span>
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={handleBuyNow}
              className={`inline-flex items-center justify-center ${
                isFeed
                  ? 'px-3 py-2.5 min-h-[44px] text-xs'
                  : 'px-1.5 sm:px-3 py-1.5 sm:py-2 min-h-[36px] sm:min-h-[40px] text-[11px] sm:text-xs'
              } rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer`}
            >
              {outOfStock ? 'Agotado' : 'Comprar'}
            </button>
          </div>

          {/* Inline comments preview & expandable comment thread in Feed mode */}
          {isFeed && (
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              {comments.length > 0 && !commentsOpen && (
                <div className="space-y-1">
                  {comments.length > 2 && (
                    <button
                      type="button"
                      onClick={handleToggleComments}
                      className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      Ver los {comments.length} comentarios
                    </button>
                  )}
                  {comments.slice(-2).map((c) => (
                    <p key={c.id} className="text-xs text-zinc-700 dark:text-zinc-300 leading-snug">
                      <span className="font-semibold text-zinc-900 dark:text-white mr-1.5">{c.authorName}</span>
                      <span>{c.text}</span>
                    </p>
                  ))}
                </div>
              )}

              {commentsOpen && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Comentarios ({comments.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setCommentsOpen(false)}
                      className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                    >
                      Ocultar
                    </button>
                  </div>

                  {comments.length === 0 ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Sé la primera persona en comentar esta publicación.
                    </p>
                  ) : (
                    <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                      {comments.map((c) => (
                        <div key={c.id} className="flex items-start gap-2 text-xs">
                          {c.authorPhoto ? (
                            <img
                              src={safeUrl(c.authorPhoto)}
                              alt={c.authorName}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-zinc-700 dark:text-zinc-300 shrink-0 mt-0.5">
                              {(c.authorName || 'C').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 bg-zinc-50 dark:bg-zinc-900/70 rounded-xl px-2.5 py-1.5">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100 mr-1.5">
                              {c.authorName}
                            </span>
                            <span className="text-zinc-700 dark:text-zinc-300 break-words">{c.text}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleSubmitComment} className="flex items-center gap-2 pt-1">
                    <input
                      ref={commentInputRef}
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      maxLength={600}
                      placeholder="Escribe un comentario..."
                      className="flex-1 min-w-0 px-3 py-2 min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
                    />
                    <button
                      type="submit"
                      disabled={!commentText.trim() || submittingComment}
                      className="px-3.5 py-2 min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Publicar
                    </button>
                  </form>
                </div>
              )}

              {!commentsOpen && (
                <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={600}
                    placeholder="Agrega un comentario..."
                    className="flex-1 min-w-0 px-3 py-1.5 min-h-[36px] rounded-lg bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-700"
                  />
                  {commentText.trim() && (
                    <button
                      type="submit"
                      disabled={submittingComment}
                      className="px-3 py-1.5 min-h-[36px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Enviar
                    </button>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
