import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  Send,
  Share2,
  ShieldAlert,
  ShoppingBag,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import type { SocialComment } from '../types';
import { formatPrice, safeUrl } from '../utils/format';
import { checkProhibitedContent, PROHIBITED_CATEGORIES_NOTICE } from '../utils/moderation';
import { generateVideoPosterUrl, uploadBlobToServer } from '../utils/videoAudioStudio';
import { VideoMusicEditor, type EditedVideoResult } from './VideoMusicEditor';

interface VideoFeedViewProps {
  embedded?: boolean;
}

function getTimeMs(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function VideoFeedView({ embedded = false }: VideoFeedViewProps) {
  const {
    videos,
    products,
    stores,
    currency,
    config,
    user,
    myStore,
    myStores,
    isAdmin,
    likedVideoIds,
    toggleVideoLike,
    fallbackCommentsByTarget,
    addVideoComment,
    openChatWithStore,
    openChatWithSeller,
    addToCart,
    setCartOpen,
    setSelectedProduct,
    setSelectedStoreId,
    setActiveView,
    setShareTarget,
    interactVideo,
    saveVideo,
    pushToast,
  } = useStore();

  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [liveComments, setLiveComments] = useState<SocialComment[]>([]);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [newProductId, setNewProductId] = useState(products[0]?.id || '');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newPosterUrl, setNewPosterUrl] = useState('');
  const [newAudioUrl, setNewAudioUrl] = useState('');
  const [newAudioTitle, setNewAudioTitle] = useState('');
  const [newAudioVolume, setNewAudioVolume] = useState(0.85);
  const [newVideoVolume, setNewVideoVolume] = useState(0.5);
  const [newAudioStartSec, setNewAudioStartSec] = useState(0);
  const [newTrimStartSec, setNewTrimStartSec] = useState(0);
  const [newTrimEndSec, setNewTrimEndSec] = useState(0);
  const [videoEditorOpen, setVideoEditorOpen] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reelAudioRef = useRef<HTMLAudioElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useRegisterBackHandler(commentsOpen, () => setCommentsOpen(false), 'modal');
  useRegisterBackHandler(uploadOpen, () => setUploadOpen(false), 'modal');

  const currentVideo = videos[activeIdx % Math.max(1, videos.length)];
  const mainProduct = currentVideo ? products.find((p) => p.id === currentVideo.productId) : undefined;
  const videoStore = currentVideo ? stores.find((s) => s.id === currentVideo.storeId) : undefined;
  const relatedProds = currentVideo?.relatedProductIds
    ? products.filter((p) => currentVideo.relatedProductIds?.includes(p.id))
    : [];

  useEffect(() => {
    setPaused(false);
    setCommentsOpen(false);
    setCommentText('');
    if (videoRef.current) {
      const startSec = currentVideo?.trimStartSec || 0;
      try {
        videoRef.current.currentTime = startSec;
      } catch {
        // ignore before load
      }
      const vidVol = typeof currentVideo?.videoVolume === 'number' ? currentVideo.videoVolume : 1;
      videoRef.current.muted = muted || vidVol <= 0.01;
      videoRef.current.volume = Math.max(0, Math.min(1, vidVol));
      videoRef.current.play().catch(() => {});
    }
    if (reelAudioRef.current) {
      if (currentVideo?.audioUrl) {
        const audVol = typeof currentVideo.audioVolume === 'number' ? currentVideo.audioVolume : 0.85;
        reelAudioRef.current.muted = muted || audVol <= 0.01;
        reelAudioRef.current.volume = Math.max(0, Math.min(1, audVol));
        try {
          reelAudioRef.current.currentTime =
            (currentVideo.audioStartSec || 0) % Math.max(1, reelAudioRef.current.duration || 8);
        } catch {
          // ignore
        }
        reelAudioRef.current.play().catch(() => {});
      } else {
        reelAudioRef.current.pause();
      }
    }
    if (currentVideo) {
      interactVideo(currentVideo.id, 'viewsCount');
    }
  }, [activeIdx, currentVideo?.id]);

  useEffect(() => {
    if (videoRef.current) {
      const vidVol = typeof currentVideo?.videoVolume === 'number' ? currentVideo.videoVolume : 1;
      videoRef.current.muted = muted || vidVol <= 0.01;
      videoRef.current.volume = Math.max(0, Math.min(1, vidVol));
    }
    if (reelAudioRef.current && currentVideo?.audioUrl) {
      const audVol = typeof currentVideo.audioVolume === 'number' ? currentVideo.audioVolume : 0.85;
      reelAudioRef.current.muted = muted || audVol <= 0.01;
      reelAudioRef.current.volume = Math.max(0, Math.min(1, audVol));
      if (paused) {
        reelAudioRef.current.pause();
      } else {
        reelAudioRef.current.play().catch(() => {});
      }
    }
  }, [muted, paused, currentVideo]);

  useEffect(() => {
    if (!currentVideo?.id) {
      setLiveComments([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'videos', currentVideo.id, 'comments'),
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
  }, [currentVideo?.id]);

  const comments = useMemo(() => {
    if (!currentVideo) return [];
    const localFallback = fallbackCommentsByTarget[`video:${currentVideo.id}`] || [];
    if (liveComments.length === 0) return localFallback;
    if (localFallback.length === 0) return liveComments;
    const seen = new Set(liveComments.map((c) => c.id));
    return [...liveComments, ...localFallback.filter((c) => !seen.has(c.id))];
  }, [liveComments, fallbackCommentsByTarget, currentVideo]);

  const isLiked = currentVideo ? likedVideoIds.includes(currentVideo.id) : false;

  const togglePlay = () => {
    if (!videoRef.current) {
      setPaused((p) => !p);
      return;
    }
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      if (reelAudioRef.current && currentVideo?.audioUrl) {
        reelAudioRef.current.play().catch(() => {});
      }
      setPaused(false);
    } else {
      videoRef.current.pause();
      reelAudioRef.current?.pause();
      setPaused(true);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.targetTouches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null || videos.length <= 1) {
      touchStartYRef.current = null;
      return;
    }
    const diffY = touchStartYRef.current - e.changedTouches[0].clientY;
    if (Math.abs(diffY) > 55) {
      if (diffY > 0) {
        setActiveIdx((i) => (i + 1) % videos.length);
      } else {
        setActiveIdx((i) => (i - 1 + videos.length) % videos.length);
      }
    }
    touchStartYRef.current = null;
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploadedUrl = await uploadBlobToServer(file, file.name, file.type || 'video/mp4');
      setNewVideoUrl(uploadedUrl);
      setNewAudioUrl('');
      setNewAudioTitle('');
      setNewTrimStartSec(0);
      setNewTrimEndSec(0);
      if (!newPosterUrl.trim()) {
        const poster = await generateVideoPosterUrl(uploadedUrl);
        if (poster) setNewPosterUrl(poster);
      }
      pushToast('success', 'Video cargado. Puedes editarlo y agregarle música antes de publicar.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo subir el video.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleApplyReelEdit = (edited: EditedVideoResult) => {
    setNewVideoUrl(edited.videoUrl);
    if (edited.posterUrl) setNewPosterUrl(edited.posterUrl);
    setNewAudioUrl(edited.audioUrl || '');
    setNewAudioTitle(edited.audioTitle || '');
    setNewAudioVolume(edited.audioVolume);
    setNewVideoVolume(edited.videoVolume);
    setNewAudioStartSec(edited.audioStartSec);
    setNewTrimStartSec(edited.trimStartSec);
    setNewTrimEndSec(edited.trimEndSec);
    setVideoEditorOpen(false);
    pushToast('success', 'Edición y música aplicadas al reel.');
  };

  const reelModeration = checkProhibitedContent([newTitle, newCaption]);

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reelModeration.allowed) {
      pushToast('error', reelModeration.message || 'Reel bloqueado por políticas de Kora Mercado.');
      return;
    }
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
      audioUrl: newAudioUrl || undefined,
      audioTitle: newAudioTitle || undefined,
      audioVolume: newAudioVolume,
      videoVolume: newVideoVolume,
      audioStartSec: newAudioStartSec,
      trimStartSec: newTrimStartSec > 0 ? newTrimStartSec : undefined,
      trimEndSec: newTrimEndSec > 0 ? newTrimEndSec : undefined,
      active: true,
    });
    setUploadOpen(false);
    setNewTitle('');
    setNewCaption('');
    setNewVideoUrl('');
    setNewPosterUrl('');
    setNewAudioUrl('');
    setNewAudioTitle('');
    setNewTrimStartSec(0);
    setNewTrimEndSec(0);
    setActiveIdx(videos.length);
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVideo || !commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    const ok = await addVideoComment(currentVideo.id, commentText);
    if (ok) {
      setCommentText('');
    }
    setSubmittingComment(false);
  };

  const handleMessageSeller = () => {
    if (videoStore) {
      void openChatWithStore(
        videoStore,
        `Hola, vi su reel "${currentVideo?.title || ''}" en Kora Mercado y quiero más información.`,
        mainProduct
      );
    } else if (mainProduct) {
      void openChatWithSeller(mainProduct);
    }
  };

  const canUploadReel = Boolean(user && (myStores.length > 0 || myStore || isAdmin));

  if (!currentVideo) {
    return (
      <div className="p-10 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Todavía no hay reels publicados
        </p>
        {canUploadReel && (
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Publicar primer reel</span>
          </button>
        )}
      </div>
    );
  }

  const content = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            Reels comerciales
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Desliza en vertical, dale me gusta, comenta o compra directo desde cada reel.
          </p>
        </div>

        {canUploadReel && (
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Subir reel</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Vertical Reels Player */}
        <div className="lg:col-span-5 flex justify-center">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full max-w-[390px] aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xl select-none"
          >
            {safeUrl(currentVideo.videoUrl) ? (
              <video
                ref={videoRef}
                src={safeUrl(currentVideo.videoUrl)}
                poster={safeUrl(currentVideo.posterUrl)}
                autoPlay
                loop
                muted={muted || (typeof currentVideo.videoVolume === 'number' && currentVideo.videoVolume <= 0.01)}
                playsInline
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  const start = currentVideo.trimStartSec || 0;
                  if (start > 0 && start < vid.duration) vid.currentTime = start;
                }}
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  const start = currentVideo.trimStartSec || 0;
                  const end = currentVideo.trimEndSec || 0;
                  if (end > start && vid.currentTime >= end) {
                    vid.currentTime = start;
                    if (reelAudioRef.current && currentVideo.audioUrl) {
                      reelAudioRef.current.currentTime =
                        (currentVideo.audioStartSec || 0) %
                        Math.max(1, reelAudioRef.current.duration || 8);
                    }
                  }
                }}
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

            {safeUrl(currentVideo.audioUrl) && (
              <audio
                ref={reelAudioRef}
                src={safeUrl(currentVideo.audioUrl)}
                loop
                autoPlay={!paused}
                muted={muted || (typeof currentVideo.audioVolume === 'number' && currentVideo.audioVolume <= 0.01)}
              />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/35 pointer-events-none" />

            {/* Top bar: Store Identity & Playback Controls */}
            <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-white">
              {videoStore ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStoreId(videoStore.id);
                    setActiveView('store');
                  }}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-black/50 backdrop-blur-sm hover:bg-black/70 min-w-0 cursor-pointer"
                >
                  {videoStore.logoUrl ? (
                    <img
                      src={safeUrl(videoStore.logoUrl)}
                      alt={videoStore.name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-teal-600 flex items-center justify-center text-[11px] font-bold shrink-0">
                      {videoStore.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="text-xs font-semibold truncate">{videoStore.name}</span>
                </button>
              ) : (
                <span className="text-xs font-mono-num bg-black/50 px-2.5 py-1 rounded-md backdrop-blur-sm">
                  {activeIdx + 1} / {videos.length}
                </span>
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-mono-num bg-black/50 px-2 py-1 rounded-md backdrop-blur-sm">
                  {activeIdx + 1}/{videos.length}
                </span>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={paused ? 'Reanudar reel' : 'Pausar reel'}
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

            {/* Right vertical social rail */}
            <div className="absolute right-3 bottom-32 flex flex-col items-center gap-2.5 text-white z-10">
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i - 1 + videos.length) % videos.length)}
                aria-label="Reel anterior"
                className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 flex items-center justify-center cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i + 1) % videos.length)}
                aria-label="Siguiente reel"
                className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 flex items-center justify-center cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void toggleVideoLike(currentVideo.id)}
                aria-label={isLiked ? 'Quitar Me gusta' : 'Dar Me gusta al reel'}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span
                  className={`w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 flex items-center justify-center transition-colors ${
                    isLiked ? 'text-rose-500' : 'text-white'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                </span>
                <span className="text-[11px] font-mono-num">{currentVideo.likesCount || 0}</span>
              </button>

              <button
                type="button"
                onClick={() => setCommentsOpen((prev) => !prev)}
                aria-label="Comentarios del reel"
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                    commentsOpen ? 'bg-teal-600 text-white' : 'bg-black/55 hover:bg-black/75 text-white'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-mono-num">{comments.length}</span>
              </button>

              {(videoStore || mainProduct) && (
                <button
                  type="button"
                  onClick={handleMessageSeller}
                  aria-label="Enviar mensaje al vendedor"
                  title="Enviar mensaje al vendedor"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-full bg-black/55 hover:bg-teal-600 flex items-center justify-center transition-colors">
                    <Send className="w-4 h-4" />
                  </span>
                  <span className="text-[10px]">Chat</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  interactVideo(currentVideo.id, 'sharesCount');
                  if (mainProduct) setShareTarget({ type: 'product', product: mainProduct });
                }}
                aria-label="Compartir reel"
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 flex items-center justify-center">
                  <Share2 className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-mono-num">{currentVideo.sharesCount || 0}</span>
              </button>
            </div>

            {/* Bottom Product Overlay */}
            <div className="absolute bottom-4 left-4 right-16 space-y-2.5 text-white">
              <div className="space-y-1.5">
                {currentVideo.audioTitle && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/55 border border-white/20 text-[11px] font-medium text-teal-200">
                    <Music className="w-3 h-3" />
                    <span>{currentVideo.audioTitle}</span>
                  </span>
                )}
                <h3 className="text-sm sm:text-base font-bold leading-snug">{currentVideo.title}</h3>
                {currentVideo.caption && (
                  <p className="text-xs text-zinc-200 line-clamp-2">{currentVideo.caption}</p>
                )}
              </div>

              {mainProduct && (
                <div className="p-3 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 space-y-2">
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
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer whitespace-nowrap"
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
                      className="py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Comprar ya
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Slide-up Reel Comments Sheet inside Player (mobile-friendly & accessible) */}
            {commentsOpen && (
              <div className="absolute inset-x-0 bottom-0 h-[62%] bg-white dark:bg-[#16181A] text-zinc-900 dark:text-zinc-100 rounded-t-2xl border-t border-zinc-200 dark:border-zinc-800 flex flex-col z-30 shadow-2xl">
                <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <span className="text-xs font-bold">Comentarios del reel ({comments.length})</span>
                  <button
                    type="button"
                    onClick={() => setCommentsOpen(false)}
                    aria-label="Cerrar comentarios"
                    className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                  {comments.length === 0 ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-6">
                      Sé la primera persona en comentar este reel.
                    </p>
                  ) : (
                    comments.map((c) => (
                      <div key={c.id} className="flex items-start gap-2 text-xs">
                        {c.authorPhoto ? (
                          <img
                            src={safeUrl(c.authorPhoto)}
                            alt={c.authorName}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                            {(c.authorName || 'C').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1 bg-zinc-50 dark:bg-zinc-900 rounded-xl px-2.5 py-1.5">
                          <span className="font-semibold mr-1.5">{c.authorName}</span>
                          <span className="text-zinc-700 dark:text-zinc-300 break-words">{c.text}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleCommentSubmit}
                  className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={600}
                    placeholder="Escribe un comentario..."
                    className="flex-1 min-w-0 px-3 py-2 min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs focus:outline-none focus:border-teal-700"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || submittingComment}
                    className="px-3.5 py-2 min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    Publicar
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Right: Reels Playlist, Live Comments Preview & Related Products */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4">
            <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Todos los reels ({videos.length})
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
                      {v.viewsCount || 0} vistas · {v.likesCount || 0} me gusta
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Quick Comments Box for current reel */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Comentarios en este reel ({comments.length})
              </h3>
              {(videoStore || mainProduct) && (
                <button
                  type="button"
                  onClick={handleMessageSeller}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-teal-700/10 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-700/20 whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Mensaje al vendedor</span>
                </button>
              )}
            </div>

            {comments.length > 0 ? (
              <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                {comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2 text-xs">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">{c.authorName}:</span>
                    <span className="text-zinc-700 dark:text-zinc-300 break-words">{c.text}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Aún no hay comentarios en este reel. Escribe el primero abajo.
              </p>
            )}

            <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={600}
                placeholder="Comentar este reel..."
                className="flex-1 min-w-0 px-3 py-2 min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs focus:outline-none focus:border-teal-700"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submittingComment}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                Comentar
              </button>
            </form>
          </div>

          {relatedProds.length > 0 && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4">
              <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Productos relacionados en este reel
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

      {/* Upload Reel Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateVideo}
            className="w-full max-w-lg bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h3 className="font-display text-lg font-bold">Publicar reel comercial</h3>
              <button type="button" onClick={() => setUploadOpen(false)} className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!reelModeration.allowed ? (
              <div className="p-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <p className="leading-relaxed font-medium">{reelModeration.message}</p>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <p className="leading-relaxed">{PROHIBITED_CATEGORIES_NOTICE}</p>
              </div>
            )}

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
                <label className="block text-xs font-medium mb-1">Título del reel</label>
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

              <div className="space-y-2.5">
                <label className="block text-xs font-medium mb-1">Subir archivo de video desde tu dispositivo (MP4 / WEBM)</label>
                <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 cursor-pointer hover:border-teal-600">
                  <Upload className="w-4 h-4 text-teal-700" />
                  <span className="text-xs font-medium">
                    {uploadingFile ? 'Subiendo video...' : newVideoUrl ? 'Video listo (cambiar)' : 'Seleccionar video MP4 / WEBM'}
                  </span>
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={handleVideoFileUpload} className="hidden" />
                </label>

                {newVideoUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Video preparado
                      </p>
                      {newAudioTitle && (
                        <p className="text-[11px] text-teal-700 dark:text-teal-400 inline-flex items-center gap-1 mt-0.5">
                          <Music className="w-3 h-3" />
                          <span>{newAudioTitle}</span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setVideoEditorOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <Music className="w-3.5 h-3.5" />
                      <span>{newAudioTitle ? 'Editar / cambiar música' : 'Editar y agregar música'}</span>
                    </button>
                  </div>
                )}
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
                className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploadingFile || !newVideoUrl}
                className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Publicar reel
              </button>
            </div>
          </form>
        </div>
      )}

      <VideoMusicEditor
        open={videoEditorOpen && Boolean(newVideoUrl)}
        sourceVideoUrl={newVideoUrl}
        maxDurationSec={90}
        initialAudioUrl={newAudioUrl}
        initialAudioTitle={newAudioTitle}
        initialAudioVolume={newAudioVolume}
        initialVideoVolume={newVideoVolume}
        initialAudioStartSec={newAudioStartSec}
        initialTrimStartSec={newTrimStartSec}
        initialTrimEndSec={newTrimEndSec}
        onClose={() => setVideoEditorOpen(false)}
        onApply={handleApplyReelEdit}
      />
    </>
  );

  if (embedded) {
    return <section className="space-y-6">{content}</section>;
  }

  return <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6 space-y-6">{content}</main>;
}
