import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  MessageCircle,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  Send,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import type { StoreStatus } from '../types';
import { buildWhatsAppUrl, formatPrice, safeUrl } from '../utils/format';
import { checkProhibitedContent, PROHIBITED_CATEGORIES_NOTICE } from '../utils/moderation';
import { generateVideoPosterUrl, uploadBlobToServer } from '../utils/videoAudioStudio';
import { VideoMusicEditor, type EditedVideoResult } from './VideoMusicEditor';

const TEXT_STATUS_COLORS = [
  { id: '#0F766E', label: 'Esmeralda' },
  { id: '#18181B', label: 'Carbón' },
  { id: '#B45309', label: 'Ámbar' },
  { id: '#1D4ED8', label: 'Cobalto' },
  { id: '#9F1239', label: 'Carmesí' },
];

interface GroupedStoreStatuses {
  storeId: string;
  storeName: string;
  storeLogoUrl: string;
  statuses: StoreStatus[];
  hasUnseen: boolean;
}

export function StatusStoriesBar() {
  const {
    user,
    isAdmin,
    stores,
    myStores,
    products,
    currency,
    config,
    storeStatuses,
    viewedStatusIds,
    markStatusViewed,
    createStoreStatus,
    deleteStoreStatus,
    setSelectedProduct,
    setSelectedStoreId,
    setActiveView,
    openChatWithStore,
    pushToast,
  } = useStore();

  const [viewerStoreIdx, setViewerStoreIdx] = useState<number | null>(null);
  const [viewerItemIdx, setViewerItemIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const storyVideoRef = useRef<HTMLVideoElement | null>(null);
  const storyAudioRef = useRef<HTMLAudioElement | null>(null);

  const [creatorOpen, setCreatorOpen] = useState(false);
  const [creatorStoreId, setCreatorStoreId] = useState('');
  const [creatorMediaType, setCreatorMediaType] = useState<'video' | 'image' | 'text'>('video');
  const [creatorMediaUrl, setCreatorMediaUrl] = useState('');
  const [creatorPosterUrl, setCreatorPosterUrl] = useState('');
  const [creatorBgColor, setCreatorBgColor] = useState('#0F766E');
  const [creatorCaption, setCreatorCaption] = useState('');
  const [creatorProductId, setCreatorProductId] = useState('');
  const [creatorAudioUrl, setCreatorAudioUrl] = useState('');
  const [creatorAudioTitle, setCreatorAudioTitle] = useState('');
  const [creatorAudioVolume, setCreatorAudioVolume] = useState(0.85);
  const [creatorVideoVolume, setCreatorVideoVolume] = useState(0.5);
  const [creatorAudioStartSec, setCreatorAudioStartSec] = useState(0);
  const [creatorTrimStartSec, setCreatorTrimStartSec] = useState(0);
  const [creatorTrimEndSec, setCreatorTrimEndSec] = useState(0);
  const [videoEditorOpen, setVideoEditorOpen] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState(false);

  useRegisterBackHandler(
    viewerStoreIdx !== null,
    () => {
      setViewerStoreIdx(null);
      setViewerItemIdx(0);
    },
    'modal'
  );
  useRegisterBackHandler(creatorOpen, () => setCreatorOpen(false), 'modal');

  const canCreateStatus = Boolean(user && (myStores.length > 0 || isAdmin));
  const availableSellerStores = useMemo(
    () => (myStores.length > 0 ? myStores : isAdmin ? stores : []),
    [myStores, isAdmin, stores]
  );

  useEffect(() => {
    if (availableSellerStores.length > 0 && !creatorStoreId) {
      setCreatorStoreId(availableSellerStores[0].id);
    }
  }, [availableSellerStores, creatorStoreId]);

  const groupedStores = useMemo<GroupedStoreStatuses[]>(() => {
    const groups = new Map<string, GroupedStoreStatuses>();
    for (const st of storeStatuses) {
      const store = stores.find((s) => s.id === st.storeId);
      const logo =
        st.storeLogoUrl ||
        store?.logoUrl ||
        st.posterUrl ||
        (st.mediaType === 'image' ? st.mediaUrl : '') ||
        '';
      const existing = groups.get(st.storeId);
      const isSeen = viewedStatusIds.includes(st.id);
      if (!existing) {
        groups.set(st.storeId, {
          storeId: st.storeId,
          storeName: store?.name || st.storeName,
          storeLogoUrl: logo,
          statuses: [st],
          hasUnseen: !isSeen,
        });
      } else {
        existing.statuses.push(st);
        if (!isSeen) existing.hasUnseen = true;
      }
    }
    return Array.from(groups.values()).sort((a, b) => Number(b.hasUnseen) - Number(a.hasUnseen));
  }, [storeStatuses, stores, viewedStatusIds]);

  const activeGroup = viewerStoreIdx !== null ? groupedStores[viewerStoreIdx] ?? null : null;
  const activeStatus = activeGroup ? activeGroup.statuses[viewerItemIdx] ?? null : null;
  const activeStore = activeGroup ? stores.find((s) => s.id === activeGroup.storeId) : undefined;
  const linkedProduct = activeStatus?.productId
    ? products.find((p) => p.id === activeStatus.productId)
    : undefined;

  // Mark active status viewed immediately when shown
  useEffect(() => {
    if (activeStatus) {
      markStatusViewed(activeStatus.id);
    }
  }, [activeStatus, markStatusViewed]);

  const goNext = useCallback(() => {
    if (viewerStoreIdx === null || !activeGroup) return;
    if (viewerItemIdx + 1 < activeGroup.statuses.length) {
      setViewerItemIdx(viewerItemIdx + 1);
    } else if (viewerStoreIdx + 1 < groupedStores.length) {
      setViewerStoreIdx(viewerStoreIdx + 1);
      setViewerItemIdx(0);
    } else {
      setViewerStoreIdx(null);
      setViewerItemIdx(0);
    }
  }, [viewerStoreIdx, activeGroup, viewerItemIdx, groupedStores.length]);

  const goPrev = () => {
    if (viewerStoreIdx === null || !activeGroup) return;
    if (viewerItemIdx > 0) {
      setViewerItemIdx(viewerItemIdx - 1);
    } else if (viewerStoreIdx > 0) {
      const prevGroup = groupedStores[viewerStoreIdx - 1];
      setViewerStoreIdx(viewerStoreIdx - 1);
      setViewerItemIdx(Math.max(0, prevGroup.statuses.length - 1));
    }
  };

  // Synchronize video + music track playback in Story Viewer
  useEffect(() => {
    setVideoProgress(0);
    const vid = storyVideoRef.current;
    const aud = storyAudioRef.current;
    if (!activeStatus || activeStatus.mediaType !== 'video' || !vid) {
      aud?.pause();
      return;
    }
    const startSec = activeStatus.trimStartSec || 0;
    try {
      vid.currentTime = startSec;
    } catch {
      // ignore initial seek error before metadata
    }
    const baseVidVol =
      typeof activeStatus.videoVolume === 'number' ? activeStatus.videoVolume : 1;
    vid.muted = muted || baseVidVol <= 0.01;
    vid.volume = Math.max(0, Math.min(1, baseVidVol));
    if (!paused) {
      vid.play().catch(() => {});
    }

    if (aud && activeStatus.audioUrl) {
      const aOffset = activeStatus.audioStartSec || 0;
      try {
        aud.currentTime = aOffset % Math.max(1, aud.duration || 8);
      } catch {
        // ignore before metadata
      }
      const baseAudVol =
        typeof activeStatus.audioVolume === 'number' ? activeStatus.audioVolume : 0.85;
      aud.muted = muted || baseAudVol <= 0.01;
      aud.volume = Math.max(0, Math.min(1, baseAudVol));
      if (!paused) {
        aud.play().catch(() => {});
      }
    }
  }, [activeStatus?.id]);

  // Keep pause/resume & mute state synced for video + audio stories
  useEffect(() => {
    const vid = storyVideoRef.current;
    const aud = storyAudioRef.current;
    if (!activeStatus || activeStatus.mediaType !== 'video') return;

    const shouldPause = paused || replyText.trim().length > 0;
    if (vid) {
      const baseVidVol =
        typeof activeStatus.videoVolume === 'number' ? activeStatus.videoVolume : 1;
      vid.muted = muted || baseVidVol <= 0.01;
      vid.volume = Math.max(0, Math.min(1, baseVidVol));
      if (shouldPause) {
        vid.pause();
      } else {
        vid.play().catch(() => {});
      }
    }
    if (aud && activeStatus.audioUrl) {
      const baseAudVol =
        typeof activeStatus.audioVolume === 'number' ? activeStatus.audioVolume : 0.85;
      aud.muted = muted || baseAudVol <= 0.01;
      aud.volume = Math.max(0, Math.min(1, baseAudVol));
      if (shouldPause) {
        aud.pause();
      } else {
        aud.play().catch(() => {});
      }
    }
  }, [paused, muted, replyText, activeStatus]);

  // Auto-advance timer ONLY for non-video statuses (video stories advance cleanly when finished)
  useEffect(() => {
    if (
      viewerStoreIdx === null ||
      paused ||
      replyText.trim().length > 0 ||
      activeStatus?.mediaType === 'video'
    ) {
      return;
    }
    const timer = setTimeout(() => {
      goNext();
    }, 5500);
    return () => clearTimeout(timer);
  }, [viewerStoreIdx, paused, replyText, activeStatus?.mediaType, goNext]);

  const handleOpenStoreGroup = (idx: number) => {
    const group = groupedStores[idx];
    if (!group) return;
    const firstUnseenIdx = group.statuses.findIndex((s) => !viewedStatusIds.includes(s.id));
    setViewerStoreIdx(idx);
    setViewerItemIdx(firstUnseenIdx >= 0 ? firstUnseenIdx : 0);
    setPaused(false);
    setMuted(false);
    setReplyText('');
  };

  const resetCreatorState = () => {
    setCreatorCaption('');
    setCreatorMediaUrl('');
    setCreatorPosterUrl('');
    setCreatorProductId('');
    setCreatorAudioUrl('');
    setCreatorAudioTitle('');
    setCreatorAudioVolume(0.85);
    setCreatorVideoVolume(0.5);
    setCreatorAudioStartSec(0);
    setCreatorTrimStartSec(0);
    setCreatorTrimEndSec(0);
    setCreatorMediaType('video');
  };

  const handleOpenCreator = () => {
    resetCreatorState();
    setCreatorOpen(true);
  };

  const handleSendStatusReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !activeStatus || !replyText.trim()) return;
    const targetStore = activeStore || {
      id: activeGroup.storeId,
      ownerId: activeStatus.sellerId,
      name: activeGroup.storeName,
      slug: activeGroup.storeId,
      description: '',
      accentColor: '#0F766E',
      logoUrl: activeGroup.storeLogoUrl,
      codEnabled: true,
      pickupEnabled: true,
      deliveryEnabled: true,
      status: 'active' as const,
    };
    setSendingReply(true);
    const msg = `Sobre tu estado ("${(activeStatus.caption || 'Video corto').slice(0, 60)}"): ${replyText.trim()}`;
    setViewerStoreIdx(null);
    await openChatWithStore(targetStore, msg, linkedProduct);
    setReplyText('');
    setSendingReply(false);
  };

  const handleStatusVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const uploadedUrl = await uploadBlobToServer(file, file.name, file.type || 'video/mp4');
      setCreatorMediaUrl(uploadedUrl);
      setCreatorAudioUrl('');
      setCreatorAudioTitle('');
      setCreatorTrimStartSec(0);
      setCreatorTrimEndSec(0);
      const poster = await generateVideoPosterUrl(uploadedUrl);
      if (poster) setCreatorPosterUrl(poster);
      pushToast('success', 'Video corto cargado. Puedes agregar música o recortarlo antes de publicar.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo subir el video corto.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleStatusImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const uploadedUrl = await uploadBlobToServer(file, file.name, file.type || 'image/jpeg');
      setCreatorMediaUrl(uploadedUrl);
      pushToast('success', 'Imagen cargada para tu estado.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo subir la imagen.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleApplyVideoEdit = (edited: EditedVideoResult) => {
    setCreatorMediaUrl(edited.videoUrl);
    if (edited.posterUrl) setCreatorPosterUrl(edited.posterUrl);
    setCreatorAudioUrl(edited.audioUrl || '');
    setCreatorAudioTitle(edited.audioTitle || '');
    setCreatorAudioVolume(edited.audioVolume);
    setCreatorVideoVolume(edited.videoVolume);
    setCreatorAudioStartSec(edited.audioStartSec);
    setCreatorTrimStartSec(edited.trimStartSec);
    setCreatorTrimEndSec(edited.trimEndSec);
    setVideoEditorOpen(false);
    pushToast(
      'success',
      edited.bakedIntoVideo
        ? 'Video con música guardado en tu estado.'
        : 'Edición y pista musical aplicadas a tu estado.'
    );
  };

  const statusModeration = checkProhibitedContent([creatorCaption]);

  const handleCreateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorStoreId) return;
    if (!statusModeration.allowed) {
      pushToast('error', statusModeration.message || 'Estado bloqueado por políticas de Kora Mercado.');
      return;
    }
    setSubmittingStatus(true);
    const ok = await createStoreStatus({
      storeId: creatorStoreId,
      mediaType: creatorMediaType,
      mediaUrl: creatorMediaType === 'text' ? '' : creatorMediaUrl,
      posterUrl: creatorMediaType === 'video' ? creatorPosterUrl : undefined,
      bgColor: creatorMediaType === 'text' ? creatorBgColor : '',
      caption: creatorCaption,
      productId: creatorProductId || undefined,
      audioUrl: creatorMediaType === 'video' && creatorAudioUrl ? creatorAudioUrl : undefined,
      audioTitle: creatorMediaType === 'video' && creatorAudioTitle ? creatorAudioTitle : undefined,
      audioVolume: creatorMediaType === 'video' ? creatorAudioVolume : undefined,
      videoVolume: creatorMediaType === 'video' ? creatorVideoVolume : undefined,
      audioStartSec: creatorMediaType === 'video' ? creatorAudioStartSec : undefined,
      trimStartSec: creatorMediaType === 'video' && creatorTrimStartSec > 0 ? creatorTrimStartSec : undefined,
      trimEndSec: creatorMediaType === 'video' && creatorTrimEndSec > 0 ? creatorTrimEndSec : undefined,
    });
    setSubmittingStatus(false);
    if (ok) {
      setCreatorOpen(false);
      resetCreatorState();
    }
  };

  const sellerProducts = useMemo(
    () => products.filter((p) => !creatorStoreId || p.storeId === creatorStoreId),
    [products, creatorStoreId]
  );

  if (groupedStores.length === 0 && !canCreateStatus) return null;

  return (
    <>
      {/* WhatsApp / Instagram style Statuses Strip */}
      <section aria-label="Estados de tiendas" className="bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl px-3.5 py-3">
        <div className="flex items-center justify-between mb-2.5 px-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Estados de tiendas · 24h
          </h2>
          {canCreateStatus && (
            <button
              type="button"
              onClick={handleOpenCreator}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Subir estado (video)</span>
            </button>
          )}
        </div>

        <div className="flex items-start gap-3.5 overflow-x-auto pb-1 no-scrollbar">
          {canCreateStatus && (
            <button
              type="button"
              onClick={handleOpenCreator}
              className="flex flex-col items-center gap-1.5 w-[72px] shrink-0 cursor-pointer group"
            >
              <div className="relative w-16 h-16 rounded-full p-0.5 border-2 border-dashed border-teal-600/60 dark:border-teal-400/60 flex items-center justify-center bg-teal-50/70 dark:bg-teal-950/30 group-hover:scale-105 transition-transform">
                {myStores[0]?.logoUrl ? (
                  <img
                    src={safeUrl(myStores[0].logoUrl)}
                    alt="Tu estado"
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover opacity-85"
                  />
                ) : (
                  <Film className="w-6 h-6 text-teal-700 dark:text-teal-400" />
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-teal-700 text-white border-2 border-white dark:border-[#16181A] flex items-center justify-center shadow-xs">
                  <Plus className="w-3.5 h-3.5" />
                </span>
              </div>
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 truncate w-full text-center">
                Tu estado
              </span>
            </button>
          )}

          {groupedStores.map((group, idx) => (
            <button
              key={group.storeId}
              type="button"
              onClick={() => handleOpenStoreGroup(idx)}
              className="flex flex-col items-center gap-1.5 w-[72px] shrink-0 cursor-pointer group"
            >
              <div
                className={`w-16 h-16 rounded-full p-[2.5px] transition-transform group-hover:scale-105 ${
                  group.hasUnseen
                    ? 'bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-400'
                    : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <div className="w-full h-full rounded-full p-[2px] bg-white dark:bg-[#16181A]">
                  {group.storeLogoUrl ? (
                    <img
                      src={safeUrl(group.storeLogoUrl)}
                      alt={group.storeName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-sm font-bold text-zinc-700 dark:text-zinc-200">
                      {group.storeName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
              <span
                className={`text-[11px] truncate w-full text-center ${
                  group.hasUnseen
                    ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                    : 'font-normal text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {group.storeName}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Full-Screen WhatsApp-Style Story Viewer */}
      {activeGroup && activeStatus && (
        <div
          className="fixed inset-0 z-[80] bg-black/95 flex items-center justify-center sm:p-4"
          onClick={() => setViewerStoreIdx(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full h-full sm:h-[88vh] sm:max-w-[430px] sm:rounded-3xl overflow-hidden bg-zinc-950 flex flex-col justify-between shadow-2xl border border-white/10"
          >
            {/* Background Video, Image or WhatsApp Text Status */}
            {activeStatus.mediaType === 'video' && safeUrl(activeStatus.mediaUrl) ? (
              <video
                key={activeStatus.id}
                ref={storyVideoRef}
                src={safeUrl(activeStatus.mediaUrl)}
                poster={safeUrl(activeStatus.posterUrl)}
                autoPlay
                playsInline
                muted={muted || (typeof activeStatus.videoVolume === 'number' && activeStatus.videoVolume <= 0.01)}
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  const start = activeStatus.trimStartSec || 0;
                  if (start > 0 && start < vid.duration) {
                    vid.currentTime = start;
                  }
                  if (!paused) vid.play().catch(() => {});
                }}
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  const start = activeStatus.trimStartSec || 0;
                  const end =
                    activeStatus.trimEndSec && activeStatus.trimEndSec > start
                      ? Math.min(activeStatus.trimEndSec, vid.duration || activeStatus.trimEndSec)
                      : vid.duration || 15;
                  const dur = Math.max(0.5, end - start);
                  const pct = Math.min(100, Math.max(0, ((vid.currentTime - start) / dur) * 100));
                  setVideoProgress(pct);
                  if (vid.currentTime >= end) {
                    goNext();
                  }
                }}
                onEnded={goNext}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : activeStatus.mediaType === 'image' && safeUrl(activeStatus.mediaUrl) ? (
              <img
                src={safeUrl(activeStatus.mediaUrl)}
                alt={activeStatus.caption || activeGroup.storeName}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div
                style={{ backgroundColor: activeStatus.bgColor || '#0F766E' }}
                className="absolute inset-0 flex items-center justify-center px-8 text-center"
              >
                <p className="font-display text-2xl sm:text-3xl font-bold text-white leading-snug">
                  {activeStatus.caption}
                </p>
              </div>
            )}

            {activeStatus.mediaType === 'video' && safeUrl(activeStatus.audioUrl) && (
              <audio
                key={`aud-${activeStatus.id}`}
                ref={storyAudioRef}
                src={safeUrl(activeStatus.audioUrl)}
                loop
                autoPlay
                muted={muted}
                onLoadedMetadata={(e) => {
                  const aud = e.currentTarget;
                  const offset = activeStatus.audioStartSec || 0;
                  if (offset > 0 && aud.duration > 0) {
                    aud.currentTime = offset % aud.duration;
                  }
                  const vol =
                    typeof activeStatus.audioVolume === 'number' ? activeStatus.audioVolume : 0.85;
                  aud.volume = Math.max(0, Math.min(1, vol));
                  if (!paused && replyText.trim().length === 0) {
                    aud.play().catch(() => {});
                  }
                }}
              />
            )}

            {/* Measured contrast scrims */}
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none" />

            {/* Tap navigation zones */}
            <button
              type="button"
              aria-label="Estado anterior"
              onClick={goPrev}
              className="absolute inset-y-20 left-0 w-1/3 z-10 cursor-pointer"
            />
            <button
              type="button"
              aria-label="Siguiente estado"
              onClick={goNext}
              className="absolute inset-y-20 right-0 w-2/3 z-10 cursor-pointer"
            />

            {/* Top Progress Bars & Store Header */}
            <div className="relative z-20 p-3.5 space-y-3">
              <div className="flex items-center gap-1">
                {activeGroup.statuses.map((st, idx) => {
                  const fillWidth =
                    idx < viewerItemIdx
                      ? '100%'
                      : idx === viewerItemIdx
                      ? st.mediaType === 'video'
                        ? `${Math.max(4, videoProgress)}%`
                        : '100%'
                      : '0%';
                  return (
                    <div key={st.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                      <div
                        style={{ width: fillWidth }}
                        className="h-full rounded-full bg-white transition-all duration-150"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 text-white">
                <button
                  type="button"
                  onClick={() => {
                    setViewerStoreIdx(null);
                    setSelectedStoreId(activeGroup.storeId);
                    setActiveView('store');
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                >
                  {activeGroup.storeLogoUrl ? (
                    <img
                      src={safeUrl(activeGroup.storeLogoUrl)}
                      alt={activeGroup.storeName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-white/40 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-teal-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {activeGroup.storeName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{activeGroup.storeName}</p>
                    <p className="text-[11px] text-zinc-300 truncate">
                      {activeStatus.mediaType === 'video' ? 'Video corto' : 'Estado activo'} · {viewerItemIdx + 1} de{' '}
                      {activeGroup.statuses.length}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeStatus.mediaType === 'video' && (
                    <button
                      type="button"
                      aria-label={muted ? 'Activar audio' : 'Silenciar'}
                      onClick={() => setMuted((m) => !m)}
                      className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 flex items-center justify-center cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={paused ? 'Reanudar' : 'Pausar'}
                    onClick={() => setPaused((p) => !p)}
                    className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 flex items-center justify-center cursor-pointer"
                  >
                    {paused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
                  </button>
                  {user && (activeStatus.sellerId === user.uid || isAdmin) && !activeStatus.id.startsWith('status-') && (
                    <button
                      type="button"
                      aria-label="Eliminar estado"
                      onClick={async () => {
                        await deleteStoreStatus(activeStatus.id);
                        goNext();
                      }}
                      className="w-9 h-9 rounded-full bg-black/45 hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Cerrar estados"
                    onClick={() => setViewerStoreIdx(null)}
                    className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop side arrows */}
            <button
              type="button"
              aria-label="Anterior"
              onClick={goPrev}
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 text-white items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Siguiente"
              onClick={goNext}
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 text-white items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Bottom Caption, Music Pill, Linked Product & WhatsApp/Chat Reply */}
            <div className="relative z-20 p-4 space-y-3 text-white">
              {activeStatus.audioTitle && (
                <div className="flex justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-[11px] font-medium text-teal-200">
                    <Music className="w-3 h-3" />
                    <span>{activeStatus.audioTitle}</span>
                  </span>
                </div>
              )}

              {(activeStatus.mediaType === 'image' || activeStatus.mediaType === 'video') &&
                activeStatus.caption && (
                  <p className="text-sm font-medium leading-relaxed text-center px-2">
                    {activeStatus.caption}
                  </p>
                )}

              {linkedProduct && (
                <button
                  type="button"
                  onClick={() => {
                    setViewerStoreIdx(null);
                    setSelectedProduct(linkedProduct);
                  }}
                  className="w-full p-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={safeUrl(linkedProduct.images[0])}
                      alt={linkedProduct.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{linkedProduct.name}</p>
                      <p className="text-xs font-price text-teal-300">
                        {formatPrice(
                          linkedProduct.salePrice && linkedProduct.salePrice > 0
                            ? linkedProduct.salePrice
                            : linkedProduct.price,
                          currency,
                          config.usdExchangeRate
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold shrink-0">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Ver</span>
                  </span>
                </button>
              )}

              <form onSubmit={handleSendStatusReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setPaused(true)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Responder a ${activeGroup.storeName}...`}
                  className="flex-1 px-3.5 py-2.5 min-h-[42px] rounded-full bg-white/15 border border-white/25 text-xs text-white placeholder:text-zinc-300 focus:outline-none focus:bg-black/50"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sendingReply}
                  aria-label="Enviar respuesta"
                  className="w-10 h-10 rounded-full bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
                {buildWhatsAppUrl(
                  activeStore?.whatsapp || activeStore?.sinpePhone,
                  `Hola ${activeGroup.storeName}, vi su estado: "${activeStatus.caption}"`
                ) && (
                  <a
                    href={buildWhatsAppUrl(
                      activeStore?.whatsapp || activeStore?.sinpePhone,
                      `Hola ${activeGroup.storeName}, vi su estado: "${activeStatus.caption}"`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Escribir por WhatsApp"
                    className="w-10 h-10 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Create Status Modal for Sellers (Short Video first + Music Editor) */}
      {creatorOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs overflow-y-auto flex items-center justify-center p-4"
          onClick={() => setCreatorOpen(false)}
        >
          <form
            onSubmit={handleCreateStatus}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl my-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Publicar estado · Video corto (24h)
              </h3>
              <button
                type="button"
                onClick={() => setCreatorOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!statusModeration.allowed ? (
              <div className="p-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <p className="leading-relaxed font-medium">{statusModeration.message}</p>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <p className="leading-relaxed">{PROHIBITED_CATEGORIES_NOTICE}</p>
              </div>
            )}

            {availableSellerStores.length > 1 && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Tienda que publica
                </label>
                <select
                  value={creatorStoreId}
                  onChange={(e) => setCreatorStoreId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                >
                  {availableSellerStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCreatorMediaType('video');
                  setCreatorMediaUrl('');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  creatorMediaType === 'video'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Film className="w-4 h-4" />
                <span>Video corto</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatorMediaType('image');
                  setCreatorMediaUrl('');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  creatorMediaType === 'image'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Foto</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatorMediaType('text')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  creatorMediaType === 'text'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Type className="w-4 h-4" />
                <span>Texto</span>
              </button>
            </div>

            {creatorMediaType === 'video' ? (
              <div className="space-y-2.5">
                <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 cursor-pointer hover:border-teal-600">
                  <Upload className="w-4 h-4 text-teal-700" />
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {uploadingMedia
                      ? 'Subiendo video corto...'
                      : creatorMediaUrl
                      ? 'Video corto cargado (cambiar video)'
                      : 'Subir video corto MP4 / WEBM / MOV'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleStatusVideoUpload}
                    className="hidden"
                  />
                </label>

                {creatorMediaUrl && (
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-3 space-y-2.5">
                    <div className="flex items-center gap-3">
                      <video
                        src={safeUrl(creatorMediaUrl)}
                        muted
                        playsInline
                        controls
                        className="w-20 h-28 rounded-lg object-cover bg-black shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Tu video corto está listo
                        </p>
                        {creatorAudioTitle ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                            <Music className="w-3 h-3 shrink-0" />
                            <span className="truncate">{creatorAudioTitle}</span>
                          </div>
                        ) : (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Puedes recortarlo y agregarle música de fondo antes de publicarlo.
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => setVideoEditorOpen(true)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          <Music className="w-3.5 h-3.5" />
                          <span>{creatorAudioTitle ? 'Editar video / cambiar música' : 'Editar video y agregar música'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : creatorMediaType === 'image' ? (
              <div className="space-y-2.5">
                <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 cursor-pointer hover:border-teal-600">
                  <Upload className="w-4 h-4 text-teal-700" />
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {uploadingMedia
                      ? 'Subiendo foto...'
                      : creatorMediaUrl
                      ? 'Foto cargada (cambiar)'
                      : 'Subir foto desde tu galería'}
                  </span>
                  <input type="file" accept="image/*" onChange={handleStatusImageUpload} className="hidden" />
                </label>
                {sellerProducts.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {sellerProducts.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setCreatorMediaUrl(p.images[0] || '');
                          setCreatorProductId(p.id);
                          if (!creatorCaption.trim()) {
                            setCreatorCaption(`${p.name} disponible ahora en tienda.`);
                          }
                        }}
                        className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          creatorMediaUrl === p.images[0]
                            ? 'border-teal-600'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={safeUrl(p.images[0])}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {TEXT_STATUS_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setCreatorBgColor(c.id)}
                    style={{ backgroundColor: c.id }}
                    className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                      creatorBgColor === c.id ? 'border-white ring-2 ring-teal-600' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                {creatorMediaType === 'text'
                  ? 'Mensaje del estado'
                  : 'Descripción corta (opcional)'}
              </label>
              <textarea
                rows={2}
                maxLength={280}
                required={creatorMediaType === 'text'}
                value={creatorCaption}
                onChange={(e) => setCreatorCaption(e.target.value)}
                placeholder="Ej. Nuevo ingreso disponible hoy con envío a todo el país..."
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm resize-none"
              />
            </div>

            {sellerProducts.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Vincular artículo (opcional)
                </label>
                <select
                  value={creatorProductId}
                  onChange={(e) => setCreatorProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                >
                  <option value="">Sin artículo vinculado</option>
                  {sellerProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreatorOpen(false)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  submittingStatus ||
                  uploadingMedia ||
                  (creatorMediaType !== 'text' && !creatorMediaUrl)
                }
                className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {submittingStatus ? 'Publicando...' : 'Publicar estado'}
              </button>
            </div>
          </form>
        </div>
      )}

      <VideoMusicEditor
        open={videoEditorOpen && Boolean(creatorMediaUrl)}
        sourceVideoUrl={creatorMediaUrl}
        maxDurationSec={30}
        initialAudioUrl={creatorAudioUrl}
        initialAudioTitle={creatorAudioTitle}
        initialAudioVolume={creatorAudioVolume}
        initialVideoVolume={creatorVideoVolume}
        initialAudioStartSec={creatorAudioStartSec}
        initialTrimStartSec={creatorTrimStartSec}
        initialTrimEndSec={creatorTrimEndSec}
        onClose={() => setVideoEditorOpen(false)}
        onApply={handleApplyVideoEdit}
      />
    </>
  );
}
