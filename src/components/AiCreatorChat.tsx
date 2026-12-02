import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  FileText,
  ImagePlus,
  Lightbulb,
  Loader2,
  Maximize2,
  Send,
  ShieldAlert,
  Sparkles,
  Store as StoreIcon,
  Tag,
  X,
} from 'lucide-react';
import type { CurrencyCode, ProductCondition, Store } from '../types';
import { formatPrice, PRODUCT_CONDITION_LABELS, safeUrl } from '../utils/format';
import {
  extractImagesFromClipboardData,
  readImagesFromSystemClipboard,
  uploadImageFileOrBlob,
} from '../utils/imageClipboard';
import { checkProhibitedContent, PROHIBITED_CATEGORIES_NOTICE } from '../utils/moderation';

export interface StoreCreatorDraft {
  name: string;
  nicheCategory: string;
  description: string;
  whatsapp: string;
  physicalAddress: string;
  sinpePhone: string;
  sinpeName: string;
  deliveryEnabled: boolean;
  accentColor: string;
}

export interface ProductCreatorDraft {
  name: string;
  condition: ProductCondition;
  category: string;
  brand: string;
  shortDescription: string;
  description: string;
  price?: number;
  salePrice?: number;
  stock?: number;
  images: string[];
}

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
  nicheTip?: string;
  quickReplies?: string[];
  requestPhotoUpload?: boolean;
  blockedByPolicy?: boolean;
}

interface AiCreatorChatProps {
  flow: 'store' | 'product';
  activeStore?: Store | null;
  defaultEmail?: string;
  initialStoreDraft?: Partial<StoreCreatorDraft>;
  initialProductDraft?: Partial<ProductCreatorDraft>;
  externalProductImages?: string[];
  onExternalProductImagesChange?: (updater: (prev: string[]) => string[]) => void;
  onProductDraftSync?: (draft: ProductCreatorDraft) => void;
  onOpenFullPreview?: () => void;
  currency?: CurrencyCode;
  usdExchangeRate?: number;
  onSwitchToForm: (draft: StoreCreatorDraft | ProductCreatorDraft) => void;
  onSaveStore?: (draft: StoreCreatorDraft) => Promise<void>;
  onSaveProduct?: (draft: ProductCreatorDraft) => Promise<void>;
  submitLabel?: string;
}

const VALID_ACCENTS = new Set([
  '#0F766E',
  '#115E59',
  '#B45309',
  '#0369A1',
  '#4338CA',
  '#9F1239',
  '#18181B',
]);

