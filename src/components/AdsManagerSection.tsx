import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  ExternalLink,
  Megaphone,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AdPlan, AdSettings } from '../types';
import { formatPrice, safeUrl } from '../utils/format';

const STATUS_LABELS: Record<string, string> = {
  pending_approval: 'Pendiente de aprobación',
  active: 'Activo',
  paused: 'Pausado',
  completed: 'Finalizado',
  rejected: 'Rechazado',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Pago pendiente',
  awaiting_verification: 'Por verificar',
  confirmed: 'Pago confirmado',
  rejected: 'Pago rechazado',
};

const PLACEMENT_LABELS: Record<string, string> = {
  banner: 'Banner pequeño cada 30 artículos',
  wall: 'Publicación c/20 + Banner c/30 artículos',
  hero: 'Encabezados y carrusel',
  both: 'Encabezados + Carrusel + Publicación c/20 + Banner c/30',
};

export function AdsManagerSection({ developerMode = false }: { developerMode?: boolean }) {
  const {
    isAdmin,
    myStore,
    stores,
    allSellerProducts,
    products,
    config,
    currency,
    adSettings,
    allStoreAds,
    myStoreAds,
    createStoreAd,
    moderateStoreAd,
    deleteStoreAd,
    saveAdSettings,
    pushToast,
  } = useStore();

  const showDeveloperTools = Boolean(developerMode && isAdmin);
  const defaultStore = myStore || stores[0];
  const [selectedStoreId, setSelectedStoreId] = useState<string>(defaultStore?.id || 'app-promo');
  const [customBusinessName, setCustomBusinessName] = useState<string>('');
  const [contactWhatsapp, setContactWhatsapp] = useState<string>('');
  const [targetUrl, setTargetUrl] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(adSettings.plans[1]?.id || adSettings.plans[0]?.id || 'spotlight-15d');
  const [productId, setProductId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('');
  const [ctaLabel, setCtaLabel] = useState<string>('Visitar tienda');
  const [imageUrl, setImageUrl] = useState<string>(
    defaultStore?.bannerUrl || '/src/assets/images/hero_modern_commerce_1795846201171.jpg'
  );
  const [paymentMethod, setPaymentMethod] = useState<'sinpe' | 'transfer' | 'card'>('sinpe');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [paymentProofUrl, setPaymentProofUrl] = useState<string>('');
  const [activateImmediately, setActivateImmediately] = useState<boolean>(showDeveloperTools);
  const [submitting, setSubmitting] = useState(false);

  // Admin Tarifas / Cobro Editor (open by default inside Developer Panel)
  const [showRatesEditor, setShowRatesEditor] = useState<boolean>(Boolean(developerMode && isAdmin));
  const [settingsDraft, setSettingsDraft] = useState<AdSettings>(adSettings);
  const [planTextDrafts, setPlanTextDrafts] = useState<Array<{ priceCrc: string; durationDays: string }>>(() =>
    adSettings.plans.map((p) => ({
      priceCrc: String(p.priceCrc),
      durationDays: String(p.durationDays),
    }))
  );

  useEffect(() => {
    setShowRatesEditor(Boolean(developerMode && isAdmin));
  }, [developerMode, isAdmin]);

  useEffect(() => {
    setSettingsDraft(adSettings);
    setPlanTextDrafts(
      adSettings.plans.map((p) => ({
        priceCrc: String(p.priceCrc),
        durationDays: String(p.durationDays),
      }))
    );
  }, [adSettings]);

  useEffect(() => {
    if (!selectedStoreId && defaultStore?.id) {
      setSelectedStoreId(defaultStore.id);
    }
  }, [selectedStoreId, defaultStore?.id]);

  const activePlan: AdPlan | undefined =
    adSettings.plans.find((p) => p.id === selectedPlanId) || adSettings.plans[0];

  const isExternalPromo = selectedStoreId === 'app-promo';
  const targetStore = !isExternalPromo ? stores.find((s) => s.id === selectedStoreId) || defaultStore : undefined;

  const storeProducts = useMemo(() => {
    if (!targetStore) return [];
    const merged = [...allSellerProducts, ...products];
    const map = new Map<string, (typeof merged)[number]>();
    for (const p of merged) {
      if (p.storeId === targetStore.id && p.status === 'published') {
        map.set(p.id, p);
      }
    }
    return Array.from(map.values());
  }, [targetStore, allSellerProducts, products]);

  // Developer revenue & moderation summary
  const devSummary = useMemo(() => {
    let totalRevenueCrc = 0;
    let activeCount = 0;
    let pendingCount = 0;
    let totalClicks = 0;

    for (const ad of allStoreAds) {
      if (ad.paymentStatus === 'confirmed') totalRevenueCrc += ad.amountCrc || 0;
      if (ad.status === 'active') activeCount += 1;
      if (ad.status === 'pending_approval') pendingCount += 1;
      totalClicks += ad.clicksCount || 0;
    }

    return { totalRevenueCrc, activeCount, pendingCount, totalClicks };
  }, [allStoreAds]);

  const sortedAds = useMemo(() => {
    const list = showDeveloperTools ? allStoreAds : myStoreAds;
    const rank: Record<string, number> = {
      pending_approval: 0,
      active: 1,
      paused: 2,
      completed: 3,
      rejected: 4,
    };
    return [...list].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
  }, [showDeveloperTools, allStoreAds, myStoreAds]);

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
        pushToast('success', 'Imagen cargada.');
      } catch (err: unknown) {
        pushToast('error', err instanceof Error ? err.message : 'Error subiendo imagen.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan) return;
    if (!isExternalPromo && !targetStore) return;
    if (isExternalPromo && !customBusinessName.trim()) {
      pushToast('info', 'Escribe el nombre del negocio o anunciante.');
      return;
    }
    if (!showDeveloperTools && paymentMethod === 'sinpe' && !paymentReference.trim() && !paymentProofUrl.trim()) {
      pushToast('info', 'Ingresa el número de comprobante SINPE o sube la captura del pago.');
      return;
    }
    setSubmitting(true);
    const ok = await createStoreAd({
      storeId: isExternalPromo ? 'app-promo' : targetStore!.id,
      customBusinessName: isExternalPromo ? customBusinessName : undefined,
      contactWhatsapp: isExternalPromo ? contactWhatsapp : targetStore?.whatsapp,
      targetUrl: isExternalPromo ? targetUrl : undefined,
      isManagedByApp: isExternalPromo,
      productId: !isExternalPromo ? productId || undefined : undefined,
      planId: activePlan.id,
      title: title.trim() || (isExternalPromo ? customBusinessName.trim() : `Descubre ${targetStore!.name}`),
      subtitle: subtitle.trim() || targetStore?.description || 'Promoción destacada en Kora Mercado',
      ctaLabel: ctaLabel.trim() || (isExternalPromo ? 'Contactar ahora' : 'Visitar tienda'),
      imageUrl: imageUrl.trim() || targetStore?.bannerUrl || '/src/assets/images/hero_modern_commerce_1795846201171.jpg',
      paymentMethod,
      paymentReference,
      paymentProofUrl,
      activateImmediately: showDeveloperTools && activateImmediately,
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
    }
  };

  return (
    <section className="space-y-6">
      {/* Developer / Admin Monetization Dashboard */}
      {showDeveloperTools && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-500" />
                <span>Ganancias por Publicidad y Moderación</span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Administra los pagos de vendedores, activa campañas y define tus tarifas publicitarias.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRatesEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#16181A] text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-teal-600" />
              <span>{showRatesEditor ? 'Ocultar tarifas y cuentas' : 'Configurar tarifas y SINPE'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500">Ingresos confirmados</p>
              <p className="font-price text-xl sm:text-2xl font-bold text-teal-700 dark:text-teal-400">
                {formatPrice(devSummary.totalRevenueCrc, currency, config.usdExchangeRate)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500">Campañas activas</p>
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white">
                {devSummary.activeCount}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500">Pagos por verificar</p>
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400">
                {devSummary.pendingCount}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500">Clics en anuncios</p>
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white">
                {devSummary.totalClicks}
              </p>
            </div>
          </div>

          {/* Admin Rates & Payment Accounts Form */}
          {showRatesEditor && (
            <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const normalizedPlans = settingsDraft.plans.map((plan, idx) => {
                    const rawPrice = planTextDrafts[idx]?.priceCrc ?? '';
                    const rawDays = planTextDrafts[idx]?.durationDays ?? '';
                    const parsedPrice = rawPrice.trim() ? Number(rawPrice) : plan.priceCrc;
                    const parsedDays = rawDays.trim() ? Number(rawDays) : plan.durationDays;
                    return {
                      ...plan,
                      priceCrc: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : plan.priceCrc,
                      durationDays: Math.max(
                        1,
                        Math.min(365, Math.floor(Number.isFinite(parsedDays) ? parsedDays : plan.durationDays))
                      ),
                    };
                  });
                  await saveAdSettings({ ...settingsDraft, plans: normalizedPlans });
                }}
                className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                      Precios de los 3 planes de publicidad y cuentas de cobro
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Define desde aquí el precio en colones (₡) de cada plan que pagarán los anunciantes.
                    </p>
                  </div>
                </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">SINPE Móvil de cobro</label>
                  <input
                    type="text"
                    value={settingsDraft.developerSinpePhone}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, developerSinpePhone: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nombre del titular</label>
                  <input
                    type="text"
                    value={settingsDraft.developerSinpeName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, developerSinpeName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Cuenta IBAN</label>
                  <input
                    type="text"
                    value={settingsDraft.developerBankAccount}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, developerBankAccount: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                {settingsDraft.plans.map((plan, idx) => (
                  <div
                    key={plan.id}
                    className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-zinc-900 dark:text-zinc-100">{plan.name}</p>
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                        {PLACEMENT_LABELS[plan.placement] || plan.placement}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                        {plan.description}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                          Precio (₡)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={planTextDrafts[idx]?.priceCrc ?? ''}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/\D/g, '');
                            setPlanTextDrafts((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, priceCrc: cleaned } : item))
                            );
                          }}
                          placeholder="Ej. 5000"
                          className="w-full px-2.5 py-2 min-h-[38px] rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-price text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                          Duración (días)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={planTextDrafts[idx]?.durationDays ?? ''}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/\D/g, '');
                            setPlanTextDrafts((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, durationDays: cleaned } : item))
                            );
                          }}
                          placeholder="Ej. 15"
                          className="w-full px-2.5 py-2 min-h-[38px] rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono-num text-sm"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRatesEditor(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold cursor-pointer"
                >
                  Guardar tarifas y cuentas
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Campaign Builder for Sellers & Admin */}
      <form
        onSubmit={handleCreateCampaign}
        className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-teal-600" />
              <span>Impulsar tienda con publicidad paga</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Elige entre los 3 planes: banner cada 30 artículos (7 días), publicación cada 20 + banner cada 30 (15 días), o encabezados, carrusel, publicación y banner (30 días).
            </p>
          </div>
        </div>

        {/* Step 1: Select Plan */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            1. Elige un paquete de visualización
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {adSettings.plans.map((plan) => {
              const selected = activePlan?.id === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                    selected
                      ? 'border-teal-700 bg-teal-50/70 dark:bg-teal-950/30 ring-2 ring-teal-600/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {plan.name}
                    </span>
                    <span className="font-price text-sm font-bold text-teal-700 dark:text-teal-400 shrink-0">
                      {formatPrice(plan.priceCrc, currency, config.usdExchangeRate)}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                    {PLACEMENT_LABELS[plan.placement]} · {plan.durationDays} días
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {plan.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Creative & Target */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div className="space-y-3 text-xs">
            <p className="font-semibold text-zinc-800 dark:text-zinc-200">
              2. Diseña tu anuncio
            </p>

            {showDeveloperTools && (
              <div>
                <label className="block font-semibold mb-1">Anunciante / Tienda a promocionar</label>
                <select
                  value={selectedStoreId}
                  onChange={(e) => {
                    setSelectedStoreId(e.target.value);
                    setProductId('');
                    const found = stores.find((s) => s.id === e.target.value);
                    if (found?.bannerUrl) setImageUrl(found.bannerUrl);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                >
                  <option value="app-promo">Anuncio externo administrado por la app</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isExternalPromo ? (
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">Nombre del negocio / cliente</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={customBusinessName}
                    onChange={(e) => setCustomBusinessName(e.target.value)}
                    placeholder="Ej. Restaurante El Valle"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">WhatsApp</label>
                    <input
                      type="tel"
                      maxLength={40}
                      value={contactWhatsapp}
                      onChange={(e) => setContactWhatsapp(e.target.value)}
                      placeholder="8888-0000"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Enlace externo (opcional)</label>
                    <input
                      type="url"
                      maxLength={500}
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label className="block font-semibold mb-1">Enlazar artículo específico (opcional)</label>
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
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                >
                  <option value="">Abrir toda la tienda ({targetStore?.name || 'Tienda'})</option>
                  {storeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">Título llamativo del anuncio</label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Ej. Promoción especial en ${targetStore?.name || 'mi tienda'}`}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Descripción corta</label>
              <textarea
                rows={2}
                maxLength={280}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ej. Envíos el mismo día en toda la GAM y 15% de descuento esta semana."
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Texto del botón</label>
                <input
                  type="text"
                  maxLength={50}
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="Visitar tienda"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Imagen del anuncio</label>
                <label className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center justify-center gap-1.5 font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir banner</span>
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

          {/* Step 3: Live Ad Preview & Payment */}
          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Vista previa del anuncio en el muro</span>
              </p>
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-900 via-zinc-900 to-teal-950 text-white flex items-center justify-between gap-3 border border-amber-500/30">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={safeUrl(imageUrl)}
                    alt=""
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-zinc-800"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider block truncate">
                      Anuncio Patrocinado · {isExternalPromo ? (customBusinessName.trim() || 'Anunciante') : (targetStore?.name || 'Tu Tienda')}
                    </span>
                    <p className="text-sm font-bold truncate">
                      {title.trim() || `Descubre ${isExternalPromo ? (customBusinessName.trim() || 'nuestra oferta') : (targetStore?.name || 'Tu Tienda')}`}
                    </p>
                    <p className="text-[11px] text-zinc-200 line-clamp-1">
                      {subtitle.trim() || targetStore?.description || 'Ofertas exclusivas y envíos en Costa Rica'}
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-lg bg-amber-400 text-zinc-950 text-[11px] font-semibold whitespace-nowrap shrink-0">
                  {ctaLabel.trim() || 'Visitar tienda'}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  3. Pago de pauta al desarrollador
                </span>
                {activePlan && (
                  <span className="font-price text-sm font-bold text-teal-700 dark:text-teal-400">
                    {formatPrice(activePlan.priceCrc, currency, config.usdExchangeRate)}
                  </span>
                )}
              </div>

              <div className="text-[11px] text-zinc-600 dark:text-zinc-400 space-y-0.5">
                <p>
                  SINPE Móvil: <strong className="text-zinc-900 dark:text-zinc-100">{adSettings.developerSinpePhone}</strong> ({adSettings.developerSinpeName})
                </p>
                {adSettings.developerBankAccount && (
                  <p>IBAN: <span className="font-mono-num">{adSettings.developerBankAccount}</span></p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'sinpe' | 'transfer' | 'card')}
                  className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                >
                  <option value="sinpe">SINPE Móvil</option>
                  <option value="transfer">Transferencia bancaria</option>
                  <option value="card">Tarjeta / Enlace</option>
                </select>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="N° de comprobante SINPE"
                  className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{paymentProofUrl ? 'Comprobante adjunto ✓' : 'Adjuntar captura de pago'}</span>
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

                {showDeveloperTools && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={activateImmediately}
                      onChange={(e) => setActivateImmediately(e.target.checked)}
                    />
                    <span>Activar de inmediato</span>
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || (!isExternalPromo && !targetStore)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Enviando...'
                    : showDeveloperTools && activateImmediately
                    ? 'Publicar anuncio activo'
                    : 'Enviar solicitud de publicidad'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Campaigns List */}
      <div className="space-y-3">
        <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
          {showDeveloperTools ? 'Todas las campañas publicitarias' : 'Mis campañas publicitarias'}
        </h3>

        {sortedAds.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-500">
            Aún no hay campañas publicitarias registradas. Crea una arriba para aumentar las visitas a la tienda.
          </div>
        ) : (
          <div className="space-y-3">
            {sortedAds.map((ad) => {
              const daysLeft =
                ad.endsAtMs > 0
                  ? Math.max(0, Math.ceil((ad.endsAtMs - Date.now()) / 86400000))
                  : ad.durationDays;
              return (
                <div
                  key={ad.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <img
                      src={safeUrl(ad.imageUrl)}
                      alt={ad.title}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-zinc-100 dark:bg-zinc-900"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`font-semibold ${
                            ad.status === 'active'
                              ? 'text-teal-700 dark:text-teal-400'
                              : ad.status === 'pending_approval'
                              ? 'text-amber-600 dark:text-amber-400'
                              : ad.status === 'rejected'
                              ? 'text-rose-600'
                              : 'text-zinc-500'
                          }`}
                        >
                          {STATUS_LABELS[ad.status] || ad.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-zinc-500">
                          {ad.storeName}
                          {ad.isManagedByApp ? ' (App)' : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-price font-semibold text-zinc-800 dark:text-zinc-200">
                          {formatPrice(ad.amountCrc, currency, config.usdExchangeRate)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-zinc-500">
                          {PAYMENT_STATUS_LABELS[ad.paymentStatus] || ad.paymentStatus}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {ad.title}
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                        {ad.planName} · {daysLeft} días restantes ·{' '}
                        <span className="inline-flex items-center gap-1">
                          <MousePointerClick className="w-3 h-3" /> {ad.clicksCount} clics
                        </span>
                        {ad.contactWhatsapp ? ` · WhatsApp: ${ad.contactWhatsapp}` : ''}
                      </p>

                      {(ad.paymentReference || ad.paymentProofUrl || ad.targetUrl) && (
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 pt-0.5">
                          {ad.paymentReference && <span>Ref: {ad.paymentReference}</span>}
                          {safeUrl(ad.paymentProofUrl) && (
                            <a
                              href={safeUrl(ad.paymentProofUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 underline"
                            >
                              <span>Ver comprobante</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {safeUrl(ad.targetUrl) && (
                            <a
                              href={safeUrl(ad.targetUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300 underline"
                            >
                              <span>Enlace destino</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {showDeveloperTools && ad.status === 'pending_approval' && (
                      <>
                        <button
                          type="button"
                          onClick={() => moderateStoreAd(ad.id, 'activate')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirmar pago y Activar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => moderateStoreAd(ad.id, 'reject')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Rechazar</span>
                        </button>
                      </>
                    )}

                    {ad.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => moderateStoreAd(ad.id, 'pause')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pausar</span>
                      </button>
                    )}

                    {ad.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() => moderateStoreAd(ad.id, 'resume')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-teal-700 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/30 text-xs font-medium cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Reanudar</span>
                      </button>
                    )}

                    {(showDeveloperTools || ad.status === 'pending_approval' || ad.status === 'rejected') && (
                      <button
                        type="button"
                        aria-label="Eliminar campaña"
                        onClick={() => deleteStoreAd(ad.id)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
