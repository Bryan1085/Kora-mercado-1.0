import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Eye, Megaphone, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product, ProductCondition, Store } from '../types';
import { extractClipboardImageFiles, uploadImageFileOrBlob } from '../utils/imageClipboard';
import { checkProhibitedContent, PROHIBITED_CATEGORIES_NOTICE } from '../utils/moderation';
import { AiCreatorChat, type ProductCreatorDraft } from './AiCreatorChat';
import { PhotoStudioModal } from './PhotoStudioModal';
import { ProductPhotoPreview } from './ProductPhotoPreview';

interface ProductEditorModalProps {
  product: Partial<Product> | null;
  activeStore?: Store | null;
  onClose: () => void;
}

export function ProductEditorModal({ product, activeStore, onClose }: ProductEditorModalProps) {
  const { saveProduct, pushToast, adSettings, createStoreAd, currency, config } = useStore();

  const [draft, setDraft] = useState<Partial<Product> | null>(product);
  const [priceText, setPriceText] = useState('');
  const [stockText, setStockText] = useState('');
  const [salePriceText, setSalePriceText] = useState('');
  const [showAdvancedProd, setShowAdvancedProd] = useState(false);
  const [promoteAsAd, setPromoteAsAd] = useState(false);
  const [adPlanId, setAdPlanId] = useState<string>(adSettings.plans[0]?.id || '');
  const [adPaymentMethod, setAdPaymentMethod] = useState<'sinpe' | 'transfer' | 'card'>('sinpe');
  const [adPaymentReference, setAdPaymentReference] = useState('');
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTargetIdx, setStudioTargetIdx] = useState<number | null>(null);
  const [aiCopyLoading, setAiCopyLoading] = useState(false);
  const [creationMode, setCreationMode] = useState<'ai' | 'form'>(product?.id ? 'form' : 'ai');
  const [mobileAiTab, setMobileAiTab] = useState<'chat' | 'preview'>('chat');
  const [aiPreviewDraft, setAiPreviewDraft] = useState<ProductCreatorDraft | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(product);
    setCreationMode(product?.id ? 'form' : 'ai');
    setMobileAiTab('chat');
    setAiPreviewDraft(null);
    if (product?.id) {
      setPriceText(product.price !== undefined && product.price !== null ? String(product.price) : '');
      setStockText(product.stock !== undefined && product.stock !== null ? String(product.stock) : '');
      setSalePriceText(product.salePrice && product.salePrice > 0 ? String(product.salePrice) : '');
    } else {
      setPriceText(product?.price && product.price > 0 ? String(product.price) : '');
      setStockText(product?.stock && product.stock > 0 ? String(product.stock) : '');
      setSalePriceText(product?.salePrice && product.salePrice > 0 ? String(product.salePrice) : '');
    }
    setShowAdvancedProd(false);
    setPromoteAsAd(false);
    setAdPlanId(adSettings.plans[0]?.id || '');
    setAdPaymentMethod('sinpe');
    setAdPaymentReference('');
  }, [product, adSettings.plans]);

  const handleImagesUpdate = useCallback((updater: (prev: string[]) => string[]) => {
    setDraft((prev) => (prev ? { ...prev, images: updater(prev.images || []).slice(0, 8) } : prev));
  }, []);

  const handleProductDraftSync = useCallback((synced: ProductCreatorDraft) => {
    setAiPreviewDraft(synced);
  }, []);

  if (!draft) return null;

  const applyAiProductDraft = (aiDraft: ProductCreatorDraft) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            name: aiDraft.name || prev.name,
            condition: aiDraft.condition || prev.condition || 'nuevo',
            category: aiDraft.category || prev.category,
            brand: aiDraft.brand || prev.brand,
            shortDescription: aiDraft.shortDescription || prev.shortDescription,
            description: aiDraft.description || prev.description,
            images: aiDraft.images.length > 0 ? aiDraft.images : prev.images,
          }
        : prev
    );
    if (typeof aiDraft.price === 'number' && aiDraft.price >= 0) {
      setPriceText(String(aiDraft.price));
    }
    if (typeof aiDraft.stock === 'number' && aiDraft.stock >= 0) {
      setStockText(String(aiDraft.stock));
    }
    if (typeof aiDraft.salePrice === 'number' && aiDraft.salePrice > 0) {
      setSalePriceText(String(aiDraft.salePrice));
    }
  };

  const sanitizeDecimalInput = (raw: string) =>
    raw.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

  const sanitizeIntegerInput = (raw: string) => raw.replace(/\D/g, '');

  const moderationCheck = checkProhibitedContent([
    draft.name,
    draft.shortDescription,
    draft.description,
    draft.category,
    draft.brand,
  ]);

  const handleGlobalImageFilePaste = async (e: React.ClipboardEvent) => {
    const files = extractClipboardImageFiles(e.clipboardData);
    if (files.length === 0) return;

    // Only intercept global paste if clipboard contains binary image files
    e.preventDefault();
    const currentLen = (draft.images || []).length;
    if (currentLen >= 8) {
      pushToast('info', 'Ya alcanzaste el máximo de 8 fotos por artículo.');
      return;
    }

    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, 8 - currentLen)) {
        const url = await uploadImageFileOrBlob(file, file.name);
        uploaded.push(url);
      }
      if (uploaded.length > 0) {
        handleImagesUpdate((prev) => [...prev, ...uploaded]);
        pushToast(
          'success',
          uploaded.length > 1 ? `${uploaded.length} fotos pegadas.` : 'Foto pegada en la vista previa.'
        );
      }
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo pegar la foto.');
    }
  };

  const handleAiProductCopy = async () => {
    if (!draft.name) {
      pushToast('info', 'Escribe el nombre del producto primero.');
      return;
    }
    setAiCopyLoading(true);
    try {
      const res = await fetch('/api/ai/seller-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'product_copy',
          payload: {
            name: draft.name,
            category: draft.category,
            brand: draft.brand,
            priceCrc: draft.price,
            notes: draft.shortDescription || draft.description,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error generando descripción.');
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              name: data.suggestedTitle || prev.name,
              shortDescription: data.shortDescription || prev.shortDescription,
              description: data.description || prev.description,
              category: data.suggestedCategory || prev.category,
            }
          : prev
      );
      pushToast('success', 'Descripción generada.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Error generando texto.');
    } finally {
      setAiCopyLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || saving) return;

    if (!moderationCheck.allowed) {
      pushToast('error', moderationCheck.message || 'Artículo no permitido en Kora Mercado.');
      return;
    }

    if ((draft.images || []).length === 0) {
      pushToast('error', 'Agrega o pega al menos una foto real de tu artículo o servicio.');
      return;
    }

    const parsedPrice = Number(priceText);
    if (!priceText.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      pushToast('error', 'Ingresa un precio válido.');
      return;
    }

    const parsedStock = Number(stockText);
    if (!stockText.trim() || !Number.isFinite(parsedStock) || parsedStock < 0) {
      pushToast('error', 'Ingresa la cantidad disponible.');
      return;
    }

    const parsedSalePrice = salePriceText.trim() ? Number(salePriceText) : 0;
    if (salePriceText.trim() && (!Number.isFinite(parsedSalePrice) || parsedSalePrice < 0)) {
      pushToast('error', 'Ingresa un precio de oferta válido.');
      return;
    }

    const payload: Partial<Product> = {
      ...draft,
      price: parsedPrice,
      stock: Math.max(0, Math.floor(parsedStock)),
      salePrice: parsedSalePrice,
    };

    setSaving(true);
    try {
      const savedId = await saveProduct(payload);
      if (promoteAsAd && savedId) {
        const plan = adSettings.plans.find((p) => p.id === adPlanId) || adSettings.plans[0];
        if (plan) {
          await createStoreAd({
            storeId: activeStore?.id || draft.storeId || 'app-promo',
            productId: savedId,
            planId: plan.id,
            title: draft.name || 'Anuncio',
            subtitle: draft.description || 'Publicación destacada',
            ctaLabel: 'Ver artículo',
            imageUrl: draft.images?.[0] || '',
            paymentMethod: adPaymentMethod,
            paymentReference: adPaymentReference,
          });
          pushToast('success', '¡Artículo publicado y solicitud de anuncio enviada con éxito!');
        }
      }
      onClose();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo guardar el artículo.');
    } finally {
      setSaving(false);
    }
  };

  const parsedFormPrice = priceText.trim() ? Number(priceText) : undefined;
  const parsedFormSalePrice = salePriceText.trim() ? Number(salePriceText) : undefined;
  const parsedFormStock = stockText.trim() ? Number(stockText) : undefined;
  const currentImages = draft.images || [];

  return (
    <>
      <div
        onClick={onClose}
        onPaste={handleGlobalImageFilePaste}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-1.5 sm:p-4 flex items-center justify-center"
      >
        {!draft.id && creationMode === 'ai' ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-[96vh] sm:h-[90vh] sm:max-h-[820px] bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    Publicar artículo con asistente IA
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    Previsualiza tus fotos en grande, pega imágenes copiadas o sube desde tu dispositivo.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex lg:hidden items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setMobileAiTab('chat')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      mobileAiTab === 'chat'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileAiTab('preview')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      mobileAiTab === 'preview'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Previa ({currentImages.length})</span>
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar editor"
                  onClick={onClose}
                  className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Large Live Product Preview Column (Always visible on desktop, full-screenable on mobile) */}
              <div
                className={`${
                  mobileAiTab === 'preview' ? 'flex' : 'hidden lg:flex'
                } lg:col-span-5 flex-col overflow-y-auto p-2.5 sm:p-5 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/30 justify-between gap-3`}
              >
                <ProductPhotoPreview
                  images={currentImages}
                  onChangeImages={handleImagesUpdate}
                  productName={aiPreviewDraft?.name ?? draft.name}
                  shortDescription={aiPreviewDraft?.shortDescription ?? draft.shortDescription}
                  category={aiPreviewDraft?.category ?? draft.category}
                  condition={aiPreviewDraft?.condition ?? draft.condition ?? 'nuevo'}
                  price={aiPreviewDraft?.price ?? parsedFormPrice}
                  salePrice={aiPreviewDraft?.salePrice ?? parsedFormSalePrice}
                  stock={aiPreviewDraft?.stock ?? parsedFormStock}
                  activeStore={activeStore}
                  currency={currency}
                  usdExchangeRate={config.usdExchangeRate}
                  onOpenStudio={(idx) => {
                    setStudioTargetIdx(idx);
                    setStudioOpen(true);
                  }}
                  onNotify={pushToast}
                />

                <button
                  type="button"
                  onClick={() => setMobileAiTab('chat')}
                  className="lg:hidden w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  Continuar conversando con IA →
                </button>
              </div>

              {/* Conversational AI Creator */}
              <div
                className={`${
                  mobileAiTab === 'chat' ? 'flex' : 'hidden lg:flex'
                } lg:col-span-7 flex-col min-h-0`}
              >
                <AiCreatorChat
                  flow="product"
                  activeStore={activeStore}
                  externalProductImages={currentImages}
                  onExternalProductImagesChange={handleImagesUpdate}
                  onProductDraftSync={handleProductDraftSync}
                  onOpenFullPreview={() => setMobileAiTab('preview')}
                  currency={currency}
                  usdExchangeRate={config.usdExchangeRate}
                  initialProductDraft={{
                    name: draft.name || '',
                    condition: draft.condition || 'nuevo',
                    category: draft.category || activeStore?.nicheCategory || '',
                    brand: draft.brand || activeStore?.name || '',
                    shortDescription: draft.shortDescription || '',
                    description: draft.description || '',
                    price: parsedFormPrice,
                    salePrice: parsedFormSalePrice,
                    stock: parsedFormStock,
                    images: currentImages,
                  }}
                  onSwitchToForm={(aiDraft) => {
                    applyAiProductDraft(aiDraft as ProductCreatorDraft);
                    setCreationMode('form');
                  }}
                  onSaveProduct={async (aiDraft) => {
                    const payload: Partial<Product> = {
                      ...draft,
                      name: aiDraft.name.trim(),
                      condition: aiDraft.condition || 'nuevo',
                      category: aiDraft.category.trim() || activeStore?.nicheCategory || 'General',
                      brand: aiDraft.brand.trim() || activeStore?.name || '',
                      shortDescription:
                        aiDraft.shortDescription.trim() || aiDraft.description.trim().slice(0, 140),
                      description: aiDraft.description.trim() || aiDraft.name.trim(),
                      price: Number(aiDraft.price ?? 0),
                      salePrice: Number(aiDraft.salePrice ?? 0),
                      stock: Math.max(0, Math.floor(Number(aiDraft.stock ?? 1))),
                      images: aiDraft.images,
                    };
                    const savedId = await saveProduct(payload);
                    if (savedId) {
                      onClose();
                    }
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full max-w-5xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-xl sm:rounded-2xl p-3 sm:p-6 space-y-5 my-1 sm:my-6 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {draft.id ? 'Editar artículo' : 'Nuevo artículo'}
              </h3>
              <div className="flex items-center gap-2">
                {!draft.id && (
                  <button
                    type="button"
                    onClick={() => setCreationMode('ai')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-700/30 text-teal-700 dark:text-teal-400 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/30 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Chat IA</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={aiCopyLoading}
                  onClick={handleAiProductCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-700 text-teal-700 dark:text-teal-400 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{aiCopyLoading ? 'Creando...' : 'Autocompletar IA'}</span>
                </button>
                <button
                  type="button"
                  aria-label="Cerrar editor"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Large Live Product Preview + Copy/Paste & Upload */}
              <div className="lg:col-span-5 lg:sticky lg:top-4">
                <ProductPhotoPreview
                  images={currentImages}
                  onChangeImages={handleImagesUpdate}
                  productName={draft.name}
                  shortDescription={draft.shortDescription || draft.description}
                  category={draft.category}
                  condition={draft.condition || 'nuevo'}
                  price={parsedFormPrice}
                  salePrice={parsedFormSalePrice}
                  stock={parsedFormStock}
                  activeStore={activeStore}
                  currency={currency}
                  usdExchangeRate={config.usdExchangeRate}
                  onOpenStudio={(idx) => {
                    setStudioTargetIdx(idx);
                    setStudioOpen(true);
                  }}
                  onNotify={pushToast}
                />
              </div>

              {/* Right Column: Product Details Form */}
              <div className="lg:col-span-7 space-y-4 text-xs">
                {/* Política de artículos prohibidos */}
                {!moderationCheck.allowed ? (
                  <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <p className="leading-relaxed font-medium">{moderationCheck.message}</p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <p className="leading-relaxed">{PROHIBITED_CATEGORIES_NOTICE}</p>
                  </div>
                )}

                <div>
                  <label className="block font-semibold mb-1.5">Tipo de publicación</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'nuevo', label: 'Artículo nuevo' },
                        { id: 'usado', label: 'Artículo usado' },
                        { id: 'servicio', label: 'Servicio' },
                      ] as Array<{ id: ProductCondition; label: string }>
                    ).map((opt) => {
                      const active = (draft.condition || 'nuevo') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraft({ ...draft, condition: opt.id })}
                          className={`py-2.5 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-teal-700 bg-teal-700 text-white'
                              : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Nombre del artículo</label>
                  <input
                    type="text"
                    required
                    value={draft.name || ''}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder={
                      draft.condition === 'servicio'
                        ? 'Ej. Mantenimiento de aire acondicionado'
                        : 'Ej. Perfume Amber Noir 100ml'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Precio (₡)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={priceText}
                      onChange={(e) => setPriceText(sanitizeDecimalInput(e.target.value))}
                      placeholder="Ej. 15000"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-price"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      {draft.condition === 'servicio' ? 'Cupos disponibles' : 'Cantidad disponible'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={stockText}
                      onChange={(e) => setStockText(sanitizeIntegerInput(e.target.value))}
                      placeholder="Ej. 5"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-price"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Categoría</label>
                    <input
                      type="text"
                      required
                      value={draft.category || ''}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Estado</label>
                    <select
                      value={draft.status || 'published'}
                      onChange={(e) =>
                        setDraft({ ...draft, status: e.target.value as Product['status'] })
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                    >
                      <option value="published">Publicado</option>
                      <option value="archived">Pausado</option>
                      <option value="draft">Borrador</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Descripción</label>
                  <textarea
                    rows={3}
                    value={draft.description || ''}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    placeholder="Detalles del artículo..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowAdvancedProd((v) => !v)}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  {showAdvancedProd
                    ? 'Ocultar opciones extra'
                    : 'Opciones extra (oferta, marca, código)'}
                </button>

                {showAdvancedProd && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <div>
                      <label className="block font-semibold mb-1">Precio de oferta (₡)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={salePriceText}
                        onChange={(e) => setSalePriceText(sanitizeDecimalInput(e.target.value))}
                        placeholder="Opcional"
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-price"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Marca</label>
                      <input
                        type="text"
                        value={draft.brand || ''}
                        onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Código / SKU</label>
                      <input
                        type="text"
                        value={draft.sku || ''}
                        onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono-num"
                      />
                    </div>
                    <div className="flex items-center gap-4 pt-5">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.featured)}
                          onChange={(e) => setDraft({ ...draft, featured: e.target.checked })}
                        />
                        <span>Destacado</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.isDailyDeal)}
                          onChange={(e) => setDraft({ ...draft, isDailyDeal: e.target.checked })}
                        />
                        <span>Oferta del día</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* PROMOTE AS AD SECTION */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <label className="flex items-center gap-2.5 cursor-pointer p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20">
                    <input
                      type="checkbox"
                      checked={promoteAsAd}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setPromoteAsAd(val);
                        if (val && !adPlanId && adSettings.plans[0]) {
                          setAdPlanId(adSettings.plans[0].id);
                        }
                      }}
                      className="w-4 h-4 text-amber-600 rounded"
                    />
                    <div className="flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-amber-600" />
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Convertir esta publicación en anuncio publicitario
                      </span>
                    </div>
                  </label>

                  {promoteAsAd && (
                    <div className="space-y-3 p-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900">
                      <div>
                        <label className="block font-semibold mb-1 text-zinc-700 dark:text-zinc-300">
                          Selecciona el tipo de anuncio (mayor visibilidad = mayor costo)
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {adSettings.plans.map((plan) => {
                            const active = adPlanId === plan.id;
                            return (
                              <button
                                key={plan.id}
                                type="button"
                                onClick={() => setAdPlanId(plan.id)}
                                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                <div className="font-bold text-xs">{plan.name}</div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-3 leading-snug">
                                  {plan.description}
                                </div>
                                <div className="font-price font-bold text-teal-700 dark:text-teal-400 mt-1.5 text-xs">
                                  ₡{plan.priceCrc.toLocaleString()}{' '}
                                  <span className="text-[10px] text-zinc-500 font-normal">
                                    ({plan.durationDays} días)
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        <div>
                          <label className="block font-semibold mb-1 text-zinc-700 dark:text-zinc-300">
                            Método de pago
                          </label>
                          <select
                            value={adPaymentMethod}
                            onChange={(e) =>
                              setAdPaymentMethod(e.target.value as 'sinpe' | 'transfer' | 'card')
                            }
                            className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                          >
                            <option value="sinpe">SINPE Móvil</option>
                            <option value="transfer">Transferencia Bancaria IBAN</option>
                            <option value="card">Tarjeta / Créditos</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold mb-1 text-zinc-700 dark:text-zinc-300">
                            {adPaymentMethod === 'sinpe'
                              ? 'Número de comprobante SINPE'
                              : 'Referencia de pago'}
                          </label>
                          <input
                            type="text"
                            value={adPaymentReference}
                            onChange={(e) => setAdPaymentReference(e.target.value)}
                            placeholder="Ej. Comprobante #123456"
                            className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                          />
                        </div>
                      </div>

                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800/50 p-2 rounded-lg">
                        Pago a:{' '}
                        <strong className="text-zinc-800 dark:text-zinc-200">
                          {adSettings.developerSinpeName}
                        </strong>{' '}
                        ({adSettings.developerSinpePhone}). Una vez guardado, tu anuncio pasará a
                        revisión para aparecer en el encabezado del muro o feed.
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {saving
                  ? 'Guardando...'
                  : draft.id
                  ? 'Guardar cambios'
                  : 'Publicar artículo'}
              </button>
            </div>
          </form>
        )}
      </div>

      <PhotoStudioModal
        open={studioOpen}
        initialImageUrl={draft.images?.[studioTargetIdx ?? 0]}
        productName={draft.name}
        onClose={() => setStudioOpen(false)}
        onExportImage={(url) =>
          setDraft((prev) =>
            prev
              ? {
                  ...prev,
                  images: [url, ...(prev.images || []).filter((x) => x !== url)].slice(0, 8),
                }
              : prev
          )
        }
      />
    </>
  );
}
