import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Coins,
  Megaphone,
  Sparkles,
  Store as StoreIcon,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AdPlan } from '../types';
import { formatPrice, safeUrl } from '../utils/format';

const PLACEMENT_LABELS: Record<string, string> = {
  banner: 'Banner pequeño cada 30 artículos',
  wall: 'Publicación c/20 + Banner c/30 artículos',
  hero: 'Encabezados y carrusel',
  both: 'Encabezados + Carrusel + Publicación + Banner',
};

export function AdvertiseModal() {
  const {
    user,
    isAdmin,
    adModalOpen,
    setAdModalOpen,
    adSettings,
    myStore,
    stores,
    products,
    myStoreAds,
    config,
    currency,
    createStoreAd,
    pushToast,
  } = useStore();

  const canSelectStore = Boolean(myStore || (isAdmin && stores.length > 0));
  const [promoMode, setPromoMode] = useState<'app' | 'store'>(myStore ? 'store' : 'app');
  const [selectedStoreId, setSelectedStoreId] = useState<string>(myStore?.id || stores[0]?.id || '');
  const [productId, setProductId] = useState<string>('');
  const [customBusinessName, setCustomBusinessName] = useState<string>('');
  const [contactWhatsapp, setContactWhatsapp] = useState<string>('');
  const [targetUrl, setTargetUrl] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    adSettings.plans[0]?.id || 'boost-7d'
  );
  const [title, setTitle] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('');
  const [ctaLabel, setCtaLabel] = useState<string>('Contactar ahora');
  const [imageUrl, setImageUrl] = useState<string>('/src/assets/images/hero_modern_commerce_1795846201171.jpg');
  const [paymentMethod, setPaymentMethod] = useState<'sinpe' | 'transfer' | 'card'>('sinpe');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [paymentProofUrl, setPaymentProofUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (adModalOpen) {
      if (myStore && promoMode === 'store' && !selectedStoreId) {
        setSelectedStoreId(myStore.id);
      }
      if (!selectedPlanId && adSettings.plans[0]) {
        setSelectedPlanId(adSettings.plans[0].id);
      }
    }
  }, [adModalOpen, myStore, promoMode, selectedStoreId, selectedPlanId, adSettings.plans]);

  const activePlan: AdPlan | undefined =
    adSettings.plans.find((p) => p.id === selectedPlanId) || adSettings.plans[0];

  const targetStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) || myStore || null,
    [stores, selectedStoreId, myStore]
  );

  const storeProducts = useMemo(() => {
    if (!targetStore) return [];
    return products.filter((p) => p.storeId === targetStore.id && p.status === 'published');
  }, [products, targetStore]);

  if (!adModalOpen) return null;

  const handleUploadImage = (file: File, onDone: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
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
        if (!res.ok) throw new Error(data.error || 'Error subiendo imagen.');
        onDone(data.url);
        pushToast('success', 'Imagen cargada correctamente.');
      } catch (err: unknown) {
        pushToast('error', err instanceof Error ? err.message : 'Error subiendo imagen.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan) return;
    if (promoMode === 'app' && !customBusinessName.trim()) {
      pushToast('info', 'Escribe el nombre de tu negocio, marca o servicio.');
      return;
    }
    if (!title.trim()) {
      pushToast('info', 'Escribe un título para tu anuncio.');
      return;
    }
    if ((paymentMethod === 'sinpe' || paymentMethod === 'transfer') && !paymentReference.trim() && !paymentProofUrl.trim()) {
      pushToast('info', 'Ingresa el número de comprobante SINPE/transferencia o adjunta la captura.');
      return;
    }

    setSubmitting(true);
    const ok = await createStoreAd({
      storeId: promoMode === 'store' ? targetStore?.id : 'app-promo',
      customBusinessName: promoMode === 'app' ? customBusinessName : undefined,
      productId: promoMode === 'store' ? productId || undefined : undefined,
      contactWhatsapp: promoMode === 'app' ? contactWhatsapp : targetStore?.whatsapp,
      targetUrl: promoMode === 'app' ? targetUrl : undefined,
      isManagedByApp: promoMode === 'app',
      planId: activePlan.id,
      title: title.trim(),
      subtitle: subtitle.trim() || 'Promoción destacada en Kora Mercado Costa Rica',
      ctaLabel: ctaLabel.trim() || (promoMode === 'app' ? 'Contactar ahora' : 'Visitar tienda'),
      imageUrl: imageUrl.trim() || '/src/assets/images/hero_modern_commerce_1795846201171.jpg',
      paymentMethod,
      paymentReference,
      paymentProofUrl,
      activateImmediately: false,
    });
    setSubmitting(false);
    if (ok) {
      setTitle('');
      setSubtitle('');
      setCustomBusinessName('');
      setContactWhatsapp('');
      setTargetUrl('');
      setPaymentReference('');
      setPaymentProofUrl('');
      setAdModalOpen(false);
    }
  };

  const previewBrandName =
    promoMode === 'app' ? customBusinessName.trim() || 'Tu Negocio / Marca' : targetStore?.name || 'Tu Tienda';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
      onClick={() => setAdModalOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-4"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50/70 via-white to-teal-50/50 dark:from-amber-950/20 dark:via-[#16181A] dark:to-teal-950/20">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <span>Anunciarse en Kora Mercado</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Paga directamente a la app para promocionar tu negocio, servicio o tienda en portada y muro.
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar ventana"
            onClick={() => setAdModalOpen(false)}
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 text-xs">
          {/* Advertiser Type Switch */}
          <div className="space-y-2">
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200">
              ¿Qué deseas promocionar?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPromoMode('app');
                  setCtaLabel('Contactar ahora');
                }}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                  promoMode === 'app'
                    ? 'border-teal-700 bg-teal-50/70 dark:bg-teal-950/30 ring-2 ring-teal-600/20'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
                }`}
              >
                <Building2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-zinc-900 dark:text-zinc-100">
                    Publicidad administrada por la app
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Para cualquier marca, servicio o comercio (no necesitas tienda creada aquí).
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={!canSelectStore}
                onClick={() => {
                  setPromoMode('store');
                  setCtaLabel('Visitar tienda');
                  if (myStore) setSelectedStoreId(myStore.id);
                }}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  promoMode === 'store'
                    ? 'border-teal-700 bg-teal-50/70 dark:bg-teal-950/30 ring-2 ring-teal-600/20'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
                }`}
              >
                <StoreIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-zinc-900 dark:text-zinc-100">
                    Mi tienda en Kora Mercado
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {canSelectStore
                      ? 'Enlaza directo a tu catálogo y sube tus publicaciones arriba.'
                      : 'Disponible si creas tu tienda desde Perfil del Vendedor.'}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Plans */}
          <div className="space-y-2">
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200">
              1. Selecciona tu paquete de publicidad
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {adSettings.plans.map((plan) => {
                const selected = activePlan?.id === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`p-3.5 rounded-xl border text-left space-y-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-teal-700 bg-teal-50/70 dark:bg-teal-950/30 ring-2 ring-teal-600/20'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-zinc-900 dark:text-zinc-100">{plan.name}</span>
                      <span className="font-price font-bold text-teal-700 dark:text-teal-400 shrink-0">
                        {formatPrice(plan.priceCrc, currency, config.usdExchangeRate)}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                      {PLACEMENT_LABELS[plan.placement] || `${plan.durationDays} días`} · {plan.durationDays} días
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                      {plan.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Details + Preview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <div className="space-y-3">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                2. Datos de tu anuncio
              </p>

              {promoMode === 'app' ? (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Nombre de tu negocio o marca *</label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={customBusinessName}
                      onChange={(e) => setCustomBusinessName(e.target.value)}
                      placeholder="Ej. Barbería Central / Clínica Dental Pura Vida"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">WhatsApp de contacto</label>
                      <input
                        type="tel"
                        maxLength={40}
                        value={contactWhatsapp}
                        onChange={(e) => setContactWhatsapp(e.target.value)}
                        placeholder="8888-0000"
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Enlace web / Instagram</label>
                      <input
                        type="url"
                        maxLength={500}
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {isAdmin && stores.length > 1 && (
                    <div>
                      <label className="block font-semibold mb-1">Tienda</label>
                      <select
                        value={selectedStoreId}
                        onChange={(e) => {
                          setSelectedStoreId(e.target.value);
                          setProductId('');
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                      >
                        {stores.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block font-semibold mb-1">Producto a destacar (opcional)</label>
                    <select
                      value={productId}
                      onChange={(e) => {
                        setProductId(e.target.value);
                        const prod = storeProducts.find((p) => p.id === e.target.value);
                        if (prod) {
                          if (!title) setTitle(prod.name);
                          if (prod.images[0]) setImageUrl(prod.images[0]);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                    >
                      <option value="">Toda la tienda ({targetStore?.name || 'Mi tienda'})</option>
                      {storeProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block font-semibold mb-1">Título del anuncio *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. 20% de descuento toda esta semana"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Mensaje o promoción</label>
                <textarea
                  rows={2}
                  maxLength={280}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Describe lo que ofreces, ubicación o promoción especial..."
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Texto del botón</label>
                  <input
                    type="text"
                    maxLength={50}
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Imagen del anuncio</label>
                  <label className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center justify-center gap-1.5 font-medium cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Subir imagen</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadImage(f, (url) => setImageUrl(url));
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Live Preview + Payment */}
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Así se verá en la app</span>
                </p>
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-900 via-zinc-900 to-teal-950 text-white flex items-center justify-between gap-3 border border-amber-500/30">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={safeUrl(imageUrl)}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover shrink-0 bg-zinc-800"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider block truncate">
                        Patrocinado · {previewBrandName}
                      </span>
                      <p className="text-xs font-bold truncate">{title.trim() || 'Título de tu promoción'}</p>
                      <p className="text-[11px] text-zinc-200 line-clamp-1">
                        {subtitle.trim() || 'Tu mensaje comercial aparecerá aquí'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-zinc-950 text-[11px] font-semibold whitespace-nowrap shrink-0">
                    {ctaLabel.trim() || 'Ver más'}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-500" />
                    <span>3. Pagar publicidad a la app</span>
                  </span>
                  {activePlan && (
                    <span className="font-price text-sm font-bold text-teal-700 dark:text-teal-400">
                      {formatPrice(activePlan.priceCrc, currency, config.usdExchangeRate)}
                    </span>
                  )}
                </div>

                <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px] space-y-0.5 text-zinc-600 dark:text-zinc-300">
                  <p>
                    SINPE Móvil:{' '}
                    <strong className="text-zinc-900 dark:text-white">{adSettings.developerSinpePhone}</strong> (
                    {adSettings.developerSinpeName})
                  </p>
                  {adSettings.developerBankAccount && (
                    <p>
                      IBAN: <span className="font-mono-num">{adSettings.developerBankAccount}</span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as 'sinpe' | 'transfer' | 'card')}
                    className="px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                  >
                    <option value="sinpe">SINPE Móvil</option>
                    <option value="transfer">Transferencia</option>
                    <option value="card">Tarjeta / Enlace</option>
                  </select>
                  <input
                    type="text"
                    maxLength={100}
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="N° de comprobante"
                    className="px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                  />
                </div>

                <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{paymentProofUrl ? 'Comprobante adjunto ✓' : 'Adjuntar captura del pago'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadImage(f, (url) => setPaymentProofUrl(url));
                    }}
                    className="hidden"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Enviando...'
                      : user
                      ? 'Enviar pago y activar solicitud'
                      : 'Continuar con Google y enviar'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* User's own recent ad requests if logged in */}
          {user && myStoreAds.length > 0 && (
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">Tus solicitudes de publicidad</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {myStoreAds.slice(0, 4).map((ad) => (
                  <div
                    key={ad.id}
                    className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">{ad.title}</p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {ad.planName} · {ad.status === 'active' ? 'Activo' : ad.status === 'pending_approval' ? 'En revisión de pago' : ad.status}
                      </p>
                    </div>
                    <span className="font-price font-bold text-teal-700 dark:text-teal-400 shrink-0">
                      {formatPrice(ad.amountCrc, currency, config.usdExchangeRate)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
