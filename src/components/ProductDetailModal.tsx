import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, Check, ChevronLeft, ChevronRight, Heart, MapPin, MessageCircle, MessageSquare, Minus, Plus, Send, Share2, ShoppingBag, Star, Truck, X } from 'lucide-react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore, type ProductReview } from '../context/StoreContext';
import { buildWhatsAppUrl, formatDateCR, formatPrice, PRODUCT_CONDITION_LABELS, safeUrl } from '../utils/format';

export function ProductDetailModal() {
  const {
    selectedProduct,
    setSelectedProduct,
    products,
    stores,
    currency,
    config,
    wishlistIds,
    stockAlertProductIds,
    toggleWishlist,
    toggleStockAlert,
    addToCart,
    setCartOpen,
    setShareTarget,
    submitReview,
    user,
    setSelectedStoreId,
    setActiveView,
    openChatWithSeller,
    trackProductView,
  } = useStore();

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveImgIdx(0);
    setSelectedVariantIdx(0);
    setQty(1);
    setReviews([]);
    setChatDraft('');
    if (!selectedProduct) return;

    void trackProductView(selectedProduct.id);

    const unsub = onSnapshot(
      query(collection(db, 'products', selectedProduct.id, 'reviews')),
      (snap) => {
        setReviews(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductReview, 'id'>) })));
      },
      () => {
        // Starter fallback product may not exist in Firestore yet
      }
    );
    return () => unsub();
  }, [selectedProduct, trackProductView]);

  const related = useMemo(() => {
    if (!selectedProduct) return [];
    return products
      .filter((p) => p.id !== selectedProduct.id && (p.category === selectedProduct.category || p.storeId === selectedProduct.storeId))
      .slice(0, 3);
  }, [products, selectedProduct]);

  if (!selectedProduct) return null;

  const store = stores.find((s) => s.id === selectedProduct.storeId);
  const variants = selectedProduct.variants || [];
  const activeVariant = variants[selectedVariantIdx];
  const priceDelta = activeVariant?.priceDelta || 0;
  const hasSale = Boolean(selectedProduct.salePrice && selectedProduct.salePrice > 0 && selectedProduct.salePrice < selectedProduct.price);
  const basePrice = hasSale ? selectedProduct.salePrice! : selectedProduct.price;
  const finalPrice = Math.max(0, basePrice + priceDelta);
  const maxStock = activeVariant ? activeVariant.stock : selectedProduct.stock;
  const outOfStock = selectedProduct.stock <= 0 || maxStock <= 0;
  const isFav = wishlistIds.includes(selectedProduct.id);
  const hasAlert = stockAlertProductIds.includes(selectedProduct.id);
  const sellerWhatsApp = store?.whatsapp || store?.sinpePhone;
  const whatsappUrl = buildWhatsAppUrl(
    sellerWhatsApp,
    `Hola${store?.name ? ` ${store.name}` : ''}, me interesa este artículo: ${selectedProduct.name} (${formatPrice(finalPrice, currency, config.usdExchangeRate)})`
  );

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await submitReview(selectedProduct.id, reviewRating, reviewComment);
      setReviewComment('');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSendChatToSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatDraft.trim();
    if (!msg || sendingChat) return;
    setSendingChat(true);
    try {
      await openChatWithSeller(selectedProduct, msg);
      setChatDraft('');
    } finally {
      setSendingChat(false);
    }
  };

  const rawImages =
    selectedProduct.images && selectedProduct.images.length > 0
      ? selectedProduct.images
      : [(selectedProduct as any).image, (selectedProduct as any).imageUrl].filter(Boolean);
  const images = rawImages.length > 0 ? rawImages : [];
  const imagesCount = images.length;

  return (
    <div
      onClick={() => setSelectedProduct(null)}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden my-4 shadow-2xl"
      >
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 truncate">
            <span>{selectedProduct.category}</span>
            <span aria-hidden="true">/</span>
            <span>SKU: {selectedProduct.sku}</span>
            {store && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStoreId(store.id);
                    setSelectedProduct(null);
                    setActiveView('store');
                  }}
                  className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  {store.logoUrl ? (
                    <img
                      src={safeUrl(store.logoUrl)}
                      alt={store.name}
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  ) : null}
                  <span>{store.name}</span>
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            aria-label="Cerrar ficha de producto"
            onClick={() => setSelectedProduct(null)}
            className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Gallery & Video */}
          <div className="lg:col-span-6 space-y-4">
            <div
              onTouchStart={(e) => {
                touchStartXRef.current = e.targetTouches[0].clientX;
                touchStartYRef.current = e.targetTouches[0].clientY;
              }}
              onTouchEnd={(e) => {
                if (touchStartXRef.current === null || imagesCount <= 1) return;
                const dx = touchStartXRef.current - e.changedTouches[0].clientX;
                const dy = touchStartYRef.current !== null ? Math.abs(touchStartYRef.current - e.changedTouches[0].clientY) : 0;
                if (Math.abs(dx) > 28 && Math.abs(dx) > dy) {
                  setActiveImgIdx((prev) =>
                    dx > 0 ? (prev + 1) % imagesCount : (prev - 1 + imagesCount) % imagesCount
                  );
                }
                touchStartXRef.current = null;
                touchStartYRef.current = null;
              }}
              className="relative aspect-[4/3] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 select-none touch-pan-y"
            >
              <img
                src={safeUrl(images[activeImgIdx] || images[0])}
                alt={selectedProduct.name}
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {imagesCount > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    onClick={() => setActiveImgIdx((prev) => (prev - 1 + imagesCount) % imagesCount)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Siguiente foto"
                    onClick={() => setActiveImgIdx((prev) => (prev + 1) % imagesCount)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImgIdx(i)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                      i === activeImgIdx ? 'border-teal-700' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img src={safeUrl(img)} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {safeUrl(selectedProduct.videoUrl) && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Video de presentación</p>
                <video
                  src={safeUrl(selectedProduct.videoUrl)}
                  controls
                  playsInline
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 max-h-64 bg-black"
                />
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>{PRODUCT_CONDITION_LABELS[selectedProduct.condition || 'nuevo']}</span>
                <span aria-hidden="true">·</span>
                {selectedProduct.brand && <span>{selectedProduct.brand}</span>}
                {selectedProduct.brand && <span aria-hidden="true">·</span>}
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span className="tabular-nums">{selectedProduct.ratingAvg.toFixed(1)}</span>
                  <span className="text-zinc-400">({reviews.length || selectedProduct.ratingCount} reseñas)</span>
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-zinc-100 leading-tight">
                {selectedProduct.name}
              </h1>

              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {selectedProduct.shortDescription}
              </p>
            </div>

            <div className="flex items-baseline gap-3 font-price border-y border-zinc-200 dark:border-zinc-800 py-3">
              <span className="text-2xl font-semibold text-zinc-800 dark:text-zinc-100">
                {formatPrice(finalPrice, currency, config.usdExchangeRate)}
              </span>
              {hasSale && (
                <span className="text-sm text-zinc-400 dark:text-zinc-500 line-through">
                  {formatPrice(selectedProduct.price + priceDelta, currency, config.usdExchangeRate)}
                </span>
              )}
              <span className={`ml-auto text-xs font-medium ${outOfStock ? 'text-rose-600' : 'text-teal-700 dark:text-teal-400'}`}>
                {outOfStock ? 'Agotado' : `${maxStock} unidades disponibles`}
              </span>
            </div>

            {/* Variants */}
            {variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Selecciona una opción</p>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v, idx) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => {
                        setSelectedVariantIdx(idx);
                        setQty(1);
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selectedVariantIdx === idx
                          ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {v.label} ({v.stock})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Buy CTAs */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-900">
                <button
                  type="button"
                  aria-label="Disminuir cantidad"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-10 h-11 flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-mono-num font-semibold">{qty}</span>
                <button
                  type="button"
                  aria-label="Aumentar cantidad"
                  onClick={() => setQty((q) => Math.min(Math.max(1, maxStock), q + 1))}
                  className="w-10 h-11 flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(selectedProduct, qty, activeVariant?.label || '', priceDelta)}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Agregar al carrito</span>
              </button>

              <button
                type="button"
                disabled={outOfStock}
                onClick={async () => {
                  await addToCart(selectedProduct, qty, activeVariant?.label || '', priceDelta);
                  setSelectedProduct(null);
                  setCartOpen(true);
                }}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center px-4 py-3 min-h-[44px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Comprar ahora
              </button>
            </div>

            {/* In-app Chat with Seller */}
            <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200/80 dark:border-teal-900/60 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-teal-900 dark:text-teal-200 inline-flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  Enviar mensaje por el chat al vendedor
                </span>
                <button
                  type="button"
                  disabled={sendingChat}
                  onClick={() => void openChatWithSeller(selectedProduct)}
                  className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer shrink-0"
                >
                  Abrir chat
                </button>
              </div>
              <form onSubmit={handleSendChatToSeller} className="flex gap-2">
                <input
                  type="text"
                  maxLength={1000}
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder={`Pregunta a ${store?.name || 'la tienda'} sobre este artículo...`}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  disabled={sendingChat || !chatDraft.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingChat ? 'Enviando...' : 'Enviar'}</span>
                </button>
              </form>
            </div>

            {/* Direct WhatsApp redirect to Seller */}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-xs"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Contactar al vendedor por WhatsApp</span>
              </a>
            )}

            {/* Secondary Actions: Wishlist, Restock Alert, Share */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWishlist(selectedProduct.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-600 text-rose-600' : ''}`} />
                <span>{isFav ? 'En favoritos' : 'Guardar favorito'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShareTarget({ type: 'product', product: selectedProduct })}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Compartir y QR</span>
              </button>

              {outOfStock && (
                <button
                  type="button"
                  onClick={() => toggleStockAlert(selectedProduct.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-teal-300 dark:border-teal-800 text-xs font-medium text-teal-700 dark:text-teal-400 cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{hasAlert ? 'Aviso activo' : 'Avisar reposición'}</span>
                </button>
              )}
            </div>

            {/* Description & Shipping */}
            <div className="space-y-3 pt-2 text-sm text-zinc-600 dark:text-zinc-400">
              <p className="leading-relaxed">{selectedProduct.description}</p>
              <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-start gap-3">
                <Truck className="w-4 h-4 text-teal-700 dark:text-teal-400 mt-0.5 shrink-0" />
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">Envío y datos del vendedor</p>
                  <p>
                    {store
                      ? store.deliveryEnabled
                        ? 'Ofrece envíos a domicilio.'
                        : 'Entrega personal o retiro coordinado con el vendedor.'
                      : selectedProduct.shippingInfo || 'Envíos coordinados con el vendedor.'}
                  </p>
                  {store?.physicalAddress && (
                    <p className="inline-flex items-center gap-1 text-zinc-700 dark:text-zinc-300 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span>Ubicación: {store.physicalAddress}</span>
                    </p>
                  )}
                  {(selectedProduct.dimensions || selectedProduct.weightKg) && (
                    <p className="text-zinc-500">
                      {selectedProduct.dimensions ? `Medidas: ${selectedProduct.dimensions}` : ''}{' '}
                      {selectedProduct.weightKg ? `· Peso: ${selectedProduct.weightKg} kg` : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews & Related Products */}
        <div className="px-6 sm:px-8 pb-8 pt-4 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Opiniones de clientes ({reviews.length})
            </h3>
            {reviews.length === 0 ? (
              <p className="text-xs text-zinc-500">Aún no hay reseñas publicadas para este artículo.</p>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{rev.authorName}</span>
                      <span className="text-zinc-400">{formatDateCR(rev.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                      <span>{'★'.repeat(rev.rating)}</span>
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium">
                          <Check className="w-3 h-3" /> Compra verificada
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {user && (
              <form onSubmit={handleReviewSubmit} className="space-y-2.5 pt-2">
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Calificar este producto (compras verificadas reciben ₡300 en créditos)
                </p>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                        reviewRating >= n ? 'bg-amber-500 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {n} ★
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Comparte tu experiencia real con el producto..."
                    className="flex-1 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview || !reviewComment.trim()}
                    className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-40 cursor-pointer"
                  >
                    Publicar
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Productos complementarios
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {related.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => setSelectedProduct(rel)}
                  className="text-left p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-teal-700 transition-colors cursor-pointer"
                >
                  <img
                    src={safeUrl(rel.images[0])}
                    alt={rel.name}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover rounded-lg mb-2"
                  />
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-1">{rel.name}</p>
                  <p className="text-xs font-price font-medium text-zinc-700 dark:text-zinc-300 mt-0.5">
                    {formatPrice(rel.salePrice && rel.salePrice > 0 ? rel.salePrice : rel.price, currency, config.usdExchangeRate)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
