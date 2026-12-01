import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Edit3,
  Lock,
  Megaphone,
  Package,
  Plus,
  ShoppingCart,
  Store as StoreIcon,
  Trash2,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { OrderStatus, Product } from '../types';
import {
  formatDateCR,
  formatPrice,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PRODUCT_CONDITION_LABELS,
  safeUrl,
} from '../utils/format';
import { SELLER_PRODUCT_TYPES } from '../data/defaults';
import { ProductEditorModal } from './ProductEditorModal';
import { AdsManagerSection } from './AdsManagerSection';

type SellerTab = 'products' | 'orders' | 'customers' | 'metrics' | 'ads' | 'store';

export function SellerAdminPanel() {
  const {
    user,
    isAdmin,
    signInWithGoogle,
    myStore,
    myStores,
    stores,
    allSellerProducts,
    sellerOrders,
    allOrders,
    config,
    currency,
    createSellerStore,
    saveStoreSettings,
    saveProduct,
    deleteProduct,
    updateOrderStatus,
  } = useStore();

  const [tab, setTab] = useState<SellerTab>('products');
  const [storeFilterId, setStoreFilterId] = useState<string>('all');

  // Seller Onboarding Form State
  const [storeName, setStoreName] = useState('');
  const [storeDesc, setStoreDesc] = useState('');
  const [nicheCategory, setNicheCategory] = useState<string>(SELLER_PRODUCT_TYPES[0]);
  const [whatsapp, setWhatsapp] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [physicalAddress, setPhysicalAddress] = useState('');
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [sinpePhone, setSinpePhone] = useState('');
  const [sinpeName, setSinpeName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [accentColor, setAccentColor] = useState('#0F766E');

  // Product Editor State
  const [editingProd, setEditingProd] = useState<Partial<Product> | null>(null);

  // Store Settings draft
  const activeStore = myStore || (isAdmin ? stores[0] : null);
  const [storeDraft, setStoreDraft] = useState<Record<string, unknown> | null>(null);

  const myStoreIds = useMemo(() => new Set(myStores.map((s) => s.id)), [myStores]);

  const visibleProducts = useMemo(() => {
    const base = isAdmin
      ? allSellerProducts
      : myStores.length > 0
      ? allSellerProducts.filter((p) => p.sellerId === user?.uid || myStoreIds.has(p.storeId))
      : [];
    if (isAdmin && storeFilterId !== 'all') {
      return base.filter((p) => p.storeId === storeFilterId);
    }
    return base;
  }, [isAdmin, allSellerProducts, myStores.length, myStoreIds, user?.uid, storeFilterId]);

  const visibleOrders = useMemo(() => {
    if (isAdmin) return allOrders;
    if (myStores.length === 0 || !user) return [];
    return sellerOrders.filter((o) => o.sellerId === user.uid || myStoreIds.has(o.storeId));
  }, [isAdmin, allOrders, sellerOrders, myStores.length, myStoreIds, user]);

  // Simple summary numbers (no bloated charts or unnecessary stats)
  const simpleSummary = useMemo(() => {
    let totalSales = 0;
    let pendingOrders = 0;

    for (const o of visibleOrders) {
      if (o.orderStatus === 'pendiente' || o.orderStatus === 'pago_pendiente' || o.orderStatus === 'en_preparacion') {
        pendingOrders++;
      }
      if (o.orderStatus !== 'cancelado' && o.orderStatus !== 'devuelto') {
        totalSales += o.total;
      }
    }

    const activeProductsCount = visibleProducts.filter((p) => p.status === 'published').length;

    return {
      totalSales,
      pendingOrders,
      activeProductsCount,
    };
  }, [visibleOrders, visibleProducts]);

  const storeCustomers = useMemo(() => {
    const map = new Map<
      string,
      {
        customerId: string;
        customerName: string;
        customerPhone: string;
        customerEmail?: string;
        ordersCount: number;
        totalSpent: number;
      }
    >();
    for (const o of visibleOrders) {
      const existing = map.get(o.customerId) || {
        customerId: o.customerId,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        customerEmail: o.customerEmail,
        ordersCount: 0,
        totalSpent: 0,
      };
      existing.ordersCount += 1;
      existing.totalSpent += o.total;
      map.set(o.customerId, existing);
    }
    return Array.from(map.values());
  }, [visibleOrders]);

  const openCreateProductModal = () => {
    setEditingProd({
      storeId: activeStore?.id,
      sellerId: user?.uid,
      name: '',
      shortDescription: '',
      description: '',
      sku: `ART-${Date.now().toString().slice(-4)}`,
      category: activeStore?.nicheCategory || 'General',
      condition: 'nuevo',
      brand: activeStore?.name || '',
      price: 15000,
      salePrice: 0,
      cost: 0,
      stock: 10,
      minStockAlert: 3,
      images: ['/src/assets/images/perfume_golden_luxury_1795989674486.jpg'],
      status: 'published',
      featured: false,
      isDailyDeal: false,
      variants: [],
    });
  };

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950/40 flex items-center justify-center text-teal-700 dark:text-teal-400">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold">Panel privado del vendedor</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Solo el dueño del perfil puede acceder aquí. Inicia sesión con tu cuenta para administrar tus artículos y ventas.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
        >
          Ingresar con Google
        </button>
      </main>
    );
  }

  // Seller Onboarding if user has no store yet and is not admin
  if (!myStore && !isAdmin) {
    return (
      <main className="max-w-xl mx-auto px-4 py-10">
        <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold">Crea tu perfil de vendedor</h1>
            <p className="text-sm text-zinc-500">
              Configura tu tienda para publicar artículos y gestionar tus ventas de forma privada.
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!storeName.trim()) return;
              await createSellerStore({
                name: storeName,
                description: storeDesc || 'Tienda en Kora Mercado',
                nicheCategory,
                whatsapp: whatsapp || sinpePhone,
                contactEmail: contactEmail || user.email || '',
                physicalAddress,
                deliveryEnabled,
                sinpePhone: sinpePhone || whatsapp,
                sinpeName: sinpeName || storeName,
                bankAccount,
                accentColor,
              });
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold mb-1">Tipo de productos o servicios</label>
              <select
                value={nicheCategory}
                onChange={(e) => setNicheCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              >
                {SELLER_PRODUCT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Nombre de tu tienda</label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Ej. Perfumes Cristian"
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">WhatsApp del vendedor</label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="8888-0000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Correo de contacto</label>
                <input
                  type="email"
                  value={contactEmail || user.email || ''}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Lugar o ubicación</label>
              <input
                type="text"
                value={physicalAddress}
                onChange={(e) => setPhysicalAddress(e.target.value)}
                placeholder="Ej. Heredia Centro / Escazú"
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Descripción breve</label>
              <textarea
                rows={2}
                value={storeDesc}
                onChange={(e) => setStoreDesc(e.target.value)}
                placeholder="Qué vendes en tu perfil..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Teléfono SINPE Móvil</label>
                <input
                  type="tel"
                  value={sinpePhone}
                  onChange={(e) => setSinpePhone(e.target.value)}
                  placeholder="8888-0000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Titular SINPE</label>
                <input
                  type="text"
                  value={sinpeName}
                  onChange={(e) => setSinpeName(e.target.value)}
                  placeholder="Nombre del titular"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-semibold mb-1">Cuenta IBAN (opcional)</label>
                <input
                  type="text"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  placeholder="CR00..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Color de perfil</label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-11 rounded-lg border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={deliveryEnabled}
                onChange={(e) => setDeliveryEnabled(e.target.checked)}
              />
              <span>Ofrezco envíos a domicilio</span>
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              Crear mi tienda
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Strict ownership check
  if (activeStore && activeStore.ownerId !== user.uid && !isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="w-10 h-10 mx-auto text-rose-600" />
        <h1 className="font-display text-xl font-bold">Acceso restringido</h1>
        <p className="text-sm text-zinc-500">Solo el dueño de este perfil puede gestionar sus ventas y productos.</p>
      </main>
    );
  }

  const navButtons: Array<{ id: SellerTab; label: string; icon: React.ReactNode }> = [
    { id: 'products', label: 'Artículos en venta', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: 'Ventas y pedidos', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'customers', label: 'Clientes', icon: <Users className="w-4 h-4" /> },
    { id: 'metrics', label: 'Métricas', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'ads', label: 'Publicidad', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'store', label: 'Mi tienda', icon: <StoreIcon className="w-4 h-4" /> },
  ];

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-28 space-y-6">
      {/* Simple Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-teal-700 dark:text-teal-400 font-medium">
            Mi Perfil de Ventas
          </p>
          <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
            {activeStore?.name || 'Mi Tienda'}
          </h1>
        </div>
      </div>

      {/* Clean horizontal action bar */}
      <nav className="flex items-center gap-2 overflow-x-auto pb-1">
        {navButtons.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={openCreateProductModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl border border-teal-700/40 dark:border-teal-500/40 text-teal-700 dark:text-teal-400 bg-teal-50/50 dark:bg-teal-950/20 hover:bg-teal-100/60 dark:hover:bg-teal-950/40 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Crear nuevo artículo</span>
        </button>
      </nav>

      {/* 1. ARTÍCULOS EN VENTA (Default & clean card layout) */}
      {tab === 'products' && (
        <section className="space-y-4">
          {isAdmin && stores.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setStoreFilterId('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  storeFilterId === 'all'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Todas las tiendas ({allSellerProducts.length})
              </button>
              {stores.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStoreFilterId(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                    storeFilterId === s.id
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {visibleProducts.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
              <Package className="w-10 h-10 mx-auto text-zinc-400" />
              <p className="text-sm font-semibold">Aún no tienes artículos publicados</p>
              <p className="text-xs text-zinc-500">Toca el botón "+" en la esquina inferior para publicar tu primer producto.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleProducts.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-zinc-100 dark:bg-zinc-900">
                    <img
                      src={safeUrl(p.images[0])}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {p.status !== 'published' && (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/75 text-white text-[11px] font-medium capitalize">
                        {p.status === 'archived' ? 'Pausado' : 'Borrador'}
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 line-clamp-2">
                        {p.name}
                      </h3>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {PRODUCT_CONDITION_LABELS[p.condition || 'nuevo']} · {p.category}
                      </p>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-price text-base font-semibold text-zinc-800 dark:text-zinc-100">
                          {formatPrice(p.salePrice && p.salePrice > 0 ? p.salePrice : p.price, currency, config.usdExchangeRate)}
                        </span>
                        <span className="text-zinc-500 tabular-nums">
                          {p.stock} disp.
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => setEditingProd(p)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          saveProduct({
                            ...p,
                            status: p.status === 'published' ? 'archived' : 'published',
                          })
                        }
                        className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
                      >
                        {p.status === 'published' ? 'Pausar' : 'Activar'}
                      </button>
                      <button
                        type="button"
                        aria-label="Eliminar producto"
                        onClick={() => deleteProduct(p.id)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. VENTAS Y PEDIDOS */}
      {tab === 'orders' && (
        <section className="space-y-4">
          {visibleOrders.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
              Aún no tienes ventas registradas.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleOrders
                .slice()
                .reverse()
                .map((ord) => (
                  <div
                    key={ord.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                      <div>
                        <p className="text-sm font-bold">
                          #{ord.orderNumber} · {ord.customerName}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {formatDateCR(ord.createdAt)} · Tel: {ord.customerPhone} · {PAYMENT_METHOD_LABELS[ord.paymentMethod]}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-semibold font-price text-zinc-800 dark:text-zinc-100">
                          {formatPrice(ord.total, currency, config.usdExchangeRate)}
                        </p>
                        <p className="text-xs text-teal-700 dark:text-teal-400 font-semibold">
                          {ORDER_STATUS_LABELS[ord.orderStatus]}
                        </p>
                      </div>
                    </div>

                    <div className="text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
                      {ord.items.map((it, i) => (
                        <p key={i}>
                          {it.quantity}x {it.name}
                        </p>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <div className="text-xs">
                        {safeUrl(ord.paymentProofUrl) ? (
                          <a
                            href={safeUrl(ord.paymentProofUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-teal-700 dark:text-teal-400 font-medium underline"
                          >
                            Ver comprobante
                          </a>
                        ) : (
                          <span className="text-zinc-400">Sin comprobante</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {ord.paymentStatus !== 'confirmed' &&
                          ord.orderStatus !== 'cancelado' &&
                          ord.orderStatus !== 'devuelto' && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(ord.id, 'pago_confirmado')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Confirmar pago</span>
                            </button>
                          )}

                        <select
                          value={ord.orderStatus}
                          disabled={ord.orderStatus === 'cancelado' || ord.orderStatus === 'devuelto'}
                          onChange={(e) => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                          className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                        >
                          {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </section>
      )}

      {/* 3. CLIENTES */}
      {tab === 'customers' && (
        <section className="space-y-4">
          {storeCustomers.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
              Tus compradores aparecerán aquí cuando realicen pedidos.
            </div>
          ) : (
            <div className="bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800">
              {storeCustomers.map((c) => (
                <div key={c.customerId} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{c.customerName}</p>
                    <p className="text-xs text-zinc-500 font-mono-num">
                      {c.customerPhone} {c.customerEmail ? `· ${c.customerEmail}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold font-price text-zinc-800 dark:text-zinc-100">
                      {formatPrice(c.totalSpent, currency, config.usdExchangeRate)}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {c.ordersCount} {c.ordersCount === 1 ? 'compra' : 'compras'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. MÉTRICAS SIMPLES (Sin gráficas pesadas ni datos innecesarios) */}
      {tab === 'metrics' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500">Total en ventas</p>
              <p className="font-price text-2xl font-semibold text-zinc-800 dark:text-zinc-100">
                {formatPrice(simpleSummary.totalSales, currency, config.usdExchangeRate)}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500">Pedidos por atender</p>
              <p className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-white">
                {simpleSummary.pendingOrders}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500">Artículos en venta</p>
              <p className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-white">
                {simpleSummary.activeProductsCount}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 5. PUBLICIDAD PAGA Y GANANCIAS */}
      {tab === 'ads' && <AdsManagerSection />}

      {/* 6. MI TIENDA (Configuración esencial) */}
      {tab === 'store' && activeStore && (
        <section>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!storeDraft) return;
              await saveStoreSettings(activeStore.id, storeDraft);
              setStoreDraft(null);
            }}
            className="p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4"
          >
            <h2 className="font-display text-lg font-bold">Datos de tu tienda</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nombre comercial</label>
                <input
                  type="text"
                  defaultValue={activeStore.name}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tipo de productos / servicios</label>
                <input
                  type="text"
                  defaultValue={activeStore.nicheCategory || ''}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), nicheCategory: e.target.value }))}
                  placeholder="Ej. Artículos de belleza, Herramientas, Mascotas"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Descripción</label>
                <textarea
                  rows={2}
                  defaultValue={activeStore.description}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), description: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">WhatsApp del vendedor</label>
                <input
                  type="tel"
                  defaultValue={activeStore.whatsapp || activeStore.sinpePhone || ''}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), whatsapp: e.target.value }))}
                  placeholder="8888-0000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Correo de contacto</label>
                <input
                  type="email"
                  defaultValue={activeStore.contactEmail || ''}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), contactEmail: e.target.value }))}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Lugar o ubicación</label>
                <input
                  type="text"
                  defaultValue={activeStore.physicalAddress || ''}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), physicalAddress: e.target.value }))}
                  placeholder="Ej. San José Centro / Heredia"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Teléfono SINPE Móvil</label>
                <input
                  type="text"
                  defaultValue={activeStore.sinpePhone || ''}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), sinpePhone: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Titular SINPE</label>
                <input
                  type="text"
                  defaultValue={activeStore.sinpeName || ''}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), sinpeName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Cuenta IBAN</label>
                <input
                  type="text"
                  defaultValue={activeStore.bankAccount || ''}
                  onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), bankAccount: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    defaultChecked={activeStore.deliveryEnabled}
                    onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), deliveryEnabled: e.target.checked }))}
                  />
                  <span>Ofrece envíos</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    defaultChecked={activeStore.codEnabled}
                    onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), codEnabled: e.target.checked }))}
                  />
                  <span>Pago contra entrega</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    defaultChecked={activeStore.pickupEnabled}
                    onChange={(e) => setStoreDraft((d) => ({ ...(d || {}), pickupEnabled: e.target.checked }))}
                  />
                  <span>Retiro en tienda</span>
                </label>
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
            >
              Guardar cambios
            </button>
          </form>
        </section>
      )}

      {/* FLOATING "+" BUTTON IN BOTTOM RIGHT CORNER */}
      {!editingProd && (
        <button
          type="button"
          onClick={openCreateProductModal}
          aria-label="Crear nuevo producto"
          title="Crear nuevo producto"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 w-14 h-14 rounded-full bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white shadow-xl hover:shadow-2xl flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-7 h-7" />
        </button>
      )}

      {/* PRODUCT EDITOR MODAL */}
      <ProductEditorModal
        product={editingProd}
        activeStore={activeStore}
        onClose={() => setEditingProd(null)}
      />
    </main>
  );
}
