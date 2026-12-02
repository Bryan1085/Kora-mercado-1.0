import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import type { Order, PaymentMethod } from '../types';
import { formatPrice, PAYMENT_METHOD_LABELS, safeUrl } from '../utils/format';

export function CartCheckoutDrawer() {
  const {
    cartOpen,
    setCartOpen,
    cart,
    products,
    stores,
    coupons,
    config,
    currency,
    user,
    privateInfo,
    signInWithGoogle,
    updateCartQty,
    removeFromCart,
    clearCart,
    placeOrder,
    setActiveView,
    pushToast,
  } = useStore();

  const [step, setStep] = useState<'cart' | 'shipping' | 'payment' | 'receipt'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingZoneId, setShippingZoneId] = useState(config.shippingZones[0]?.id || 'gam');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('sinpe');
  const [couponCode, setCouponCode] = useState('');
  const [useCredits, setUseCredits] = useState(false);
  const [creditsInputStr, setCreditsInputStr] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrders, setConfirmedOrders] = useState<Order[]>([]);

  useRegisterBackHandler(
    cartOpen && (step === 'shipping' || step === 'payment' || step === 'receipt'),
    () => {
      if (step === 'payment') setStep('shipping');
      else if (step === 'shipping') setStep('cart');
      else {
        setCartOpen(false);
        setStep('cart');
      }
    },
    'modal'
  );

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const primaryStore = useMemo(() => {
    if (cart.length === 0) return stores[0];
    return stores.find((s) => s.id === cart[0].storeId) || stores[0];
  }, [cart, stores]);

  const appliedCoupon = useMemo(() => {
    if (!couponCode.trim()) return null;
    return (
      coupons.find(
        (c) =>
          c.code.toUpperCase() === couponCode.trim().toUpperCase() &&
          c.active &&
          c.usedCount < c.maxUses &&
          subtotal >= c.minOrderAmount
      ) || null
    );
  }, [couponCode, coupons, subtotal]);

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.discountType === 'percent') {
      return Math.round((subtotal * appliedCoupon.value) / 100);
    }
    return Math.min(subtotal, appliedCoupon.value);
  }, [appliedCoupon, subtotal]);

  const maxUsableCredits = Math.min(
    privateInfo?.creditsBalance || 0,
    Math.max(0, subtotal - discountAmount)
  );
  const parsedCreditsInput = creditsInputStr.trim() === '' ? 0 : Number(creditsInputStr);
  const effectiveCredits = useCredits
    ? Math.min(Number.isFinite(parsedCreditsInput) ? parsedCreditsInput : 0, maxUsableCredits)
    : 0;

  const selectedZone =
    config.shippingZones.find((z) => z.id === shippingZoneId) || config.shippingZones[0];
  const shippingCost = cart.length > 0 ? selectedZone?.costCrc || 0 : 0;
  const total = Math.max(0, subtotal - discountAmount - effectiveCredits) + shippingCost;

  if (!cartOpen) return null;

  const handleOpenShipping = () => {
    if (!user) {
      pushToast('info', 'Inicia sesión con Google para continuar con el checkout y conservar tu historial.');
      return;
    }
    setCustomerName((prev) => prev || user.displayName || '');
    setCustomerPhone((prev) => prev || privateInfo?.phone || '');
    setShippingAddress((prev) => prev || privateInfo?.defaultAddress || '');
    setStep('shipping');
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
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
        setPaymentProofUrl(data.url);
        pushToast('success', 'Comprobante de pago adjuntado.');
        setUploadingProof(false);
      };
      reader.readAsDataURL(file);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo subir el comprobante.');
      setUploadingProof(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (paymentMethod === 'card') {
      pushToast(
        'info',
        'El pago con tarjeta requiere configurar las credenciales oficiales de pasarela (Tilopay / BAC / Stripe). Selecciona SINPE Móvil, Transferencia o Contra Entrega.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const created = await placeOrder({
        customerName,
        customerPhone,
        customerEmail: user?.email || '',
        shippingZoneId,
        shippingMethod: selectedZone?.name || 'Envío estándar',
        shippingAddress:
          selectedZone?.id === 'retiro-tienda'
            ? 'Retiro en tienda física'
            : shippingAddress,
        paymentMethod,
        couponCode: appliedCoupon?.code || '',
        creditsToUse: effectiveCredits,
        notes,
        paymentProofUrl,
        referralSource: new URLSearchParams(window.location.search).get('ref') || '',
      });
      setConfirmedOrders(created);
      setStep('receipt');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo procesar el pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  const closeAndReset = () => {
    setCartOpen(false);
    if (step === 'receipt') setStep('cart');
  };

  return (
    <div
      onClick={closeAndReset}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-[#16181A] h-full flex flex-col border-l border-zinc-200 dark:border-zinc-800 shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {step === 'cart' && 'Tu carrito de compras'}
              {step === 'shipping' && 'Datos de entrega (Costa Rica)'}
              {step === 'payment' && 'Pago y Mis Recompensas'}
              {step === 'receipt' && 'Comprobante de pedido'}
            </h2>
            <p className="text-xs text-zinc-500">
              {step === 'cart' && `${cart.length} ${cart.length === 1 ? 'línea' : 'líneas'} · Persistencia automática`}
              {step === 'shipping' && 'Paso 2 de 3 · Dirección y zona de envío'}
              {step === 'payment' && 'Paso 3 de 3 · Verificación real de pago'}
              {step === 'receipt' && 'Orden registrada en base de datos'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar carrito"
            onClick={closeAndReset}
            className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {step === 'cart' && (
            <>
              {cart.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 mx-auto text-zinc-300 dark:text-zinc-700" />
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Tu carrito está vacío
                  </p>
                  <p className="text-xs text-zinc-500">
                    Explora el catálogo o los videos comerciales para agregar productos.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item) => {
                    const liveProd = products.find((p) => p.id === item.productId);
                    const stockOk = !liveProd || liveProd.stock >= item.quantity;
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center gap-3.5"
                      >
                        <img
                          src={safeUrl(item.image)}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-lg object-cover bg-zinc-100 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {item.name}
                          </p>
                          {item.variantLabel && (
                            <p className="text-xs text-zinc-500">{item.variantLabel}</p>
                          )}
                          <p className="text-xs font-price font-semibold text-zinc-700 dark:text-zinc-200">
                            {formatPrice(item.unitPrice, currency, config.usdExchangeRate)}
                          </p>
                          {!stockOk && (
                            <p className="text-[11px] text-rose-600 font-medium">
                              Stock insuficiente (disponible: {liveProd?.stock ?? 0})
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              item.quantity <= 1
                                ? removeFromCart(item.id)
                                : updateCartQty(item.id, item.quantity - 1)
                            }
                            className="w-8 h-8 rounded-md border border-zinc-200 dark:border-zinc-700 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-mono-num font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, item.quantity + 1)}
                            className="w-8 h-8 rounded-md border border-zinc-200 dark:border-zinc-700 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Eliminar producto"
                            onClick={() => removeFromCart(item.id)}
                            className="w-8 h-8 rounded-md text-zinc-400 hover:text-rose-600 flex items-center justify-center cursor-pointer ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={clearCart}
                      className="text-xs text-zinc-500 hover:text-rose-600 cursor-pointer"
                    >
                      Vaciar carrito
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'shipping' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nombre completo</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Teléfono / WhatsApp (Costa Rica)</label>
                <input
                  type="tel"
                  required
                  placeholder="Ej. 8888-0000"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Zona y método de entrega</label>
                <div className="space-y-2">
                  {config.shippingZones.map((zone) => (
                    <label
                      key={zone.id}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer ${
                        shippingZoneId === zone.id
                          ? 'border-teal-700 bg-teal-50/40 dark:bg-teal-950/20'
                          : 'border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="zone"
                          checked={shippingZoneId === zone.id}
                          onChange={() => setShippingZoneId(zone.id)}
                          className="accent-teal-700"
                        />
                        <div>
                          <p className="text-xs font-semibold">{zone.name}</p>
                          <p className="text-[11px] text-zinc-500">{zone.eta}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono-num font-bold">
                        {zone.costCrc === 0
                          ? 'Gratis'
                          : formatPrice(zone.costCrc, currency, config.usdExchangeRate)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {selectedZone?.id !== 'retiro-tienda' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Dirección exacta (provincia, cantón, señas)
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Ej. San José, Escazú, 200 m norte de..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">Notas adicionales (opcional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Horario preferido de entrega..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>
          )}

          {step === 'payment' && (
            <div className="space-y-5">
              {/* Coupons & Mis Recompensas */}
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Cupones y Mis Recompensas
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Código de cupón (ej. BIENVENIDO10)"
                    className="flex-1 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono-num"
                  />
                  {appliedCoupon && (
                    <span className="inline-flex items-center px-2.5 text-xs font-medium text-teal-700 dark:text-teal-400">
                      Aplicado (-{formatPrice(discountAmount, currency, config.usdExchangeRate)})
                    </span>
                  )}
                </div>

                {maxUsableCredits > 0 && (
                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span>
                        Usar créditos de Mis Recompensas (disponible:{' '}
                        <strong className="font-mono-num">
                          {formatPrice(privateInfo?.creditsBalance || 0, currency, config.usdExchangeRate)}
                        </strong>
                        )
                      </span>
                      <input
                        type="checkbox"
                        checked={useCredits}
                        onChange={(e) => {
                          setUseCredits(e.target.checked);
                          setCreditsInputStr(e.target.checked ? String(maxUsableCredits) : '');
                        }}
                        className="accent-teal-700"
                      />
                    </label>
                    {useCredits && (
                      <input
                        type="text"
                        inputMode="numeric"
                        value={creditsInputStr}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '');
                          if (raw === '') {
                            setCreditsInputStr('');
                            return;
                          }
                          const num = Number(raw);
                          setCreditsInputStr(String(Math.min(maxUsableCredits, num)));
                        }}
                        placeholder={`Máx. ${maxUsableCredits}`}
                        className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono-num"
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Costa Rica Payment Methods */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Método de pago
                </p>

                {(['sinpe', 'transfer', 'cod', 'card'] as PaymentMethod[]).map((method) => {
                  if (method === 'cod' && primaryStore && !primaryStore.codEnabled) return null;
                  return (
                    <label
                      key={method}
                      className={`block p-3.5 rounded-xl border cursor-pointer ${
                        paymentMethod === method
                          ? 'border-teal-700 bg-teal-50/40 dark:bg-teal-950/20'
                          : 'border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === method}
                          onChange={() => setPaymentMethod(method)}
                          className="accent-teal-700"
                        />
                        <span className="text-sm font-semibold">{PAYMENT_METHOD_LABELS[method]}</span>
                      </div>

                      {paymentMethod === method && method === 'sinpe' && (
                        <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-700 text-xs space-y-2">
                          <p>
                            Envía el SINPE Móvil al número:{' '}
                            <strong className="font-mono-num">{primaryStore?.sinpePhone || '8888-2026'}</strong>
                            <br />A nombre de: <strong>{primaryStore?.sinpeName || primaryStore?.name}</strong>
                          </p>
                          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-teal-600 text-teal-700 dark:text-teal-400 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingProof
                                ? 'Subiendo comprobante...'
                                : paymentProofUrl
                                ? 'Comprobante adjuntado'
                                : 'Adjuntar captura del comprobante'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleProofUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}

                      {paymentMethod === method && method === 'transfer' && (
                        <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-700 text-xs space-y-2">
                          <p>
                            Cuenta IBAN:{' '}
                            <strong className="font-mono-num">
                              {primaryStore?.bankAccount || 'CR45015202001234567890 (BCR)'}
                            </strong>
                          </p>
                          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-teal-600 text-teal-700 dark:text-teal-400 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingProof
                                ? 'Subiendo comprobante...'
                                : paymentProofUrl
                                ? 'Comprobante adjuntado'
                                : 'Adjuntar comprobante bancario'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleProofUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}

                      {paymentMethod === method && method === 'card' && (
                        <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-700 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                          <CreditCard className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>
                            Pasarela de tarjetas (Tilopay / BAC Credomatic / Stripe): requiere configurar llaves oficiales del comercio en el panel de pagos. No se procesan ni almacenan datos de tarjeta en esta base de datos.
                          </span>
                        </div>
                      )}

                      {paymentMethod === method && method === 'cod' && (
                        <p className="mt-2 text-xs text-zinc-500">
                          Pagas en efectivo o SINPE al momento de recibir tu paquete.
                        </p>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'receipt' && (
            <div className="space-y-4">
              <div className="p-5 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 space-y-2">
                <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400 font-semibold">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Pedido confirmado</span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  Tu compra fue registrada en Firestore y el inventario fue actualizado automáticamente. Cuando el vendedor confirme el pago, tus créditos se acreditarán en Mis Recompensas.
                </p>
              </div>

              {confirmedOrders.map((ord) => (
                <div key={ord.id} className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-sm">
                    <span>Orden #{ord.orderNumber}</span>
                    <span className="font-price font-semibold text-zinc-800 dark:text-zinc-100">{formatPrice(ord.total, currency, config.usdExchangeRate)}</span>
                  </div>
                  <p className="text-zinc-500">
                    Método: {PAYMENT_METHOD_LABELS[ord.paymentMethod]} · Zona: {ord.shippingZone}
                  </p>
                  {ord.rewardsGenerated > 0 && (
                    <p className="text-teal-700 dark:text-teal-400 font-medium">
                      Créditos pendientes por acreditar: {formatPrice(ord.rewardsGenerated, currency, config.usdExchangeRate)}
                    </p>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  closeAndReset();
                  setActiveView('rewards');
                }}
                className="w-full py-3 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
              >
                Ver mis pedidos y billetera
              </button>
            </div>
          )}
        </div>

        {/* Footer totals & CTA */}
        {step !== 'receipt' && cart.length > 0 && (
          <div className="p-6 border-t border-zinc-200 dark:border-zinc-800 space-y-4 bg-zinc-50/70 dark:bg-zinc-900/50">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Subtotal</span>
                <span className="font-price font-medium text-zinc-800 dark:text-zinc-200">{formatPrice(subtotal, currency, config.usdExchangeRate)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Descuento cupón</span>
                  <span className="font-price font-medium">-{formatPrice(discountAmount, currency, config.usdExchangeRate)}</span>
                </div>
              )}
              {effectiveCredits > 0 && (
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Créditos Mis Recompensas</span>
                  <span className="font-price font-medium">-{formatPrice(effectiveCredits, currency, config.usdExchangeRate)}</span>
                </div>
              )}
              {step !== 'cart' && (
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Envío ({selectedZone?.name})</span>
                  <span className="font-price font-medium text-zinc-800 dark:text-zinc-200">
                    {shippingCost === 0 ? 'Gratis' : formatPrice(shippingCost, currency, config.usdExchangeRate)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-zinc-900 dark:text-zinc-100 pt-2 border-t border-zinc-200 dark:border-zinc-700">
                <span>Total</span>
                <span className="font-price">
                  {formatPrice(step === 'cart' ? subtotal : total, currency, config.usdExchangeRate)}
                </span>
              </div>
            </div>

            {step === 'cart' && (
              <div className="space-y-2">
                {!user && (
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      Inicia sesión para finalizar tu compra
                    </span>
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="px-2.5 py-1 rounded bg-amber-700 text-white font-medium shrink-0 cursor-pointer"
                    >
                      Ingresar
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleOpenShipping}
                  className="w-full py-3 min-h-[44px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Continuar al checkout
                </button>
              </div>
            )}

            {step === 'shipping' && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="py-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
                >
                  Volver al carrito
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!customerName.trim() || !customerPhone.trim()) {
                      pushToast('error', 'Completa tu nombre y teléfono.');
                      return;
                    }
                    if (selectedZone?.id !== 'retiro-tienda' && !shippingAddress.trim()) {
                      pushToast('error', 'Ingresa tu dirección de entrega.');
                      return;
                    }
                    setStep('payment');
                  }}
                  className="py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Ir al pago
                </button>
              </div>
            )}

            {step === 'payment' && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setStep('shipping')}
                  className="py-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
                >
                  Atrás
                </button>
                <button
                  type="button"
                  disabled={submitting || uploadingProof}
                  onClick={handleConfirmOrder}
                  className="py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Procesando...' : 'Confirmar pedido'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
