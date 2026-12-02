import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Film,
  Loader2,
  Music,
  Pause,
  Play,
  Scissors,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import {
  BUILT_IN_MUSIC_TRACKS,
  canMixVideoInBrowser,
  generateVideoPosterUrl,
  getMusicTrackObjectUrl,
  mixAndRenderVideoWithAudio,
  renderMusicTrackWavBlob,
  uploadBlobToServer,
} from '../utils/videoAudioStudio';
import { safeUrl } from '../utils/format';

export interface EditedVideoResult {
  videoUrl: string;
  posterUrl?: string;
  audioUrl?: string;
  audioTitle?: string;
  audioVolume: number;
  videoVolume: number;
  audioStartSec: number;
  trimStartSec: number;
  trimEndSec: number;
  bakedIntoVideo: boolean;
}

interface VideoMusicEditorProps {
  open: boolean;
  sourceVideoUrl: string;
  maxDurationSec?: number;
  initialAudioUrl?: string;
  initialAudioTitle?: string;
  initialVideoVolume?: number;
  initialAudioVolume?: number;
  initialAudioStartSec?: number;
  initialTrimStartSec?: number;
  initialTrimEndSec?: number;
  onClose: () => void;
  onApply: (result: EditedVideoResult) => void;
}

export function VideoMusicEditor({
  open,
  sourceVideoUrl,
  maxDurationSec = 30,
  initialAudioUrl = '',
  initialAudioTitle = '',
  initialVideoVolume = 0.45,
  initialAudioVolume = 0.85,
  initialAudioStartSec = 0,
  initialTrimStartSec = 0,
  initialTrimEndSec = 0,
  onClose,
  onApply,
}: VideoMusicEditorProps) {
  const { pushToast } = useStore();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [playing, setPlaying] = useState(false);
  const [videoDuration, setVideoDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  const [trimStartSec, setTrimStartSec] = useState(initialTrimStartSec);
  const [trimEndSec, setTrimEndSec] = useState(initialTrimEndSec);

  const [audioTab, setAudioTab] = useState<'library' | 'upload'>(
    initialAudioUrl && !BUILT_IN_MUSIC_TRACKS.some((t) => t.title === initialAudioTitle)
      ? 'upload'
      : 'library'
  );
  const [selectedBuiltInId, setSelectedBuiltInId] = useState<string>(() => {
    const matched = BUILT_IN_MUSIC_TRACKS.find((t) => t.title === initialAudioTitle);
    return matched ? matched.id : '';
  });
  const [customAudioUrl, setCustomAudioUrl] = useState(initialAudioUrl);
  const [customAudioTitle, setCustomAudioTitle] = useState(initialAudioTitle);
  const [audioDuration, setAudioDuration] = useState(8);
  const [audioStartSec, setAudioStartSec] = useState(initialAudioStartSec);
  const [videoVolume, setVideoVolume] = useState(initialVideoVolume);
  const [audioVolume, setAudioVolume] = useState(initialAudioVolume);

  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [savingInstant, setSavingInstant] = useState(false);

  useRegisterBackHandler(
    open,
    () => {
      if (rendering) {
        abortControllerRef.current?.abort();
        return;
      }
      onClose();
    },
    'modal'
  );

  // Determine the currently active music preview URL & title
  const activeBuiltInTrack = useMemo(
    () => BUILT_IN_MUSIC_TRACKS.find((t) => t.id === selectedBuiltInId) || null,
    [selectedBuiltInId]
  );

  const activeAudioPreviewUrl = useMemo(() => {
    if (selectedBuiltInId) {
      return getMusicTrackObjectUrl(selectedBuiltInId);
    }
    return safeUrl(customAudioUrl);
  }, [selectedBuiltInId, customAudioUrl]);

  const activeAudioTitle = useMemo(() => {
    if (activeBuiltInTrack) return activeBuiltInTrack.title;
    return customAudioTitle.trim();
  }, [activeBuiltInTrack, customAudioTitle]);

  const supportsBaking = useMemo(() => canMixVideoInBrowser(), []);

  // Reset state cleanly when modal opens with a video
  useEffect(() => {
    if (!open) {
      setPlaying(false);
      videoRef.current?.pause();
      audioRef.current?.pause();
      return;
    }
    setTrimStartSec(initialTrimStartSec || 0);
    setTrimEndSec(initialTrimEndSec || 0);
    setCustomAudioUrl(initialAudioUrl || '');
    setCustomAudioTitle(initialAudioTitle || '');
    const matched = BUILT_IN_MUSIC_TRACKS.find((t) => t.title === initialAudioTitle);
    setSelectedBuiltInId(matched ? matched.id : '');
    setVideoVolume(initialVideoVolume);
    setAudioVolume(initialAudioVolume);
    setAudioStartSec(initialAudioStartSec);
  }, [
    open,
    sourceVideoUrl,
    initialAudioUrl,
    initialAudioTitle,
    initialVideoVolume,
    initialAudioVolume,
    initialAudioStartSec,
    initialTrimStartSec,
    initialTrimEndSec,
  ]);

  // Sync live volume changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = videoVolume <= 0.01;
      videoRef.current.volume = Math.max(0, Math.min(1, videoVolume));
    }
    if (audioRef.current) {
      audioRef.current.muted = audioVolume <= 0.01 || !activeAudioPreviewUrl;
      audioRef.current.volume = Math.max(0, Math.min(1, audioVolume));
    }
  }, [videoVolume, audioVolume, activeAudioPreviewUrl]);

  // Sync audio playback with video play/pause & loop within trim bounds
  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v || !open) return;

    const handleTimeUpdate = () => {
      const effectiveEnd = trimEndSec > trimStartSec ? trimEndSec : v.duration || 30;
      setCurrentTime(v.currentTime);
      if (v.currentTime >= effectiveEnd) {
        v.currentTime = trimStartSec;
        if (a && activeAudioPreviewUrl) {
          a.currentTime = audioStartSec % Math.max(1, a.duration || 8);
        }
      }
    };

    const handleEnded = () => {
      v.currentTime = trimStartSec;
      v.play().catch(() => {});
      if (a && activeAudioPreviewUrl) {
        a.currentTime = audioStartSec % Math.max(1, a.duration || 8);
        a.play().catch(() => {});
      }
    };

    v.addEventListener('timeupdate', handleTimeUpdate);
    v.addEventListener('ended', handleEnded);
    return () => {
      v.removeEventListener('timeupdate', handleTimeUpdate);
      v.removeEventListener('ended', handleEnded);
    };
  }, [open, trimStartSec, trimEndSec, audioStartSec, activeAudioPreviewUrl]);

  if (!open) return null;

  const handleVideoLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    const dur = Math.round(v.duration * 10) / 10;
    setVideoDuration(dur);
    setTrimStartSec((prev) => Math.min(prev, Math.max(0, dur - 1)));
    setTrimEndSec((prev) => {
      if (prev > 0 && prev <= dur) return prev;
      return Math.min(dur, maxDurationSec);
    });
  };

  const togglePlayPreview = () => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v) return;

    if (playing) {
      v.pause();
      a?.pause();
      setPlaying(false);
    } else {
      if (v.currentTime < trimStartSec || (trimEndSec > 0 && v.currentTime >= trimEndSec)) {
        v.currentTime = trimStartSec;
      }
      v.muted = videoVolume <= 0.01;
      v.volume = Math.max(0, Math.min(1, videoVolume));
      v.play().catch(() => {});

      if (a && activeAudioPreviewUrl) {
        const elapsedInClip = Math.max(0, v.currentTime - trimStartSec);
        const targetAudioPos = (audioStartSec + elapsedInClip) % Math.max(1, a.duration || 8);
        a.currentTime = targetAudioPos;
        a.muted = audioVolume <= 0.01;
        a.volume = Math.max(0, Math.min(1, audioVolume));
        a.play().catch(() => {});
      }
      setPlaying(true);
    }
  };

  const handleSelectBuiltInTrack = (trackId: string) => {
    setSelectedBuiltInId((prev) => {
      const next = prev === trackId ? '' : trackId;
      if (next) {
        setCustomAudioUrl('');
        setCustomAudioTitle('');
        setAudioStartSec(0);
        setAudioDuration(8);
        if (audioVolume < 0.2) setAudioVolume(0.85);
      }
      return next;
    });
  };

  const handleCustomAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    try {
      const uploadedUrl = await uploadBlobToServer(file, file.name, file.type || 'audio/mpeg');
      setSelectedBuiltInId('');
      setCustomAudioUrl(uploadedUrl);
      setCustomAudioTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 60));
      setAudioStartSec(0);
      if (audioVolume < 0.2) setAudioVolume(0.85);
      pushToast('success', 'Música cargada para tu video.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo subir el archivo de audio.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const effectiveEnd = trimEndSec > trimStartSec ? trimEndSec : videoDuration || maxDurationSec;
  const clipDuration = Math.max(0.5, Math.round((effectiveEnd - trimStartSec) * 10) / 10);
  const hasMusic = Boolean(activeAudioPreviewUrl && audioVolume > 0);

  // Instant apply: persists uploaded/built-in audio + trim settings for synchronized playback
  const handleApplyInstant = async () => {
    setSavingInstant(true);
    try {
      let persistedAudioUrl = customAudioUrl;
      let persistedAudioTitle = customAudioTitle;

      if (selectedBuiltInId && activeBuiltInTrack) {
        const wavBlob = renderMusicTrackWavBlob(selectedBuiltInId);
        persistedAudioUrl = await uploadBlobToServer(
          wavBlob,
          `${selectedBuiltInId}.wav`,
          'audio/wav'
        );
        persistedAudioTitle = activeBuiltInTrack.title;
      }

      onApply({
        videoUrl: sourceVideoUrl,
        audioUrl: persistedAudioUrl || '',
        audioTitle: persistedAudioTitle || '',
        audioVolume,
        videoVolume,
        audioStartSec,
        trimStartSec,
        trimEndSec: effectiveEnd,
        bakedIntoVideo: false,
      });
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo aplicar el audio al video.');
    } finally {
      setSavingInstant(false);
    }
  };

  // Full render: bakes trimmed video + original audio + selected music into a single video file
  const handleBakeVideoWithMusic = async () => {
    setPlaying(false);
    videoRef.current?.pause();
    audioRef.current?.pause();

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setRendering(true);
    setRenderProgress(0);

    try {
      const rendered = await mixAndRenderVideoWithAudio({
        videoUrl: safeUrl(sourceVideoUrl),
        trimStartSec,
        trimEndSec: effectiveEnd,
        videoVolume,
        audioSourceUrl: hasMusic ? activeAudioPreviewUrl : undefined,
        audioStartSec,
        audioVolume: hasMusic ? audioVolume : 0,
        onProgress: (pct) => setRenderProgress(pct),
        signal: controller.signal,
      });

      const ext = rendered.mimeType.includes('mp4') ? 'mp4' : 'webm';
      const uploadedVideoUrl = await uploadBlobToServer(
        rendered.blob,
        `edited-${Date.now()}.${ext}`,
        rendered.mimeType
      );
      const posterUrl = await generateVideoPosterUrl(uploadedVideoUrl);

      pushToast('success', 'Video editado con música listo para publicar.');
      onApply({
        videoUrl: uploadedVideoUrl,
        posterUrl: posterUrl || undefined,
        audioUrl: '',
        audioTitle: hasMusic ? activeAudioTitle : '',
        audioVolume,
        videoVolume,
        audioStartSec,
        trimStartSec: 0,
        trimEndSec: Math.round(rendered.durationSec * 10) / 10,
        bakedIntoVideo: true,
      });
    } catch (err: unknown) {
      if ((err as Error)?.message !== 'Edición cancelada.') {
        pushToast(
          'error',
          err instanceof Error
            ? `${err.message} Puedes usar "Aplicar al instante" como alternativa.`
            : 'No se pudo mezclar el video.'
        );
      }
    } finally {
      setRendering(false);
      abortControllerRef.current = null;
    }
  };

  return (
    <div
      onClick={() => {
        if (!rendering) onClose();
      }}
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-4"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-700/10 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <Music className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Editor de Video y Música
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Recorta tu clip, agrega una pista musical y mezcla los volúmenes
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={rendering}
            onClick={onClose}
            aria-label="Cerrar editor"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Vertical Video Preview */}
          <div className="md:col-span-5 space-y-3">
            <div className="relative mx-auto w-full max-w-[260px] aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-lg">
              <video
                ref={videoRef}
                src={safeUrl(sourceVideoUrl)}
                playsInline
                onLoadedMetadata={handleVideoLoadedMetadata}
                onClick={togglePlayPreview}
                className="w-full h-full object-cover cursor-pointer"
              />

              {activeAudioPreviewUrl && (
                <audio
                  ref={audioRef}
                  src={activeAudioPreviewUrl}
                  loop
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) {
                      setAudioDuration(Math.round(dur * 10) / 10);
                    }
                  }}
                />
              )}

              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-white space-y-2 pointer-events-none">
                {activeAudioTitle && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 border border-white/20 text-[11px] font-medium max-w-full">
                    <Music className="w-3 h-3 text-teal-300 shrink-0" />
                    <span className="truncate">{activeAudioTitle}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px] font-mono-num text-zinc-200">
                  <span>{currentTime.toFixed(1)}s</span>
                  <span>Clip: {clipDuration.toFixed(1)}s</span>
                </div>
              </div>

              <button
                type="button"
                onClick={togglePlayPreview}
                aria-label={playing ? 'Pausar vista previa' : 'Reproducir vista previa'}
                className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
              >
                {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
              </button>
            </div>
          </div>

          {/* Right: Trim + Music Picker + Volume Mixer */}
          <div className="md:col-span-7 space-y-4">
            {/* 1. Trim section */}
            {videoDuration > 0 && (
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5 text-teal-600" />
                    <span>Recortar duración del video</span>
                  </span>
                  <span className="font-mono-num text-teal-700 dark:text-teal-400">
                    {trimStartSec.toFixed(1)}s – {effectiveEnd.toFixed(1)}s ({clipDuration.toFixed(1)}s)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <label className="block text-zinc-500 mb-1">Inicio (seg)</label>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, effectiveEnd - 1)}
                      step={0.5}
                      value={trimStartSec}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTrimStartSec(val);
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }}
                      className="w-full accent-teal-700"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-1">Fin (seg)</label>
                    <input
                      type="range"
                      min={Math.min(videoDuration, trimStartSec + 1)}
                      max={Math.min(videoDuration, trimStartSec + maxDurationSec)}
                      step={0.5}
                      value={effectiveEnd}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTrimEndSec(val);
                      }}
                      className="w-full accent-teal-700"
                    />
                  </div>
                </div>
                {videoDuration > maxDurationSec && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Tu video dura {videoDuration.toFixed(1)}s. Ajusta el segmento ideal de hasta {maxDurationSec}s.
                  </p>
                )}
              </div>
            )}

            {/* 2. Music source selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-teal-600" />
                  <span>Audio de música</span>
                </span>
                <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 p-0.5 bg-zinc-50 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setAudioTab('library')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      audioTab === 'library'
                        ? 'bg-teal-700 text-white'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    Pistas listas
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudioTab('upload')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      audioTab === 'upload'
                        ? 'bg-teal-700 text-white'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    Subir audio
                  </button>
                </div>
              </div>

              {audioTab === 'library' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {BUILT_IN_MUSIC_TRACKS.map((track) => {
                    const selected = selectedBuiltInId === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => handleSelectBuiltInTrack(track.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          selected
                            ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40'
                            : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            style={{ backgroundColor: track.accentColor }}
                            className="w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0"
                          >
                            <Music className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {track.title}
                            </p>
                            <p className="text-[10px] text-zinc-500 truncate">
                              {track.genre} · {track.bpm} BPM
                            </p>
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-teal-600 cursor-pointer">
                    <Upload className="w-4 h-4 text-teal-700" />
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {uploadingAudio
                        ? 'Subiendo pista de música...'
                        : customAudioUrl
                        ? `Audio cargado: ${customAudioTitle || 'Pista personalizada'} (cambiar)`
                        : 'Seleccionar MP3, WAV, M4A u OGG desde tu dispositivo'}
                    </span>
                    <input
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.weba"
                      onChange={handleCustomAudioUpload}
                      className="hidden"
                    />
                  </label>
                  {customAudioUrl && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                      <input
                        type="text"
                        value={customAudioTitle}
                        maxLength={60}
                        onChange={(e) => setCustomAudioTitle(e.target.value)}
                        placeholder="Nombre visible de la canción"
                        className="flex-1 bg-transparent text-xs font-medium focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCustomAudioUrl('');
                          setCustomAudioTitle('');
                        }}
                        className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                      >
                        Quitar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. Audio Mixer Sliders */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1">
                      {videoVolume <= 0.01 ? (
                        <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-zinc-500" />
                      )}
                      <span>Audio del video</span>
                    </span>
                    <span className="font-mono-num font-semibold">{Math.round(videoVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={videoVolume}
                    onChange={(e) => setVideoVolume(Number(e.target.value))}
                    className="w-full accent-teal-700"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1">
                      <Music className="w-3.5 h-3.5 text-teal-600" />
                      <span>Volumen música</span>
                    </span>
                    <span className="font-mono-num font-semibold">{Math.round(audioVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={!activeAudioPreviewUrl}
                    value={audioVolume}
                    onChange={(e) => setAudioVolume(Number(e.target.value))}
                    className="w-full accent-teal-700 disabled:opacity-40"
                  />
                </div>
              </div>

              {activeAudioPreviewUrl && audioDuration > 2 && (
                <div className="text-xs pt-1 border-t border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-zinc-600 dark:text-zinc-300">
                      Inicio de la música (segundo)
                    </span>
                    <span className="font-mono-num font-semibold">{audioStartSec.toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, audioDuration - 1)}
                    step={0.5}
                    value={audioStartSec}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAudioStartSec(val);
                      if (audioRef.current) audioRef.current.currentTime = val;
                    }}
                    className="w-full accent-teal-700"
                  />
                </div>
              )}
            </div>

            {rendering && (
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-teal-800 dark:text-teal-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Mezclando video y música...</span>
                  </span>
                  <span className="font-mono-num">{renderProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-teal-200/70 dark:bg-teal-900 overflow-hidden">
                  <div
                    style={{ width: `${renderProgress}%` }}
                    className="h-full bg-teal-600 transition-all duration-200"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5 bg-zinc-50/70 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={() => {
              if (rendering) {
                abortControllerRef.current?.abort();
              } else {
                onClose();
              }
            }}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            {rendering ? 'Cancelar mezcla' : 'Volver'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={rendering || savingInstant || uploadingAudio}
              onClick={handleApplyInstant}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-teal-700/40 bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/40 disabled:opacity-40 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{savingInstant ? 'Aplicando...' : 'Aplicar al instante'}</span>
            </button>

            {supportsBaking && (
              <button
                type="button"
                disabled={rendering || savingInstant || uploadingAudio}
                onClick={handleBakeVideoWithMusic}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                <span>{rendering ? `Procesando ${renderProgress}%` : 'Mezclar en archivo de video'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
