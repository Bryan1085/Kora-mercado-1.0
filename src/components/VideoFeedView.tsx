import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  Pause,
  Play,
  Plus,
  Share2,
  ShoppingBag,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice, safeUrl } from '../utils/format';

export function VideoFeedView() {
  const {
    videos,
    products,
    currency,
    config,
    user,
    myStore,
    isAdmin,
    addToCart,
    setCartOpen,
    setSelectedProduct,
    setShareTarget,
    interactVideo,
    saveVideo,
    pushToast,
  } = useStore();

  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [newProductId, setNewProductId] = useState(products[0]?.id || '');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newPosterUrl, setNewPosterUrl] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const currentVideo = videos[activeIdx % Math.max(1, videos.length)];
  const mainProduct = currentVideo ? products.find((p) => p.id === currentVideo.productId) : undefined;
  const relatedProds = currentVideo?.relatedProductIds
    ? products.filter((p) => currentVideo.relatedProductIds?.includes(p.id))
    : [];

  useEffect(() => {
    setPaused(false);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
    if (currentVideo) {
      interactVideo(currentVideo.id, 'viewsCount');
    }
  }, [activeIdx]);

  const togglePlay = () => {
    if (!videoRef.current) {
      setPaused((p) => !p);
      return;
    }
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      setPaused(false);
    } else {
      videoRef.current.pause();
      setPaused(true);
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const res = await fetch('/api/uploads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            base64Data: String(reader.result),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error subiendo video.');
        setNewVideoUrl(data.url);
        pushToast('success', 'Video cargado correctamente desde tu dispositivo.');
        setUploadingFile(false);
      };
      reader.readAsDataURL(file);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo subir el video.');
      setUploadingFile(false);
    }
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const linked = products.find((p) => p.id === newProductId) || products[0];
    if (!linked || !newTitle.trim() || !newVideoUrl.trim()) {
      pushToast('error', 'Completa el título, el video y el producto asociado.');
      return;
    }
    await saveVideo({
      storeId: myStore?.id || linked.storeId,
      sellerId: user!.uid,
      productId: linked.id,
      relatedProductIds: products.filter((p) => p.id !== linked.id).slice(0, 2).map((p) => p.id),
      title: newTitle.trim(),
      caption: newCaption.trim(),
      videoUrl: newVideoUrl.trim(),
      posterUrl: newPosterUrl.trim() || linked.images[0],
      active: true,
    });
    setUploadOpen(false);
    setNewTitle('');
    setNewCaption('');
    setNewVideoUrl('');
    setActiveIdx(videos.length);
  };

  if (!currentVideo) return null;

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            Videos comerciales
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Explora productos en formato vertical y agrégalos al carrito sin salir del reproductor.
          </p>
        </div>

        {(myStore || isAdmin) && (
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Subir video de producto</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Vertical Video Player */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="relative w-full max-w-[390px] aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xl">
            {safeUrl(currentVideo.videoUrl) ? (
              <video
                ref={videoRef}
                src={safeUrl(currentVideo.videoUrl)}
                poster={safeUrl(currentVideo.posterUrl)}
                autoPlay
                loop
                muted={muted}
                playsInline
                onClick={togglePlay}
                className="w-full h-full object-cover cursor-pointer"
              />
            ) : (
              <div onClick={togglePlay} className="w-full h-full relative cursor-pointer">
                <img
                  src={safeUrl(currentVideo.posterUrl)}
                  alt={currentVideo.title}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-[6000ms] ${
                    paused ? 'scale-100' : 'scale-110'
                  }`}
                />
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/30 pointer-events-none" />

            {/* Top controls */}
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-white">
              <span className="text-xs font-mono-num bg-black/50 px-2.5 py-1 rounded-md backdrop-blur-sm">
                {activeIdx + 1} / {videos.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={paused ? 'Reanudar video' : 'Pausar video'}
                  className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center cursor-pointer"
                >
                  {paused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Activar audio' : 'Silenciar'}
                  className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Right vertical rail actions */}
            <div className="absolute right-3 bottom-36 flex flex-col items-center gap-3 text-white">
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i - 1 + videos.length) % videos.length)}
                aria-label="Video anterior"
                className="w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 flex items-center justify-center cursor-pointer"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i + 1) % videos.length)}
                aria-label="Siguiente video"
                className="w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 flex items-center justify-center cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => interactVideo(currentVideo.id, 'likesCount')}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full bg-black/50 flex items-center justify-center">
                  <Heart className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-mono-num">{currentVideo.likesCount}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  interactVideo(currentVideo.id, 'sharesCount');
                  if (mainProduct) setShareTarget({ type: 'product', product: mainProduct });
                }}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full bg-black/50 flex items-center justify-center">
                  <Share2 className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-mono-num">{currentVideo.sharesCount}</span>
              </button>
            </div>

            {/* Bottom Product Overlay */}
            <div className="absolute bottom-4 left-4 right-16 space-y-3 text-white">
              <div className="space-y-1">
                <h2 className="text-base font-bold leading-snug">{currentVideo.title}</h2>
                {currentVideo.caption && <p className="text-xs text-zinc-300 line-clamp-2">{currentVideo.caption}</p>}
              </div>

              {mainProduct && (
                <div className="p-3 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 space-y-2.5">
                  <div
                    onClick={() => setSelectedProduct(mainProduct)}
                    className="flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <p className="text-xs font-semibold line-clamp-1">{mainProduct.name}</p>
                    <span className="text-xs font-price font-semibold text-zinc-100 shrink-0">
                      {formatPrice(
                        mainProduct.salePrice && mainProduct.salePrice > 0 ? mainProduct.salePrice : mainProduct.price,
                        currency,
                        config.usdExchangeRate
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={mainProduct.stock <= 0}
                      onClick={() => addToCart(mainProduct, 1)}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Al carrito</span>
                    </button>
                    <button
                      type="button"
                      disabled={mainProduct.stock <= 0}
                      onClick={async () => {
                        await addToCart(mainProduct, 1);
                        setCartOpen(true);
                      }}
                      className="py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Comprar ya
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Playlist & Related Products */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4">
            <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Todos los videos ({videos.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {videos.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    idx === activeIdx
                      ? 'border-teal-700 bg-teal-50/50 dark:bg-teal-950/25'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                  }`}
                >
                  <img
                    src={safeUrl(v.posterUrl)}
                    alt={v.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-20 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2">{v.title}</p>
                    <p className="text-[11px] text-zinc-500 font-mono-num">
                      {v.viewsCount} vistas · {v.likesCount} me gusta
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {relatedProds.length > 0 && (
            <div className="p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4">
              <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Productos relacionados en este video
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {relatedProds.map((rp) => (
                  <div
                    key={rp.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800"
                  >
                    <div
                      onClick={() => setSelectedProduct(rp)}
                      className="flex items-center gap-3 min-w-0 cursor-pointer"
                    >
                      <img
                        src={safeUrl(rp.images[0])}
                        alt={rp.name}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{rp.name}</p>
                        <p className="text-xs font-price font-medium text-zinc-700 dark:text-zinc-300">
                          {formatPrice(rp.salePrice && rp.salePrice > 0 ? rp.salePrice : rp.price, currency, config.usdExchangeRate)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={rp.stock <= 0}
                      onClick={() => addToCart(rp, 1)}
                      className="px-3 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium shrink-0 cursor-pointer"
                    >
                      Agregar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Upload Video Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateVideo}
            className="w-full max-w-lg bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h3 className="font-display text-lg font-bold">Publicar video comercial</h3>
              <button type="button" onClick={() => setUploadOpen(false)} className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Producto asociado</label>
                <select
                  value={newProductId}
                  onChange={(e) => setNewProductId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Título del video</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ej. Demostración rápida de extracción..."
                  className="w-full px-3 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Descripción corta</label>
                <input
                  type="text"
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  placeholder="Beneficios clave visibles en el reel..."
                  className="w-full px-3 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Subir archivo de video desde tu dispositivo (MP4 / WEBM)</label>
                <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 cursor-pointer hover:border-teal-600">
                  <Upload className="w-4 h-4 text-teal-700" />
                  <span className="text-xs font-medium">
                    {uploadingFile ? 'Subiendo video...' : newVideoUrl ? 'Video listo' : 'Seleccionar video MP4 / WEBM'}
                  </span>
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={handleVideoFileUpload} className="hidden" />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">URL de portada (opcional)</label>
                <input
                  type="text"
                  value={newPosterUrl}
                  onChange={(e) => setNewPosterUrl(e.target.value)}
                  placeholder="Usa la foto principal del producto si se deja vacío"
                  className="w-full px-3 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploadingFile || !newVideoUrl}
                className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Publicar video
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
