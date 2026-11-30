import React, { useState } from 'react';
import { Award, Check, Copy, Gift, Heart, Package, Upload, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from './ProductCard';
import { formatDateCR, formatPrice, LOYALTY_TIER_INFO, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, safeUrl } from '../utils/format';

export function RewardsWalletView() {
  const {
    user,
    signInWithGoogle,
    userProfile,
    privateInfo,
    orders,
    rewardsLedger,
    coupons,
    products,
    wishlistIds,
    currency,
    config,
    attachPaymentProof,
    updateOrderStatus,
    settlePendingRewards,
    pushToast,
  } = useStore();

  const [tab, setTab] = useState<'wallet' | 'orders' | 'wishlist'>('wallet');
  const [copiedRef, setCopiedRef] = useState(false);

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-5">
        <Wallet className="w-12 h-12 mx-auto text-teal-700 dark:text-teal-400" />
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-zinc-100">
          Mis Recompensas y Pedidos
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto">
          Inicia sesión con tu cuenta de Google para acceder a tu billetera de créditos, cupones de fidelidad, seguimiento en tiempo real de tus pedidos y lista de favoritos.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
        >
          Ingresar con Google
        </button>
      </main>
    );
  }

  const tierKey = userProfile?.loyaltyTier || 'nuevo';
  const tier = LOYALTY_TIER_INFO[tierKey] || LOYALTY_TIER_INFO.nuevo;
  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));
  const unsettledCount = orders.filter((o) => o.paymentStatus === 'confirmed' && !o.rewardsSettled && o.rewardsGenerated > 0).length;

  const referralLink = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(
    privateInfo?.referralCode || ''
  )}`;

  const handleUploadOrderProof = async (orderId: string, file: File) => {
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
        if (!res.ok) throw new Error(data.error || 'Error subiendo comprobante.');
        await attachPaymentProof(orderId, data.url);
      } catch (err: unknown) {
        pushToast('error', err instanceof Error ? err.message : 'Error subiendo comprobante.');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header & KPI summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-zinc-100">
            Mis Recompensas
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            {tier.label} · {tier.perk}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-200/70 dark:bg-zinc-800">
          {[
            { id: 'wallet', label: 'Billetera' },
            { id: 'orders', label: `Mis Pedidos (${orders.length})` },
            { id: 'wishlist', label: `Favoritos (${wishlistProducts.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {unsettledCount > 0 && (
        <div className="p-4 rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 flex items-center justify-between gap-4">
          <p className="text-xs font-medium text-teal-900 dark:text-teal-200">
            Tienes {unsettledCount} orden(es) confirmadas con créditos listos para acreditar.
          </p>
          <button
            type="button"
            onClick={settlePendingRewards}
            className="px-3.5 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
          >
            Acreditar ahora
          </button>
        </div>
      )}

      {tab === 'wallet' && (
        <div className="space-y-8">
          {/* 3-column metrics strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Créditos disponibles</span>
                <Wallet className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              </div>
              <p className="font-mono-num text-3xl font-bold text-zinc-900 dark:text-white">
                {formatPrice(privateInfo?.creditsBalance || 0, currency, config.usdExchangeRate)}
              </p>
              <p className="text-xs text-zinc-500">
                Canjeables directamente en el checkout en compras desde {formatPrice(config.minOrderForCredits, currency, config.usdExchangeRate)}.
              </p>
            </div>

            <div className="p-6 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Puntos de fidelidad</span>
                <Award className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              </div>
              <p className="font-mono-num text-3xl font-bold text-zinc-900 dark:text-white">
                {privateInfo?.pointsBalance || 0} pts
              </p>
              <p className="text-xs text-zinc-500">
                Nivel actual: <strong className="text-zinc-800 dark:text-zinc-200">{tier.label}</strong>
              </p>
            </div>

            <div className="p-6 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Programa de referidos</span>
                <Gift className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              </div>
              <p className="font-mono-num text-lg font-bold text-zinc-900 dark:text-white">
                {privateInfo?.referralCode || 'KORA-REF'}
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(referralLink);
                  setCopiedRef(true);
                  setTimeout(() => setCopiedRef(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 cursor-pointer"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRef ? 'Enlace de referido copiado' : 'Copiar enlace de invitación'}</span>
              </button>
            </div>
          </div>

          {/* Transparency breakdown & Active Coupons */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4">
              <h2 className="font-display text-lg font-bold">Cupones y tarjetas de regalo activas</h2>
              {coupons.length === 0 ? (
                <p className="text-xs text-zinc-500">No hay cupones activos en este momento.</p>
              ) : (
                <div className="space-y-2.5">
                  {coupons.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-mono-num text-sm font-bold text-teal-700 dark:text-teal-400">
                          {c.code}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {c.discountType === 'percent'
                            ? `${c.value}% de descuento`
                            : `${formatPrice(c.value, currency, config.usdExchangeRate)} de descuento`}{' '}
                          · Mínimo {formatPrice(c.minOrderAmount, currency, config.usdExchangeRate)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(c.code);
                          pushToast('success', `Código ${c.code} copiado.`);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
                      >
                        Copiar
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500 space-y-1">
                <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Transparencia del fondo de recompensas
                </p>
                <p>
                  Cada compra confirmada destina el {config.rewardsFundPct}% de la comisión base ({config.platformCommissionPct}%) al fondo de créditos del cliente, sin incluir envío ni impuestos, con tope de {formatPrice(config.maxCreditsPerOrder, currency, config.usdExchangeRate)} por orden.
                </p>
              </div>
            </div>

            {/* Auditable ledger */}
            <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4">
              <h2 className="font-display text-lg font-bold">Historial auditable de movimientos</h2>
              {rewardsLedger.length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center">
                  Aún no hay movimientos registrados en tu billetera.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                      <tr>
                        <th className="py-2.5 pr-3 font-medium">Detalle</th>
                        <th className="py-2.5 px-3 font-medium">Fecha</th>
                        <th className="py-2.5 pl-3 font-medium text-right">Créditos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                      {rewardsLedger
                        .slice()
                        .reverse()
                        .map((entry) => (
                          <tr key={entry.id}>
                            <td className="py-3 pr-3 font-medium text-zinc-800 dark:text-zinc-200">
                              {entry.description}
                            </td>
                            <td className="py-3 px-3 text-zinc-500 whitespace-nowrap">
                              {formatDateCR(entry.createdAt)}
                            </td>
                            <td
                              className={`py-3 pl-3 text-right font-mono-num font-bold whitespace-nowrap ${
                                entry.creditsDelta >= 0
                                  ? 'text-teal-700 dark:text-teal-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {entry.creditsDelta >= 0 ? '+' : ''}
                              {formatPrice(entry.creditsDelta, currency, config.usdExchangeRate)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="p-12 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
              <Package className="w-8 h-8 mx-auto text-zinc-400" />
              <p className="text-sm font-semibold">Aún no tienes pedidos realizados</p>
            </div>
          ) : (
            orders
              .slice()
              .reverse()
              .map((ord) => (
                <div
                  key={ord.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-zinc-900 dark:text-white font-mono-num">
                        Pedido #{ord.orderNumber}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {formatDateCR(ord.createdAt)} · {PAYMENT_METHOD_LABELS[ord.paymentMethod]} · {ord.shippingZone}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold font-mono-num">
                        {formatPrice(ord.total, currency, config.usdExchangeRate)}
                      </p>
                      <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                        {ORDER_STATUS_LABELS[ord.orderStatus] || ord.orderStatus}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {ord.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs">
                        <span className="text-zinc-700 dark:text-zinc-300">
                          {item.quantity}x {item.name} {item.variantLabel ? `(${item.variantLabel})` : ''}
                        </span>
                        <span className="font-mono-num text-zinc-600 dark:text-zinc-400">
                          {formatPrice(item.unitPrice * item.quantity, currency, config.usdExchangeRate)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                    <div className="flex items-center gap-3">
                      {safeUrl(ord.paymentProofUrl) ? (
                        <a
                          href={safeUrl(ord.paymentProofUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 dark:text-teal-400 underline"
                        >
                          Ver comprobante adjunto
                        </a>
                      ) : (
                        (ord.orderStatus === 'pendiente' || ord.orderStatus === 'pago_pendiente') &&
                        (ord.paymentMethod === 'sinpe' || ord.paymentMethod === 'transfer') && (
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-teal-600 text-teal-700 dark:text-teal-400 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Subir comprobante</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleUploadOrderProof(ord.id, f);
                              }}
                              className="hidden"
                            />
                          </label>
                        )
                      )}
                    </div>

                    {(ord.orderStatus === 'pendiente' || ord.orderStatus === 'pago_pendiente') && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, 'cancelado', 'Cancelado por el cliente')}
                        className="text-rose-600 hover:underline cursor-pointer"
                      >
                        Cancelar pedido
                      </button>
                    )}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        <div>
          {wishlistProducts.length === 0 ? (
            <div className="p-12 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
              <Heart className="w-8 h-8 mx-auto text-zinc-400" />
              <p className="text-sm font-semibold">No has guardado productos favoritos aún</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
