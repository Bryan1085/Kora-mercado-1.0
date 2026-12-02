import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Maximize2,
  Package,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CurrencyCode, ProductCondition, Store } from '../types';
import { formatPrice, PRODUCT_CONDITION_LABELS, safeUrl } from '../utils/format';
import {
  extractImagesFromClipboardData,
  readImagesFromSystemClipboard,
  resolveAndUploadImageUrl,
  uploadImageFileOrBlob,
} from '../utils/imageClipboard';

interface ProductPhotoPreviewProps {
  images: string[];
  onChangeImages: (updater: (prev: string[]) => string[]) => void;
  productName?: string;
  shortDescription?: string;
  category?: string;
  condition?: ProductCondition;
  price?: number;
  salePrice?: number;
  stock?: number;
  activeStore?: Store | null;
  currency?: CurrencyCode;
  usdExchangeRate?: number;
  onOpenStudio?: (imageIndex: number) => void;
  onNotify?: (type: 'success' | 'error' | 'info', msg: string) => void;
  compactHeader?: boolean;
}

export function ProductPhotoPreview({
  images,
  onChangeImages,
  productName,
  shortDescription,
  category,
  condition = 'nuevo',
  price,
  salePrice,
  stock,
  activeStore,
  currency = 'CRC',
  usdExchangeRate = 515,
  onOpenStudio,
  onNotify,
  compactHeader = false,
}: ProductPhotoPreviewProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [pasteHintActive, setPasteHintActive] = useState(false);
  const [pasteUrlBuffer, setPasteUrlBuffer] = useState('');
  const [imgError, setImgError] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const pasteInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (images.length === 0) {
      setActiveIdx(0);
    } else if (activeIdx >= images.length) {
      setActiveIdx(images.length - 1);
    }
    setImgError(false);
  }, [images.length, activeIdx]);

  const appendUploadedUrls = (newUrls: string[]) => {
    if (newUrls.length === 0) return;
    onChangeImages((prev) => {
      const merged = [...prev];
      for (const u of newUrls) {
        if (!merged.includes(u) && merged.length < 8) {
          merged.push(u);
        }
      }
      return merged.slice(0, 8);
    });
    // Jump preview to the newly added first photo
    setActiveIdx(Math.min(7, images.length));
    setImgError(false);
  };

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name));
    if (files.length === 0) {
      onNotify?.('error', 'Selecciona archivos de imagen válidos (JPG, PNG, WEBP).');
      return;
    }
    const availableSlots = Math.max(0, 8 - images.length);
    if (availableSlots === 0) {
      onNotify?.('info', 'Ya alcanzaste el máximo de 8 fotos por producto.');
      return;
    }

    setBusy(true);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, availableSlots)) {
        const url = await uploadImageFileOrBlob(file, file.name);
        uploaded.push(url);
      }
      appendUploadedUrls(uploaded);
      onNotify?.(
        'success',
        uploaded.length > 1 ? `${uploaded.length} fotos agregadas a la vista previa.` : 'Foto agregada a la vista previa.'
      );
    } catch (err: unknown) {
      onNotify?.('error', err instanceof Error ? err.message : 'No se pudo subir la imagen.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasteAction = async () => {
    if (busy) return;
    if (images.length >= 8) {
      onNotify?.('info', 'Ya alcanzaste el máximo de 8 fotos por producto.');
      return;
    }
    setBusy(true);
    try {
      const result = await readImagesFromSystemClipboard();
      if (result.urls.length > 0) {
        appendUploadedUrls(result.urls);
        setPasteHintActive(false);
        onNotify?.(
          'success',
          result.urls.length > 1 ? `${result.urls.length} fotos pegadas.` : 'Foto pegada en la vista previa.'
        );
        return;
      }
      if (result.needsManualPaste) {
        setPasteHintActive(true);
        setTimeout(() => pasteInputRef.current?.focus(), 40);
        onNotify?.('info', 'Presiona Ctrl+V (o mantén presionado en el recuadro y elige "Pegar").');
        return;
      }
      if (result.error) {
        onNotify?.('info', result.error);
        setPasteHintActive(true);
        setTimeout(() => pasteInputRef.current?.focus(), 40);
      }
    } catch (err: unknown) {
      onNotify?.('error', err instanceof Error ? err.message : 'No se pudo pegar desde el portapapeles.');
    } finally {
      setBusy(false);
    }
  };

  const handleClipboardPasteEvent = async (e: React.ClipboardEvent) => {
    const dt = e.clipboardData;
    if (!dt) return;
    const hasFile = Array.from(dt.items || []).some((it) => it.kind === 'file' && it.type.startsWith('image/'));
    const plain = (dt.getData('text/plain') || '').trim();
    const html = dt.getData('text/html') || '';
    const looksLikeImg = hasFile || html.includes('<img') || /^(https?:\/\/|data:image\/)/i.test(plain);
    if (!looksLikeImg) return;

    e.preventDefault();
    e.stopPropagation();
    if (images.length >= 8) {
      onNotify?.('info', 'Ya alcanzaste el máximo de 8 fotos por producto.');
      return;
    }

    setBusy(true);
    try {
      const { urls, errors } = await extractImagesFromClipboardData(dt);
      if (urls.length > 0) {
        appendUploadedUrls(urls);
        setPasteUrlBuffer('');
        setPasteHintActive(false);
        onNotify?.('success', urls.length > 1 ? `${urls.length} fotos pegadas.` : 'Foto pegada en la vista previa.');
      } else if (errors[0]) {
        onNotify?.('error', errors[0]);
      } else {
        onNotify?.('info', 'El contenido pegado no es una imagen válida.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualUrlChange = async (val: string) => {
    setPasteUrlBuffer(val);
    const trimmed = val.trim();
    if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) {
      setBusy(true);
      try {
        const resolved = await resolveAndUploadImageUrl(trimmed);
        appendUploadedUrls([resolved]);
        setPasteUrlBuffer('');
        setPasteHintActive(false);
        onNotify?.('success', 'Foto agregada desde el enlace pegado.');
      } catch (err: unknown) {
        onNotify?.('error', err instanceof Error ? err.message : 'No se pudo cargar esa imagen.');
      } finally {
        setBusy(false);
      }
    }
  };

  const handleRemoveImage = (idx: number) => {
    onChangeImages((prev) => prev.filter((_, i) => i !== idx));
    setActiveIdx((prev) => {
      if (idx < prev) return prev - 1;
      if (idx === prev) return Math.max(0, prev - 1);
      return prev;
    });
  };

  const handleMakePrimary = (idx: number) => {
    if (idx <= 0 || idx >= images.length) return;
    onChangeImages((prev) => {
      const target = prev[idx];
      return [target, ...prev.filter((_, i) => i !== idx)];
    });
    setActiveIdx(0);
    onNotify?.('success', 'Foto establecida como portada principal.');
  };

  const safeIdx = images.length > 0 ? Math.min(activeIdx, images.length - 1) : 0;
  const activeUrl = images[safeIdx] ? safeUrl(images[safeIdx]) : '';
  const hasPrice = typeof price === 'number' && Number.isFinite(price) && price >= 0;
  const hasSale =
    hasPrice &&
    typeof salePrice === 'number' &&
    Number.isFinite(salePrice) &&
    salePrice > 0 &&
    salePrice < (price as number);
  const displayPrice = hasSale ? salePrice! : hasPrice ? price! : null;

  return (
    <div className="space-y-3" onPaste={handleClipboardPasteEvent}>
      {!compactHeader && (
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              Vista previa del producto
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Así verán tus compradores las fotos y el artículo publicado ({images.length}/8)
            </p>
          </div>
          {images.length > 0 && onOpenStudio && (
            <button
              type="button"
              onClick={() => onOpenStudio(safeIdx)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-teal-700/30 text-teal-700 dark:text-teal-400 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/30 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Estudio</span>
            </button>
          )}
        </div>
      )}

      {/* Realistic Large Product Card Preview */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1E21] overflow-hidden shadow-xs">
        {/* Mini store header inside preview */}
        <div className="px-3.5 py-2.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {activeStore?.logoUrl ? (
              <img
                src={safeUrl(activeStore.logoUrl)}
                alt={activeStore.name}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-teal-700/10 dark:bg-teal-500/15 flex items-center justify-center text-[11px] font-bold text-teal-700 dark:text-teal-300 shrink-0">
                {(activeStore?.name || 'T').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {activeStore?.name || 'Tu tienda'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {PRODUCT_CONDITION_LABELS[condition] || 'Nuevo'}
                {' · '}
                {category?.trim() || activeStore?.nicheCategory || 'Categoría'}
                {' · '}
                {typeof stock === 'number' && Number.isFinite(stock) ? `${stock} disp.` : 'Disponible'}
              </p>
            </div>
          </div>
          {images.length > 0 && (
            <span className="text-[11px] font-mono-num tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
              {safeIdx + 1}/{images.length}
            </span>
          )}
        </div>

        {/* Large Image Stage */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.length) {
              void handleFilesSelected(e.dataTransfer.files);
            }
          }}
          className={`relative aspect-[4/5] sm:aspect-[4/3] min-h-[300px] sm:min-h-[260px] w-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden select-none transition-colors ${
            dragActive ? 'ring-2 ring-inset ring-teal-600 bg-teal-50/40 dark:bg-teal-950/30' : ''
          }`}
        >
          {activeUrl && !imgError ? (
            <>
              <img
                src={activeUrl}
                alt={productName?.trim() || `Vista previa ${safeIdx + 1}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                onClick={() => setFullscreenOpen(true)}
                className="w-full h-full object-cover cursor-zoom-in"
              />

              {/* Primary cover label or Set Cover button */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
                {safeIdx === 0 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/70 text-white text-[11px] font-medium backdrop-blur-xs">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    Portada
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMakePrimary(safeIdx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/70 hover:bg-black/85 text-white text-[11px] font-medium backdrop-blur-xs cursor-pointer transition-colors"
                  >
                    <Star className="w-3 h-3" />
                    <span>Hacer portada</span>
                  </button>
                )}
              </div>

              {/* Remove / Studio / Expand floating action buttons */}
              <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
                <button
                  type="button"
                  aria-label="Ampliar vista previa"
                  title="Ver en grande"
                  onClick={() => setFullscreenOpen(true)}
                  className="h-8 px-2.5 rounded-lg bg-black/65 hover:bg-black/85 text-white text-[11px] font-medium inline-flex items-center gap-1 backdrop-blur-xs cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Ampliar</span>
                </button>
                {onOpenStudio && (
                  <button
                    type="button"
                    aria-label="Editar en estudio"
                    title="Editar en estudio"
                    onClick={() => onOpenStudio(safeIdx)}
                    className="h-8 px-2.5 rounded-lg bg-black/65 hover:bg-black/85 text-white text-[11px] font-medium inline-flex items-center gap-1 backdrop-blur-xs cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Estudio</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Eliminar esta foto"
                  title="Quitar esta foto"
                  onClick={() => handleRemoveImage(safeIdx)}
                  className="w-8 h-8 rounded-lg bg-black/65 hover:bg-rose-600 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Carousel navigation arrows & dots */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    onClick={() => setActiveIdx((prev) => (prev - 1 + images.length) % images.length)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer shadow-md z-10"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Siguiente foto"
                    onClick={() => setActiveIdx((prev) => (prev + 1) % images.length)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer shadow-md z-10"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 z-10">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`Ver foto ${i + 1}`}
                        onClick={() => setActiveIdx(i)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          i === safeIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-zinc-800/80">
              {busy ? (
                <>
                  <Loader2 className="w-9 h-9 text-teal-600 animate-spin mb-2" />
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Procesando fotografía...
                  </p>
                </>
              ) : imgError ? (
                <>
                  <Package className="w-9 h-9 text-zinc-400 mb-2" />
                  <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    No se pudo previsualizar esta imagen. Prueba copiar la foto directamente o subirla desde tu dispositivo.
                  </p>
                </>
              ) : (
                <>
                  <div className="w-14 h-14 rounded-2xl bg-teal-700/10 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400 flex items-center justify-center mb-3">
                    <ImagePlus className="w-7 h-7" />
                  </div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Previsualización en grande de tu producto
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs">
                    Sube fotos desde tu dispositivo, arrástralas aquí o pega una foto copiada de otra app o navegador.
                  </p>
                </>
              )}
            </div>
          )}

          {busy && activeUrl && (
            <div className="absolute inset-0 bg-black/45 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20">
              <Loader2 className="w-7 h-7 animate-spin mb-1.5" />
              <span className="text-xs font-semibold">Agregando foto...</span>
            </div>
          )}
        </div>

        {/* Thumbnails Strip */}
        {images.length > 0 && (
          <div className="px-3.5 py-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto bg-zinc-50/70 dark:bg-zinc-900/50">
            {images.map((img, i) => (
              <button
                key={`${img}-${i}`}
                type="button"
                aria-label={`Previsualizar foto ${i + 1}`}
                onClick={() => setActiveIdx(i)}
                className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                  i === safeIdx
                    ? 'border-teal-700 dark:border-teal-400 ring-2 ring-teal-600/20'
                    : 'border-zinc-200 dark:border-zinc-700 opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={safeUrl(img)}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
            {images.length < 8 && (
              <button
                type="button"
                aria-label="Agregar otra foto"
                onClick={() => fileInputRef.current?.click()}
                className="w-14 h-14 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-teal-600 flex flex-col items-center justify-center text-zinc-500 hover:text-teal-700 dark:hover:text-teal-400 shrink-0 cursor-pointer transition-colors"
              >
                <ImagePlus className="w-4 h-4" />
                <span className="text-[10px] font-medium mt-0.5">Más</span>
              </button>
            )}
          </div>
        )}

        {/* Live Product Info Footer Preview */}
        <div className="px-3.5 py-3 border-t border-zinc-100 dark:border-zinc-800 space-y-1">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1">
            {productName?.trim() || 'Nombre del artículo'}
          </p>
          {shortDescription?.trim() && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
              {shortDescription.trim()}
            </p>
          )}
          <div className="flex items-baseline gap-2 pt-0.5 font-price tabular-nums">
            <span className="text-base font-bold text-teal-700 dark:text-teal-400">
              {displayPrice !== null
                ? formatPrice(displayPrice, currency, usdExchangeRate)
                : '₡0'}
            </span>
            {hasSale && (
              <span className="text-xs text-zinc-400 line-through">
                {formatPrice(price!, currency, usdExchangeRate)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Upload & Copy-Paste Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy || images.length >= 8}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Upload className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          <span>Buscar en dispositivo</span>
        </button>

        <button
          type="button"
          disabled={busy || images.length >= 8}
          onClick={() => void handlePasteAction()}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border border-teal-700/40 dark:border-teal-500/40 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100/70 dark:hover:bg-teal-950/50 text-xs font-semibold text-teal-800 dark:text-teal-300 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
        >
          <ClipboardPaste className="w-4 h-4 shrink-0" />
          <span>Pegar foto</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          multiple
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              void handleFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
          className="hidden"
        />
      </div>

      {/* Dedicated Paste Zone (supports Ctrl+V, mobile long-press "Pegar", and pasted image links) */}
      <div
        className={`rounded-xl border transition-colors ${
          pasteHintActive
            ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30 ring-2 ring-teal-600/20'
            : 'border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/60 dark:bg-zinc-900/40'
        }`}
      >
        <input
          ref={pasteInputRef}
          type="text"
          value={pasteUrlBuffer}
          onChange={(e) => void handleManualUrlChange(e.target.value)}
          disabled={busy || images.length >= 8}
          placeholder="Pega aquí una foto copiada (Ctrl+V o mantén presionado → Pegar)"
          aria-label="Pegar foto copiada o enlace de imagen"
          className="w-full px-3.5 py-2.5 min-h-[40px] bg-transparent text-xs text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none"
        />
      </div>

      {/* Fullscreen Lightbox Preview for mobile & desktop detail inspection */}
      {fullscreenOpen && activeUrl && (
        <div
          onClick={() => setFullscreenOpen(false)}
          className="fixed inset-0 z-[70] bg-black/95 flex flex-col justify-between p-3 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 text-white">
            <div className="min-w-0">
              <p className="text-xs text-zinc-400 truncate">
                {activeStore?.name || 'Vista previa del producto'} · {safeIdx + 1}/{images.length}
              </p>
              <p className="text-sm font-bold truncate">
                {productName?.trim() || 'Artículo sin título'}
              </p>
            </div>
            <button
              type="button"
              aria-label="Cerrar vista ampliada"
              onClick={() => setFullscreenOpen(false)}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 min-h-0 flex items-center justify-center my-3"
          >
            <img
              src={activeUrl}
              alt={productName?.trim() || 'Vista previa ampliada'}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-full object-contain rounded-xl"
            />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Foto anterior"
                  onClick={() => setActiveIdx((prev) => (prev - 1 + images.length) % images.length)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Siguiente foto"
                  onClick={() => setActiveIdx((prev) => (prev + 1) % images.length)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 text-white border-t border-white/15 pt-3">
            <span className="font-price text-lg font-bold text-teal-400">
              {displayPrice !== null ? formatPrice(displayPrice, currency, usdExchangeRate) : '₡0'}
            </span>
            <button
              type="button"
              onClick={() => setFullscreenOpen(false)}
              className="px-4 py-2 rounded-xl bg-white text-zinc-900 text-xs font-semibold cursor-pointer"
            >
              Volver al editor
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
