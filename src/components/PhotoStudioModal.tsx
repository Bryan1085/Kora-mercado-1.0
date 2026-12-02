import React, { useEffect, useRef, useState } from 'react';
import { ClipboardPaste, Sparkles, Upload, X } from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import {
  extractClipboardImageFiles,
  readImagesFromSystemClipboard,
} from '../utils/imageClipboard';

interface PhotoStudioModalProps {
  open: boolean;
  initialImageUrl?: string;
  productName?: string;
  onClose: () => void;
  onExportImage: (uploadedUrl: string) => void;
}

const BACKDROPS: Array<{ id: string; label: string; color: string }> = [
  { id: 'none', label: 'Original', color: 'transparent' },
  { id: 'travertine', label: 'Travertino', color: '#EAE6DF' },
  { id: 'studio-white', label: 'Blanco Estudio', color: '#FFFFFF' },
  { id: 'slate-dark', label: 'Pizarra', color: '#18181B' },
];

export function PhotoStudioModal({
  open,
  initialImageUrl,
  productName = '',
  onClose,
  onExportImage,
}: PhotoStudioModalProps) {
  const { pushToast } = useStore();
  useRegisterBackHandler(open, onClose, 'modal');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceDataUrl, setSourceDataUrl] = useState<string>(initialImageUrl || '');
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);
  const [warmth, setWarmth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [backdrop, setBackdrop] = useState('none');
  const [aspect, setAspect] = useState<'4:3' | '1:1'>('4:3');
  const [aiAdvice, setAiAdvice] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialImageUrl) setSourceDataUrl(initialImageUrl);
  }, [initialImageUrl]);

  useEffect(() => {
    if (!open || !sourceDataUrl || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = aspect === '1:1' ? 800 : 880;
      const h = aspect === '1:1' ? 800 : 660;
      canvas.width = w;
      canvas.height = h;

      ctx.clearRect(0, 0, w, h);
      const selectedBg = BACKDROPS.find((b) => b.id === backdrop);
      if (selectedBg && selectedBg.id !== 'none') {
        ctx.fillStyle = selectedBg.color;
        ctx.fillRect(0, 0, w, h);
      }

      const bVal = 100 + brightness;
      const cVal = 100 + contrast;
      const sVal = 100 + saturation;
      const sepiaVal = Math.max(0, warmth);
      ctx.filter = `brightness(${bVal}%) contrast(${cVal}%) saturate(${sVal}%) sepia(${sepiaVal}%)`;

      const pad = backdrop === 'none' ? 0 : 48;
      const drawW = (w - pad * 2) * zoom;
      const drawH = (h - pad * 2) * zoom;
      const ratio = Math.min(drawW / img.width, drawH / img.height);
      const finalW = img.width * ratio;
      const finalH = img.height * ratio;
      const dx = (w - finalW) / 2;
      const dy = (h - finalH) / 2;

      ctx.drawImage(img, dx, dy, finalW, finalH);
      ctx.filter = 'none';
    };
    img.src = sourceDataUrl;
  }, [open, sourceDataUrl, brightness, contrast, saturation, warmth, zoom, backdrop, aspect]);

  if (!open) return null;

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setSourceDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleStudioPasteEvent = (e: React.ClipboardEvent) => {
    const files = extractClipboardImageFiles(e.clipboardData);
    if (files.length === 0) return;
    e.preventDefault();
    const reader = new FileReader();
    reader.onload = () => {
      setSourceDataUrl(String(reader.result));
      pushToast('success', 'Foto pegada en el estudio.');
    };
    reader.readAsDataURL(files[0]);
  };

  const handleStudioPasteButton = async () => {
    const res = await readImagesFromSystemClipboard();
    if (res.urls.length > 0) {
      setSourceDataUrl(res.urls[0]);
      pushToast('success', 'Foto pegada en el estudio.');
    } else if (res.needsManualPaste) {
      pushToast('info', 'Presiona Ctrl+V para pegar la foto directamente en el estudio.');
    } else if (res.error) {
      pushToast('info', res.error);
    }
  };

  const handleAiAnalyze = async () => {
    if (!canvasRef.current) return;
    setAnalyzing(true);
    try {
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.85);
      const res = await fetch('/api/ai/photo-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
          productName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error analizando la fotografía.');
      setBrightness(Number(data.recommendedBrightness) || 0);
      setContrast(Number(data.recommendedContrast) || 0);
      setSaturation(Number(data.recommendedSaturation) || 0);
      setWarmth(Number(data.recommendedWarmth) || 0);
      setAiAdvice(`${data.feedback} (Fondo sugerido: ${data.suggestedBackdrop})`);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo analizar la foto.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveExport = async () => {
    if (!canvasRef.current) return;
    setSaving(true);
    try {
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.9);
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: `studio-${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          base64Data: dataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando fotografía.');
      onExportImage(data.url);
      pushToast('success', 'Fotografía preparada y agregada al producto.');
      onClose();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Error guardando fotografía.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      onPaste={handleStudioPasteEvent}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <div>
            <h3 className="font-display text-lg font-bold">Estudio fotográfico de producto</h3>
            <p className="text-xs text-zinc-500">
              Ajusta recorte, iluminación y fondo comercial manteniendo el producto real reconocible.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center min-h-[300px]">
              {sourceDataUrl ? (
                <canvas ref={canvasRef} className="max-w-full max-h-[380px] object-contain" />
              ) : (
                <p className="text-xs text-zinc-500 p-8">Carga o pega (Ctrl+V) una fotografía para editarla.</p>
              )}
            </div>

            {aiAdvice && (
              <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 text-xs text-teal-900 dark:text-teal-200">
                {aiAdvice}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 cursor-pointer hover:border-teal-600">
                <Upload className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium truncate">Dispositivo</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/*" onChange={handleFilePick} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => void handleStudioPasteButton()}
                className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-teal-700/40 bg-teal-50/60 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300 font-medium cursor-pointer hover:bg-teal-100/60"
              >
                <ClipboardPaste className="w-4 h-4 shrink-0" />
                <span>Pegar foto</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAspect('4:3')}
                className={`py-2 rounded-lg border font-medium cursor-pointer ${
                  aspect === '4:3' ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/30 text-teal-700' : 'border-zinc-200 dark:border-zinc-700'
                }`}
              >
                Formato 4:3 (Catálogo)
              </button>
              <button
                type="button"
                onClick={() => setAspect('1:1')}
                className={`py-2 rounded-lg border font-medium cursor-pointer ${
                  aspect === '1:1' ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/30 text-teal-700' : 'border-zinc-200 dark:border-zinc-700'
                }`}
              >
                Formato 1:1 (Cuadrado)
              </button>
            </div>

            <div className="space-y-2.5">
              {[
                { label: 'Brillo', val: brightness, set: setBrightness, min: -40, max: 40 },
                { label: 'Contraste', val: contrast, set: setContrast, min: -40, max: 40 },
                { label: 'Saturación', val: saturation, set: setSaturation, min: -40, max: 40 },
                { label: 'Calidez', val: warmth, set: setWarmth, min: 0, max: 35 },
              ].map((ctrl) => (
                <div key={ctrl.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span>{ctrl.label}</span>
                    <span className="font-mono-num">{ctrl.val}</span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={ctrl.val}
                    onChange={(e) => ctrl.set(Number(e.target.value))}
                    className="w-full accent-teal-700"
                  />
                </div>
              ))}

              <div className="space-y-1">
                <div className="flex justify-between">
                  <span>Recorte / Zoom</span>
                  <span className="font-mono-num">{zoom.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.6}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block font-semibold">Fondo comercial</span>
              <div className="grid grid-cols-2 gap-2">
                {BACKDROPS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setBackdrop(bg.id)}
                    className={`py-2 px-3 rounded-lg border text-left cursor-pointer ${
                      backdrop === bg.id ? 'border-teal-700 bg-teal-50/40 dark:bg-teal-950/30 font-semibold' : 'border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                disabled={analyzing || !sourceDataUrl}
                onClick={handleAiAnalyze}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-teal-700 text-teal-700 dark:text-teal-400 font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{analyzing ? 'Analizando luz...' : 'Auto-ajustar iluminación con IA'}</span>
              </button>
              <button
                type="button"
                disabled={saving || !sourceDataUrl}
                onClick={handleSaveExport}
                className="w-full py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold disabled:opacity-40 cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar en galería del producto'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