export function AiCreatorChat({
  flow,
  activeStore,
  initialStoreDraft,
  initialProductDraft,
  externalProductImages,
  onExternalProductImagesChange,
  onProductDraftSync,
  onOpenFullPreview,
  currency = 'CRC',
  usdExchangeRate = 515,
  onSwitchToForm,
  onSaveStore,
  onSaveProduct,
  submitLabel,
}: AiCreatorChatProps) {
  const [storeDraft, setStoreDraft] = useState<StoreCreatorDraft>({
    name: initialStoreDraft?.name || '',
    nicheCategory: initialStoreDraft?.nicheCategory || '',
    description: initialStoreDraft?.description || '',
    whatsapp: initialStoreDraft?.whatsapp || '',
    physicalAddress: initialStoreDraft?.physicalAddress || '',
    sinpePhone: initialStoreDraft?.sinpePhone || '',
    sinpeName: initialStoreDraft?.sinpeName || '',
    deliveryEnabled: initialStoreDraft?.deliveryEnabled ?? true,
    accentColor: initialStoreDraft?.accentColor || '#0F766E',
  });

  const [productDraft, setProductDraft] = useState<ProductCreatorDraft>({
    name: initialProductDraft?.name || '',
    condition: initialProductDraft?.condition || 'nuevo',
    category: initialProductDraft?.category || activeStore?.nicheCategory || '',
    brand: initialProductDraft?.brand || activeStore?.name || '',
    shortDescription: initialProductDraft?.shortDescription || '',
    description: initialProductDraft?.description || '',
    price: initialProductDraft?.price,
    salePrice: initialProductDraft?.salePrice,
    stock: initialProductDraft?.stock,
    images: externalProductImages ?? initialProductDraft?.images ?? [],
  });

  const effectiveImages = externalProductImages ?? productDraft.images;

  const updateProductImages = (updater: (prev: string[]) => string[]) => {
    if (onExternalProductImagesChange) {
      onExternalProductImagesChange(updater);
    }
    setProductDraft((prev) => ({
      ...prev,
      images: updater(prev.images),
    }));
  };

  useEffect(() => {
    if (!externalProductImages) return;
    setProductDraft((prev) => {
      if (
        prev.images.length === externalProductImages.length &&
        prev.images.every((u, idx) => u === externalProductImages[idx])
      ) {
        return prev;
      }
      return { ...prev, images: externalProductImages };
    });
  }, [externalProductImages]);

  useEffect(() => {
    if (flow === 'product' && onProductDraftSync) {
      onProductDraftSync({ ...productDraft, images: effectiveImages });
    }
  }, [flow, productDraft, effectiveImages, onProductDraftSync]);

  const [messages, setMessages] = useState<ChatTurn[]>(() => {
    if (flow === 'store') {
      return [
        {
          role: 'model',
          text: '¡Hola! Te voy a guiar paso a paso para abrir tu tienda en Kora Mercado y darte ideas para destacar en tu nicho.\n\nPara comenzar: ¿qué tipo de productos o servicios vas a vender?',
          quickReplies: [
            'Ropa y calzado',
            'Belleza y perfumes',
            'Tecnología y accesorios',
            'Comida o repostería',
            'Hogar y decoración',
            'Servicios profesionales',
          ],
        },
      ];
    }
    return [
      {
        role: 'model',
        text: `¡Hola! Vamos a publicar un artículo en ${activeStore?.name || 'tu tienda'}${
          activeStore?.nicheCategory ? ` (${activeStore.nicheCategory})` : ''
        }.\n\nCuéntame: ¿qué producto o servicio quieres publicar hoy?`,
        quickReplies: [
          'Producto nuevo',
          'Artículo usado en buen estado',
          'Un servicio profesional',
        ],
      },
    ];
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [previewImgIdx, setPreviewImgIdx] = useState(0);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [progress, setProgress] = useState(15);
  const [stepLabel, setStepLabel] = useState(
    flow === 'store' ? 'Paso 1 · Tu nicho comercial' : 'Paso 1 · Qué vas a publicar'
  );
  const [readyToSave, setReadyToSave] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [lastFailedInput, setLastFailedInput] = useState<string | null>(null);
  const [policyWarning, setPolicyWarning] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading, readyToSave, effectiveImages.length]);

  useEffect(() => {
    if (effectiveImages.length === 0) {
      setPreviewImgIdx(0);
    } else if (previewImgIdx >= effectiveImages.length) {
      setPreviewImgIdx(effectiveImages.length - 1);
    }
  }, [effectiveImages.length, previewImgIdx]);

  const currentDraft =
    flow === 'store' ? storeDraft : { ...productDraft, images: effectiveImages };

  const isStoreCoreReady =
    storeDraft.name.trim().length >= 2 &&
    storeDraft.nicheCategory.trim().length >= 2 &&
    storeDraft.whatsapp.trim().length >= 6;

  const isProductCoreReady =
    productDraft.name.trim().length >= 2 &&
    typeof productDraft.price === 'number' &&
    productDraft.price >= 0 &&
    typeof productDraft.stock === 'number' &&
    productDraft.stock >= 0;

  const showPreviewCard =
    !policyWarning && (readyToSave || (flow === 'store' ? isStoreCoreReady : isProductCoreReady));

  const mergeServerDraft = (raw: Record<string, unknown> | undefined) => {
    if (!raw || typeof raw !== 'object') return;

    if (flow === 'store') {
      setStoreDraft((prev) => {
        const next = { ...prev };
        if (typeof raw.name === 'string' && raw.name.trim()) next.name = raw.name.trim().slice(0, 80);
        if (typeof raw.nicheCategory === 'string' && raw.nicheCategory.trim()) {
          next.nicheCategory = raw.nicheCategory.trim().slice(0, 80);
        }
        if (typeof raw.description === 'string' && raw.description.trim()) {
          next.description = raw.description.trim().slice(0, 500);
        }
        if (typeof raw.whatsapp === 'string' && raw.whatsapp.trim()) {
          next.whatsapp = raw.whatsapp.trim().slice(0, 40);
          if (!next.sinpePhone) next.sinpePhone = next.whatsapp;
        }
        if (typeof raw.physicalAddress === 'string' && raw.physicalAddress.trim()) {
          next.physicalAddress = raw.physicalAddress.trim().slice(0, 200);
        }
        if (typeof raw.sinpePhone === 'string' && raw.sinpePhone.trim()) {
          next.sinpePhone = raw.sinpePhone.trim().slice(0, 30);
        }
        if (typeof raw.sinpeName === 'string' && raw.sinpeName.trim()) {
          next.sinpeName = raw.sinpeName.trim().slice(0, 100);
        }
        if (typeof raw.deliveryEnabled === 'boolean') {
          next.deliveryEnabled = raw.deliveryEnabled;
        }
        if (typeof raw.accentColor === 'string' && VALID_ACCENTS.has(raw.accentColor.trim())) {
          next.accentColor = raw.accentColor.trim();
        }
        return next;
      });
    } else {
      setProductDraft((prev) => {
        const next = { ...prev };
        if (typeof raw.name === 'string' && raw.name.trim()) next.name = raw.name.trim().slice(0, 120);
        if (
          raw.condition === 'nuevo' ||
          raw.condition === 'usado' ||
          raw.condition === 'servicio'
        ) {
          next.condition = raw.condition;
        }
        if (typeof raw.category === 'string' && raw.category.trim()) {
          next.category = raw.category.trim().slice(0, 80);
        }
        if (typeof raw.brand === 'string' && raw.brand.trim()) {
          next.brand = raw.brand.trim().slice(0, 80);
        }
        if (typeof raw.shortDescription === 'string' && raw.shortDescription.trim()) {
          next.shortDescription = raw.shortDescription.trim().slice(0, 200);
        }
        if (typeof raw.description === 'string' && raw.description.trim()) {
          next.description = raw.description.trim().slice(0, 1500);
        }
        if (typeof raw.price === 'number' && Number.isFinite(raw.price) && raw.price >= 0) {
          next.price = raw.price;
        }
        if (typeof raw.salePrice === 'number' && Number.isFinite(raw.salePrice) && raw.salePrice >= 0) {
          next.salePrice = raw.salePrice;
        }
        if (typeof raw.stock === 'number' && Number.isFinite(raw.stock) && raw.stock >= 0) {
          next.stock = Math.floor(raw.stock);
        }
        return next;
      });
    }
  };

  const sendMessageToAi = async (textToSend: string, isRetry = false) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const mod = checkProhibitedContent([trimmed]);
    if (!mod.allowed) {
      setPolicyWarning(mod.message || 'Categoría no permitida por políticas de Kora Mercado.');
      if (!isRetry) {
        setMessages((prev) => [
          ...prev,
          { role: 'user', text: trimmed },
          {
            role: 'model',
            text:
              mod.message ||
              'Este tipo de producto o servicio no está permitido en Kora Mercado. Cuéntame si deseas ofrecer otro artículo permitido.',
            blockedByPolicy: true,
          },
        ]);
        setInput('');
      }
      return;
    }

    setPolicyWarning(null);
    setApiError(null);
    setLastFailedInput(null);

    const historyBefore = isRetry ? messages.slice(0, -1) : messages;
    if (!isRetry) {
      setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
      setInput('');
    }
    setLoading(true);

    try {
      const res = await fetch('/api/ai/creator-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flow,
          history: historyBefore.map((m) => ({ role: m.role, text: m.text })),
          userMessage: trimmed,
          draft: currentDraft,
          storeContext: activeStore
            ? {
                name: activeStore.name,
                nicheCategory: activeStore.nicheCategory,
                physicalAddress: activeStore.physicalAddress,
              }
            : null,
          uploadedImagesCount: effectiveImages.length,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo consultar al asistente.');
      }

      if (data.blockedByPolicy) {
        setPolicyWarning(data.reply || 'Artículo o giro restringido por políticas.');
      }

      mergeServerDraft(data.updatedDraft);

      if (typeof data.progressPercent === 'number') {
        setProgress(Math.min(100, Math.max(15, Math.round(data.progressPercent))));
      }
      if (typeof data.currentStepLabel === 'string' && data.currentStepLabel.trim()) {
        setStepLabel(data.currentStepLabel.trim());
      }
      if (typeof data.readyToSave === 'boolean') {
        setReadyToSave(data.readyToSave);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: String(data.reply || '¡Perfecto! Sigamos con el siguiente detalle.'),
          nicheTip: typeof data.nicheTip === 'string' ? data.nicheTip.trim() : '',
          quickReplies: Array.isArray(data.quickReplies)
            ? data.quickReplies.filter((x: unknown): x is string => typeof x === 'string' && Boolean(x.trim())).slice(0, 4)
            : [],
          requestPhotoUpload: Boolean(data.requestPhotoUpload),
          blockedByPolicy: Boolean(data.blockedByPolicy),
        },
      ]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Hubo un problema de conexión con la IA.';
      setApiError(msg);
      setLastFailedInput(trimmed);
    } finally {
      setLoading(false);
    }
  };

  const notifyFirstPhotoAdded = (prevCount: number, addedCount: number) => {
    if (prevCount === 0 && addedCount > 0 && !readyToSave) {
      void sendMessageToAi(
        addedCount > 1
          ? `Ya subí ${addedCount} fotos reales de mi producto.`
          : 'Ya subí la foto real de mi producto.'
      );
    }
  };

  const handlePhotoUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)
    );
    if (files.length === 0) return;

    const prevCount = effectiveImages.length;
    const available = Math.max(0, 8 - prevCount);
    if (available === 0) {
      setPasteFeedback('Ya alcanzaste el máximo de 8 fotos.');
      return;
    }

    setUploadingPhoto(true);
    setApiError(null);
    setPasteFeedback(null);
    try {
      const uploaded: string[] = [];
      for (const f of files.slice(0, available)) {
        const url = await uploadImageFileOrBlob(f, f.name);
        uploaded.push(url);
      }
      if (uploaded.length > 0) {
        updateProductImages((prev) => [...prev, ...uploaded].slice(0, 8));
        setPreviewImgIdx(prevCount);
        notifyFirstPhotoAdded(prevCount, uploaded.length);
      }
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Error subiendo la fotografía.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePasteFromButton = async () => {
    if (flow !== 'product' || uploadingPhoto) return;
    const prevCount = effectiveImages.length;
    if (prevCount >= 8) {
      setPasteFeedback('Ya alcanzaste el máximo de 8 fotos.');
      return;
    }
    setUploadingPhoto(true);
    setApiError(null);
    setPasteFeedback(null);
    try {
      const res = await readImagesFromSystemClipboard();
      if (res.urls.length > 0) {
        updateProductImages((prev) => [...prev, ...res.urls].slice(0, 8));
        setPreviewImgIdx(prevCount);
        notifyFirstPhotoAdded(prevCount, res.urls.length);
        return;
      }
      if (res.needsManualPaste) {
        setPasteFeedback(
          'Toca el campo de texto abajo y pega la foto (Ctrl+V o mantén presionado → Pegar).'
        );
        return;
      }
      if (res.error) {
        setPasteFeedback(res.error);
      }
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'No se pudo pegar la foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleChatPaste = async (e: React.ClipboardEvent) => {
    if (flow !== 'product' || uploadingPhoto) return;
    const dt = e.clipboardData;
    if (!dt) return;
    const hasImgFile = Array.from(dt.items || []).some(
      (it) => it.kind === 'file' && it.type.startsWith('image/')
    );
    const plain = (dt.getData('text/plain') || '').trim();
    const html = dt.getData('text/html') || '';
    const looksLikeImg =
      hasImgFile || html.includes('<img') || /^(https?:\/\/|data:image\/)/i.test(plain);
    if (!looksLikeImg) return;

    e.preventDefault();
    const prevCount = effectiveImages.length;
    if (prevCount >= 8) {
      setPasteFeedback('Ya alcanzaste el máximo de 8 fotos.');
      return;
    }
    setUploadingPhoto(true);
    setApiError(null);
    setPasteFeedback(null);
    try {
      const { urls, errors } = await extractImagesFromClipboardData(dt);
      if (urls.length > 0) {
        updateProductImages((prev) => [...prev, ...urls].slice(0, 8));
        setPreviewImgIdx(prevCount);
        notifyFirstPhotoAdded(prevCount, urls.length);
      } else if (errors[0]) {
        setApiError(errors[0]);
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleConfirmSave = async () => {
    if (saving) return;
    if (flow === 'store' && onSaveStore) {
      const finalCheck = checkProhibitedContent([
        storeDraft.name,
        storeDraft.nicheCategory,
        storeDraft.description,
      ]);
      if (!finalCheck.allowed) {
        setPolicyWarning(finalCheck.message || 'Contenido restringido.');
        return;
      }
      setSaving(true);
      try {
        await onSaveStore(storeDraft);
      } finally {
        setSaving(false);
      }
    } else if (flow === 'product' && onSaveProduct) {
      if (effectiveImages.length === 0) {
        setApiError('Sube o pega al menos una foto real de tu producto antes de publicarlo.');
        return;
      }
      const finalCheck = checkProhibitedContent([
        productDraft.name,
        productDraft.category,
        productDraft.shortDescription,
        productDraft.description,
        productDraft.brand,
      ]);
      if (!finalCheck.allowed) {
        setPolicyWarning(finalCheck.message || 'Artículo restringido.');
        return;
      }
      setSaving(true);
      try {
        await onSaveProduct({ ...productDraft, images: effectiveImages });
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0" onPaste={handleChatPaste}>
      {/* Progress & Switcher Bar */}
      <div className="px-4 sm:px-5 py-2.5 bg-zinc-50 dark:bg-zinc-900/70 border-b border-zinc-200 dark:border-zinc-800 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{stepLabel}</span>
          </span>
          <button
            type="button"
            onClick={() => onSwitchToForm(currentDraft)}
            className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 font-medium cursor-pointer"
          >
            <FileText className="w-3 h-3" />
            <span>Usar formulario</span>
          </button>
        </div>
        <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-teal-700 dark:bg-teal-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Prohibited notice */}
      <div className="px-4 sm:px-5 pt-2.5 shrink-0">
        {policyWarning ? (
          <div className="p-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-[11px] text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <p className="font-medium leading-relaxed">{policyWarning}</p>
          </div>
        ) : (
          <div className="px-3 py-2 rounded-xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/60 dark:bg-amber-950/20 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="line-clamp-2">{PROHIBITED_CATEGORIES_NOTICE}</p>
          </div>
        )}
      </div>

      {/* Chat Thread */}
      <div className="flex-1 overflow-y-auto px-2.5 sm:px-5 py-3.5 sm:py-4 space-y-4 min-h-[260px]">
        {messages.map((msg, idx) => {
          const isLastAi = msg.role === 'model' && idx === messages.length - 1;
          return (
            <div
              key={idx}
              className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-teal-700 text-white rounded-br-sm'
                    : msg.blockedByPolicy
                    ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100 rounded-bl-sm'
                    : 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-800 dark:text-zinc-100 rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>

              {/* Niche Suggestion Card */}
              {msg.role === 'model' && msg.nicheTip && (
                <div className="max-w-[90%] px-3.5 py-2.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/60 text-xs text-teal-950 dark:text-teal-100 flex items-start gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block text-[11px] text-teal-800 dark:text-teal-300">
                      Sugerencia para mejorar tu nicho
                    </span>
                    <p className="leading-relaxed mt-0.5">{msg.nicheTip}</p>
                  </div>
                </div>
              )}

              {/* Inline Photo Upload & Paste Actions inside chat if AI requested it */}
              {flow === 'product' && isLastAi && msg.requestPhotoUpload && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-dashed border-teal-600/50 bg-teal-50/60 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300 text-xs font-semibold cursor-pointer hover:bg-teal-100/60 dark:hover:bg-teal-950/50 transition-colors">
                    {uploadingPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    <span>
                      {uploadingPhoto
                        ? 'Subiendo foto...'
                        : effectiveImages.length > 0
                        ? 'Agregar otra foto'
                        : 'Buscar en dispositivo'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/*"
                      multiple
                      disabled={uploadingPhoto}
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          void handlePhotoUploadFiles(e.target.files);
                          e.target.value = '';
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => void handlePasteFromButton()}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-teal-700/40 bg-white dark:bg-zinc-900 hover:bg-teal-50 dark:hover:bg-teal-950/30 text-teal-800 dark:text-teal-300 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <ClipboardPaste className="w-4 h-4" />
                    <span>Pegar foto</span>
                  </button>
                </div>
              )}

              {/* Quick Reply Chips on the active last AI message */}
              {isLastAi && !loading && msg.quickReplies && msg.quickReplies.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-w-[95%]">
                  {msg.quickReplies.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => void sendMessageToAi(qr)}
                      className="px-3 py-1.5 rounded-lg border border-teal-700/25 dark:border-teal-500/30 bg-white dark:bg-zinc-900 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-medium text-teal-800 dark:text-teal-300 transition-colors cursor-pointer"
                    >
                      {qr}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 px-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
            <span>Pensando en tu siguiente paso y mejoras para tu nicho...</span>
          </div>
        )}

        {apiError && (
          <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 space-y-2">
            <p>{apiError}</p>
            <div className="flex flex-wrap gap-2">
              {lastFailedInput && (
                <button
                  type="button"
                  onClick={() => void sendMessageToAi(lastFailedInput, true)}
                  className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-semibold cursor-pointer"
                >
                  Reintentar
                </button>
              )}
              <button
                type="button"
                onClick={() => onSwitchToForm(currentDraft)}
                className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 font-semibold cursor-pointer"
              >
                Completar en formulario
              </button>
            </div>
          </div>
        )}

        {/* Live Draft Summary & Save Card */}
        {showPreviewCard && (
          <div className="p-4 rounded-2xl border-2 border-teal-600/40 bg-teal-50/40 dark:bg-teal-950/20 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-teal-800 dark:text-teal-300">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>
                  {flow === 'store' ? 'Borrador de tu nueva tienda' : 'Vista previa de tu publicación'}
                </span>
              </div>
              {flow === 'store' && (
                <span
                  className="w-4 h-4 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: storeDraft.accentColor }}
                />
              )}
            </div>

            {flow === 'store' ? (
              <div className="text-xs space-y-1.5 text-zinc-700 dark:text-zinc-300">
                <p className="font-bold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <StoreIcon className="w-4 h-4 text-teal-600" />
                  <span>{storeDraft.name}</span>
                </p>
                <p>
                  <strong className="text-zinc-900 dark:text-zinc-100">Giro:</strong>{' '}
                  {storeDraft.nicheCategory}
                  {storeDraft.physicalAddress ? ` · ${storeDraft.physicalAddress}` : ''}
                </p>
                <p>
                  <strong className="text-zinc-900 dark:text-zinc-100">WhatsApp / SINPE:</strong>{' '}
                  {storeDraft.whatsapp}
                  {storeDraft.deliveryEnabled ? ' · Envíos a domicilio' : ' · Retiro local'}
                </p>
                {storeDraft.description && (
                  <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {storeDraft.description}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                {effectiveImages.length > 0 ? (
                  <div className="relative aspect-[4/5] sm:aspect-[4/3] w-full bg-zinc-100 dark:bg-zinc-950">
                    <img
                      src={safeUrl(effectiveImages[previewImgIdx] || effectiveImages[0])}
                      alt={productDraft.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {effectiveImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label="Foto anterior"
                          onClick={() =>
                            setPreviewImgIdx(
                              (prev) => (prev - 1 + effectiveImages.length) % effectiveImages.length
                            )
                          }
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Siguiente foto"
                          onClick={() =>
                            setPreviewImgIdx((prev) => (prev + 1) % effectiveImages.length)
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/65 text-white text-[11px] font-mono-num tabular-nums">
                          {previewImgIdx + 1}/{effectiveImages.length}
                        </span>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="aspect-[16/9] w-full border-b border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-center text-zinc-400 p-4 text-center">
                    <ImagePlus className="w-7 h-7 mb-1.5" />
                    <span className="text-xs">Sube o pega una foto para ver la vista previa en grande</span>
                  </div>
                )}

                <div className="p-3 space-y-1 text-xs text-zinc-700 dark:text-zinc-300">
                  <p className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                    {productDraft.name}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400">
                      <Tag className="w-3 h-3" />
                      {productDraft.category || 'General'} ({PRODUCT_CONDITION_LABELS[productDraft.condition] || productDraft.condition})
                    </span>
                    <span>·</span>
                    <span className="font-price font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                      {formatPrice(Number(productDraft.price || 0), currency, usdExchangeRate)}
                    </span>
                    <span>·</span>
                    <span>{productDraft.stock ?? 1} disp.</span>
                  </p>
                  {productDraft.description && (
                    <p className="text-zinc-600 dark:text-zinc-400 line-clamp-2">
                      {productDraft.description}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmSave}
                className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                {saving
                  ? 'Guardando...'
                  : submitLabel ||
                    (flow === 'store' ? 'Crear tienda ahora' : 'Publicar artículo ahora')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onSwitchToForm(currentDraft)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Ajustar detalles
              </button>
            </div>
          </div>
        )}

        {/* Mobile inline large 4:5 live preview whenever photos are uploaded before full draft is ready */}
        {flow === 'product' && !showPreviewCard && effectiveImages.length > 0 && (
          <div className="lg:hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm">
            <div className="px-3 py-2 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                  Vista previa ({previewImgIdx + 1}/{effectiveImages.length})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onOpenFullPreview && (
                  <button
                    type="button"
                    onClick={onOpenFullPreview}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-semibold cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Ampliar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    updateProductImages((prev) => prev.filter((_, idx) => idx !== previewImgIdx))
                  }
                  className="text-rose-600 dark:text-rose-400 font-medium hover:underline cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            </div>
            <div
              onClick={() => onOpenFullPreview?.()}
              className="relative aspect-[4/5] min-h-[300px] w-full bg-zinc-100 dark:bg-zinc-950 cursor-pointer"
            >
              <img
                src={safeUrl(effectiveImages[previewImgIdx] || effectiveImages[0])}
                alt="Vista previa del producto"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {effectiveImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewImgIdx(
                        (prev) => (prev - 1 + effectiveImages.length) % effectiveImages.length
                      );
                    }}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Siguiente foto"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewImgIdx((prev) => (prev + 1) % effectiveImages.length);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            <div className="px-3.5 py-2.5 border-t border-zinc-100 dark:border-zinc-800 space-y-0.5">
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {productDraft.name.trim() || 'Tu artículo en publicación'}
              </p>
              <p className="text-xs font-price font-bold text-teal-700 dark:text-teal-400">
                {typeof productDraft.price === 'number'
                  ? formatPrice(productDraft.price, currency, usdExchangeRate)
                  : activeStore?.name || 'Vista previa en vivo'}
              </p>
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Product Uploaded Thumbnails Strip */}
      {flow === 'product' && effectiveImages.length > 0 && (
        <div className="px-4 sm:px-5 py-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto shrink-0">
          {effectiveImages.map((img, i) => (
            <div
              key={`${img}-${i}`}
              onClick={() => setPreviewImgIdx(i)}
              className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                i === previewImgIdx
                  ? 'border-teal-700 dark:border-teal-400'
                  : 'border-zinc-200 dark:border-zinc-700 opacity-75'
              }`}
            >
              <img src={safeUrl(img)} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              <button
                type="button"
                aria-label="Quitar foto"
                onClick={(e) => {
                  e.stopPropagation();
                  updateProductImages((prev) => prev.filter((_, idx) => idx !== i));
                }}
                className="absolute top-0.5 right-0.5 w-4 h-4 rounded bg-black/75 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {pasteFeedback && (
        <div className="px-4 py-1.5 bg-teal-50 dark:bg-teal-950/30 border-t border-teal-200/60 dark:border-teal-800/50 text-[11px] text-teal-800 dark:text-teal-200 shrink-0">
          {pasteFeedback}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessageToAi(input);
        }}
        className="p-3 sm:p-4 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#16181A] flex items-center gap-2 shrink-0"
      >
        {flow === 'product' && (
          <>
            <label
              title="Buscar foto en dispositivo"
              className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-teal-700 dark:text-teal-400 cursor-pointer shrink-0"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImagePlus className="w-4 h-4" />
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                multiple
                disabled={uploadingPhoto}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    void handlePhotoUploadFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />
            </label>
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => void handlePasteFromButton()}
              title="Pegar foto copiada"
              aria-label="Pegar foto copiada"
              className="w-10 h-10 rounded-xl border border-teal-700/30 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100 dark:hover:bg-teal-950/50 flex items-center justify-center text-teal-700 dark:text-teal-400 cursor-pointer shrink-0"
            >
              <ClipboardPaste className="w-4 h-4" />
            </button>
          </>
        )}

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder={
            flow === 'product'
              ? 'Responde aquí o pega una foto (Ctrl+V)...'
              : 'Escribe tu respuesta aquí...'
          }
          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Enviar respuesta"
          className="w-10 h-10 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
