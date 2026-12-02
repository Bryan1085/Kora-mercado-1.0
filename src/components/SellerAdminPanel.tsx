import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  Eye,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Store as StoreIcon,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import type { OrderStatus, SellerAgendaItem, SellerContact, Store } from '../types';
import { SELLER_PRODUCT_TYPES } from '../data/defaults';
import { AiCreatorChat, type StoreCreatorDraft } from './AiCreatorChat';
import {
  buildWhatsAppUrl,
  formatDateCR,
  formatPrice,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  safeUrl,
} from '../utils/format';

type PanelTab = 'stats' | 'orders' | 'customers' | 'agenda';

interface ContactDraft {
  id?: string;
  name: string;
  phone: string;
  email: string;
  clientType: 'real' | 'potential';
  interest: string;
  notes: string;
  source: 'manual' | 'order' | 'chat';
}

interface AgendaDraft {
  id?: string;
  title: string;
  contactId: string;
  contactName: string;
  contactPhone: string;
  dueDate: string;
  priority: 'normal' | 'alta';
  status: 'pendiente' | 'completada';
  notes: string;
}

function getDefaultAgendaDateTime(): string {
  const now = new Date();
  now.setHours(now.getHours() + 2, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
}

function formatAgendaDate(value: string): string {
  if (!value) return 'Sin fecha';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('es-CR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function SellerAdminPanel() {
  const {
    user,
    isAdmin,
    signInWithGoogle,
    myStores,
    stores,
    products,
    allSellerProducts,
    sellerOrders,
    allOrders,
    directChats,
    deletedProducts,
    sellerContacts,
    sellerAgenda,
    config,
    currency,
    createSellerStore,
    updateOrderStatus,
    saveSellerContact,
    deleteSellerContact,
    saveSellerAgendaItem,
    deleteSellerAgendaItem,
  } = useStore();

  // Always start on the store picker when entering Panel
  const [selectedPanelStoreId, setSelectedPanelStoreId] = useState<string | null>(null);
  const [tab, setTab] = useState<PanelTab>('stats');

  // Seller Onboarding Form State (when user has 0 stores yet)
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
  const [panelStoreMode, setPanelStoreMode] = useState<'ai' | 'form'>('ai');

  // Contacts CRM UI State
  const [contactFilter, setContactFilter] = useState<'all' | 'real' | 'potential'>('all');
  const [contactSearch, setContactSearch] = useState('');
  const [contactDraft, setContactDraft] = useState<ContactDraft | null>(null);
  const [savingContact, setSavingContact] = useState(false);

  // Agenda UI State
  const [agendaFilter, setAgendaFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const [agendaDraft, setAgendaDraft] = useState<AgendaDraft | null>(null);
  const [savingAgenda, setSavingAgenda] = useState(false);

  useRegisterBackHandler(Boolean(selectedPanelStoreId), () => setSelectedPanelStoreId(null), 'subview');
  useRegisterBackHandler(Boolean(contactDraft), () => setContactDraft(null), 'modal');
  useRegisterBackHandler(Boolean(agendaDraft), () => setAgendaDraft(null), 'modal');

  const availableStores = useMemo<Store[]>(() => {
    if (isAdmin) {
      const ownedSet = new Set(myStores.map((s) => s.id));
      const others = stores.filter((s) => !ownedSet.has(s.id));
      return [...myStores, ...others];
    }
    return myStores;
  }, [isAdmin, myStores, stores]);

  const selectedStore = useMemo(
    () => availableStores.find((s) => s.id === selectedPanelStoreId) || null,
    [availableStores, selectedPanelStoreId]
  );

  // Combine live published + seller products safely (deduped)
  const allKnownProducts = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    for (const p of products) map.set(p.id, p);
    for (const p of allSellerProducts) map.set(p.id, p);
    return Array.from(map.values());
  }, [products, allSellerProducts]);

  const ordersPool = useMemo(() => {
    const map = new Map<string, (typeof sellerOrders)[number]>();
    if (isAdmin) {
      for (const o of allOrders) map.set(o.id, o);
    }
    for (const o of sellerOrders) map.set(o.id, o);
    return Array.from(map.values());
  }, [isAdmin, allOrders, sellerOrders]);

  // Per-store quick stats for the Store Picker cards
  const storeQuickStats = useMemo(() => {
    const stats = new Map<
      string,
      { revenue: number; ordersCount: number; views: number; contacts: number; pendingAgenda: number; deleted: number }
    >();

    for (const s of availableStores) {
      stats.set(s.id, { revenue: 0, ordersCount: 0, views: 0, contacts: 0, pendingAgenda: 0, deleted: 0 });
    }

    for (const o of ordersPool) {
      const entry = stats.get(o.storeId);
      if (!entry) continue;
      if (o.orderStatus !== 'cancelado' && o.orderStatus !== 'devuelto') {
        entry.revenue += o.total;
        entry.ordersCount += 1;
      }
    }

    for (const p of allKnownProducts) {
      const entry = stats.get(p.storeId);
      if (!entry) continue;
      entry.views += Math.max(0, Number(p.viewsCount) || 0);
    }

    for (const d of deletedProducts) {
      const entry = stats.get(d.storeId);
      if (!entry) continue;
      entry.views += Math.max(0, Number(d.viewsCount) || 0);
      entry.deleted += 1;
    }

    for (const c of sellerContacts) {
      const entry = stats.get(c.storeId);
      if (entry) entry.contacts += 1;
    }

    for (const a of sellerAgenda) {
      const entry = stats.get(a.storeId);
      if (entry && a.status === 'pendiente') entry.pendingAgenda += 1;
    }

    return stats;
  }, [availableStores, ordersPool, allKnownProducts, deletedProducts, sellerContacts, sellerAgenda]);

  // Selected store scoped data
  const storeOrders = useMemo(() => {
    if (!selectedStore) return [];
    return ordersPool.filter((o) => o.storeId === selectedStore.id);
  }, [selectedStore, ordersPool]);

  const storeProductsForAnalytics = useMemo(() => {
    if (!selectedStore) return [];
    return allKnownProducts.filter((p) => p.storeId === selectedStore.id);
  }, [selectedStore, allKnownProducts]);

  const storeDeletedProducts = useMemo(() => {
    if (!selectedStore) return [];
    return deletedProducts
      .filter((d) => d.storeId === selectedStore.id)
      .slice()
      .reverse();
  }, [selectedStore, deletedProducts]);

  const storeContacts = useMemo(() => {
    if (!selectedStore) return [];
    return sellerContacts.filter((c) => c.storeId === selectedStore.id);
  }, [selectedStore, sellerContacts]);

  const storeAgendaItems = useMemo(() => {
    if (!selectedStore) return [];
    return sellerAgenda
      .filter((a) => a.storeId === selectedStore.id)
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [selectedStore, sellerAgenda]);

  // Statistics & Rankings for selected store
  const storeAnalytics = useMemo(() => {
    if (!selectedStore) {
      return {
        totalRevenue: 0,
        totalUnitsSold: 0,
        totalOrders: 0,
        pendingOrders: 0,
        totalViews: 0,
        topSoldProducts: [] as Array<{
          productId: string;
          name: string;
          sku: string;
          unitsSold: number;
          revenue: number;
          isDeleted: boolean;
        }>,
        mostVisitedProducts: [] as Array<{
          productId: string;
          name: string;
          category: string;
          viewsCount: number;
          salesCount: number;
          isDeleted: boolean;
        }>,
      };
    }

    let totalRevenue = 0;
    let totalOrders = 0;
    let pendingOrders = 0;
    const soldMap = new Map<
      string,
      { productId: string; name: string; sku: string; unitsSold: number; revenue: number; isDeleted: boolean }
    >();

    for (const o of storeOrders) {
      if (o.orderStatus === 'pendiente' || o.orderStatus === 'pago_pendiente' || o.orderStatus === 'en_preparacion') {
        pendingOrders += 1;
      }
      if (o.orderStatus === 'cancelado' || o.orderStatus === 'devuelto') continue;
      totalRevenue += o.total;
      totalOrders += 1;

      for (const item of o.items) {
        const current = soldMap.get(item.productId) || {
          productId: item.productId,
          name: item.name,
          sku: '',
          unitsSold: 0,
          revenue: 0,
          isDeleted: false,
        };
        current.unitsSold += item.quantity;
        current.revenue += item.unitPrice * item.quantity;
        soldMap.set(item.productId, current);
      }
    }

    // Merge baseline salesCount from active and deleted products when not already counted in orders
    for (const p of storeProductsForAnalytics) {
      const existing = soldMap.get(p.id);
      const effPrice = p.salePrice && p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
      if (existing) {
        existing.sku = p.sku;
        if ((p.salesCount || 0) > existing.unitsSold) {
          const diff = (p.salesCount || 0) - existing.unitsSold;
          existing.unitsSold = p.salesCount || 0;
          existing.revenue += diff * effPrice;
        }
      } else if ((p.salesCount || 0) > 0) {
        soldMap.set(p.id, {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          unitsSold: p.salesCount,
          revenue: p.salesCount * effPrice,
          isDeleted: false,
        });
      }
    }

    for (const d of storeDeletedProducts) {
      const existing = soldMap.get(d.productId);
      if (existing) {
        existing.sku = existing.sku || d.sku;
        existing.isDeleted = true;
      } else if ((d.salesCount || 0) > 0) {
        soldMap.set(d.productId, {
          productId: d.productId,
          name: d.name,
          sku: d.sku,
          unitsSold: d.salesCount,
          revenue: d.salesCount * (d.price || 0),
          isDeleted: true,
        });
      }
    }

    const topSoldProducts = Array.from(soldMap.values()).sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue);
    const totalUnitsSold = topSoldProducts.reduce((sum, item) => sum + item.unitsSold, 0);

    const visitedList: Array<{
      productId: string;
      name: string;
      category: string;
      viewsCount: number;
      salesCount: number;
      isDeleted: boolean;
    }> = [
      ...storeProductsForAnalytics.map((p) => ({
        productId: p.id,
        name: p.name,
        category: p.category,
        viewsCount: Math.max(0, Number(p.viewsCount) || 0),
        salesCount: Math.max(0, Number(p.salesCount) || 0),
        isDeleted: false,
      })),
      ...storeDeletedProducts.map((d) => ({
        productId: d.productId,
        name: d.name,
        category: d.category,
        viewsCount: Math.max(0, Number(d.viewsCount) || 0),
        salesCount: Math.max(0, Number(d.salesCount) || 0),
        isDeleted: true,
      })),
    ].sort((a, b) => b.viewsCount - a.viewsCount || b.salesCount - a.salesCount);

    const totalViews = visitedList.reduce((sum, item) => sum + item.viewsCount, 0);

    return {
      totalRevenue,
      totalUnitsSold,
      totalOrders,
      pendingOrders,
      totalViews,
      topSoldProducts,
      mostVisitedProducts: visitedList,
    };
  }, [selectedStore, storeOrders, storeProductsForAnalytics, storeDeletedProducts]);

  // Auto-detected potential/real leads from Orders & Direct Chats not yet saved in sellerContacts
  const suggestedLeads = useMemo(() => {
    if (!selectedStore) return [];
    const savedKeySet = new Set(
      storeContacts.map((c) => `${c.name.trim().toLowerCase()}|${(c.phone || '').replace(/\D/g, '')}`)
    );
    const savedNamesSet = new Set(storeContacts.map((c) => c.name.trim().toLowerCase()));

    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        email: string;
        clientType: 'real' | 'potential';
        interest: string;
        source: 'order' | 'chat';
        ordersCount: number;
        totalSpent: number;
      }
    >();

    for (const o of storeOrders) {
      const cleanName = o.customerName.trim();
      const cleanPhone = (o.customerPhone || '').trim();
      const key = `${cleanName.toLowerCase()}|${cleanPhone.replace(/\D/g, '')}`;
      if (savedKeySet.has(key) || savedNamesSet.has(cleanName.toLowerCase())) continue;

      const existing = map.get(key) || {
        key,
        name: cleanName,
        phone: cleanPhone,
        email: o.customerEmail || '',
        clientType: 'real' as const,
        interest: o.items.map((i) => i.name).slice(0, 2).join(', '),
        source: 'order' as const,
        ordersCount: 0,
        totalSpent: 0,
      };
      existing.ordersCount += 1;
      existing.totalSpent += o.total;
      map.set(key, existing);
    }

    for (const ch of directChats) {
      if (ch.storeId !== selectedStore.id) continue;
      const cleanName = (ch.buyerName || 'Cliente de chat').trim();
      if (savedNamesSet.has(cleanName.toLowerCase())) continue;
      const key = `chat-${ch.buyerId}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: cleanName,
          phone: '',
          email: '',
          clientType: 'potential',
          interest: ch.productName || 'Consulta por chat',
          source: 'chat',
          ordersCount: 0,
          totalSpent: 0,
        });
      }
    }

    return Array.from(map.values());
  }, [selectedStore, storeContacts, storeOrders, directChats]);

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    return storeContacts.filter((c) => {
      if (contactFilter !== 'all' && c.clientType !== contactFilter) return false;
      if (!q) return true;
      const hay = `${c.name} ${c.phone || ''} ${c.email || ''} ${c.interest || ''} ${c.notes || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [storeContacts, contactFilter, contactSearch]);

  const filteredAgenda = useMemo(() => {
    return storeAgendaItems.filter((a) => {
      if (agendaFilter === 'pending') return a.status === 'pendiente';
      if (agendaFilter === 'completed') return a.status === 'completada';
      return true;
    });
  }, [storeAgendaItems, agendaFilter]);

  const openContactModal = (prefill?: Partial<ContactDraft>) => {
    setContactDraft({
      id: prefill?.id,
      name: prefill?.name || '',
      phone: prefill?.phone || '',
      email: prefill?.email || '',
      clientType: prefill?.clientType || 'potential',
      interest: prefill?.interest || '',
      notes: prefill?.notes || '',
      source: prefill?.source || 'manual',
    });
  };

  const openEditContactModal = (contact: SellerContact) => {
    setContactDraft({
      id: contact.id,
      name: contact.name,
      phone: contact.phone || '',
      email: contact.email || '',
      clientType: contact.clientType,
      interest: contact.interest || '',
      notes: contact.notes || '',
      source: contact.source,
    });
  };

  const openAgendaModal = (prefill?: Partial<AgendaDraft>) => {
    setAgendaDraft({
      id: prefill?.id,
      title: prefill?.title || '',
      contactId: prefill?.contactId || '',
      contactName: prefill?.contactName || '',
      contactPhone: prefill?.contactPhone || '',
      dueDate: prefill?.dueDate || getDefaultAgendaDateTime(),
      priority: prefill?.priority || 'normal',
      status: prefill?.status || 'pendiente',
      notes: prefill?.notes || '',
    });
  };

  const openEditAgendaModal = (item: SellerAgendaItem) => {
    setAgendaDraft({
      id: item.id,
      title: item.title,
      contactId: item.contactId || '',
      contactName: item.contactName || '',
      contactPhone: item.contactPhone || '',
      dueDate: item.dueDate,
      priority: item.priority,
      status: item.status,
      notes: item.notes || '',
    });
  };

  const handleSaveContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStore || !contactDraft || savingContact) return;
    setSavingContact(true);
    try {
      const ok = await saveSellerContact({
        id: contactDraft.id,
        storeId: selectedStore.id,
        name: contactDraft.name,
        phone: contactDraft.phone,
        email: contactDraft.email,
        clientType: contactDraft.clientType,
        interest: contactDraft.interest,
        notes: contactDraft.notes,
        source: contactDraft.source,
      });
      if (ok) setContactDraft(null);
    } finally {
      setSavingContact(false);
    }
  };

  const handleSaveAgendaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStore || !agendaDraft || savingAgenda) return;
    setSavingAgenda(true);
    try {
      const ok = await saveSellerAgendaItem({
        id: agendaDraft.id,
        storeId: selectedStore.id,
        title: agendaDraft.title,
        contactId: agendaDraft.contactId,
        contactName: agendaDraft.contactName,
        contactPhone: agendaDraft.contactPhone,
        dueDate: agendaDraft.dueDate,
        priority: agendaDraft.priority,
        status: agendaDraft.status,
        notes: agendaDraft.notes,
      });
      if (ok) setAgendaDraft(null);
    } finally {
      setSavingAgenda(false);
    }
  };

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950/40 flex items-center justify-center text-teal-700 dark:text-teal-400">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          Panel privado de estadísticas y clientes
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Inicia sesión con tu cuenta de Google para consultar métricas de tus tiendas, historial de ventas, contactos y agenda.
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

  // First-time seller store creation if user owns no stores and is not admin
  if (availableStores.length === 0) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          <div className="px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                {panelStoreMode === 'ai' && <Sparkles className="w-5 h-5 text-teal-600" />}
                <span>
                  {panelStoreMode === 'ai' ? 'Crea tu tienda con ayuda de la IA' : 'Crea tu tienda primero'}
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                Una vez creada tu tienda podrás ver aquí sus estadísticas, historial de ventas, contactos y agenda de clientes.
              </p>
            </div>
            {panelStoreMode === 'form' && (
              <button
                type="button"
                onClick={() => setPanelStoreMode('ai')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-700/30 text-teal-700 dark:text-teal-400 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/30 shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Asistente IA</span>
              </button>
            )}
          </div>

          {panelStoreMode === 'ai' ? (
            <div className="h-[540px] flex flex-col">
              <AiCreatorChat
                flow="store"
                defaultEmail={user.email || ''}
                onSwitchToForm={(raw) => {
                  const draft = raw as StoreCreatorDraft;
                  setStoreName(draft.name || '');
                  setStoreDesc(draft.description || '');
                  if (draft.nicheCategory) setNicheCategory(draft.nicheCategory);
                  setWhatsapp(draft.whatsapp || '');
                  setPhysicalAddress(draft.physicalAddress || '');
                  setDeliveryEnabled(draft.deliveryEnabled ?? true);
                  setSinpePhone(draft.sinpePhone || draft.whatsapp || '');
                  setSinpeName(draft.sinpeName || draft.name || '');
                  setAccentColor(draft.accentColor || '#0F766E');
                  setPanelStoreMode('form');
                }}
                onSaveStore={async (draft) => {
                  const newId = await createSellerStore({
                    name: draft.name.trim(),
                    description: draft.description.trim() || 'Tienda en Kora Mercado',
                    nicheCategory: draft.nicheCategory.trim() || nicheCategory,
                    whatsapp: (draft.whatsapp || draft.sinpePhone).trim(),
                    contactEmail: contactEmail || user.email || '',
                    physicalAddress: draft.physicalAddress.trim(),
                    deliveryEnabled: draft.deliveryEnabled,
                    sinpePhone: (draft.sinpePhone || draft.whatsapp).trim(),
                    sinpeName: (draft.sinpeName || draft.name).trim(),
                    bankAccount,
                    accentColor: draft.accentColor || '#0F766E',
                  });
                  if (newId) {
                    setSelectedPanelStoreId(newId);
                  }
                }}
              />
            </div>
          ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!storeName.trim()) return;
              const newId = await createSellerStore({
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
              if (newId) {
                setSelectedPanelStoreId(newId);
              }
            }}
            className="p-6 sm:p-8 space-y-4"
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
          )}
        </div>
      </main>
    );
  }

  // STEP 1: Store Picker First (Always shown first when entering Panel)
  if (!selectedStore) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-28 space-y-6">
        <header className="space-y-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-5">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Centro de Estadísticas, Clientes y Agenda
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-zinc-100">
            ¿De cuál de tus tiendas quieres ver las estadísticas y agenda?
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            Selecciona una tienda para revisar ventas, visitas, productos eliminados, contactos de clientes reales o potenciales y seguimientos.
          </p>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {availableStores.map((store) => {
            const summary = storeQuickStats.get(store.id) || {
              revenue: 0,
              ordersCount: 0,
              views: 0,
              contacts: 0,
              pendingAgenda: 0,
              deleted: 0,
            };
            const isOwn = store.ownerId === user.uid;

            return (
              <button
                key={store.id}
                type="button"
                onClick={() => {
                  setSelectedPanelStoreId(store.id);
                  setTab('stats');
                }}
                className="group text-left p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 hover:border-teal-700 dark:hover:border-teal-500 transition-colors cursor-pointer space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
                      <StoreIcon className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {store.name}
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {store.nicheCategory || 'Comercio general'}
                        {!isOwn && isAdmin ? ' · Tienda administrada' : ''}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors shrink-0 mt-1" />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                  <div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Ingresos</p>
                    <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatPrice(summary.revenue, currency, config.usdExchangeRate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Visitas totales</p>
                    <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {summary.views.toLocaleString('es-CR')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Contactos guardados</p>
                    <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {summary.contacts}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Agenda pendiente</p>
                    <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {summary.pendingAgenda}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </main>
    );
  }

  // Strict ownership check inside selected store panel
  if (selectedStore.ownerId !== user.uid && !isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="w-10 h-10 mx-auto text-rose-600" />
        <h1 className="font-display text-xl font-bold">Acceso restringido</h1>
        <p className="text-sm text-zinc-500">Solo el dueño de esta tienda puede consultar sus estadísticas y clientes.</p>
        <button
          type="button"
          onClick={() => setSelectedPanelStoreId(null)}
          className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
        >
          Volver a mis tiendas
        </button>
      </main>
    );
  }

  const navButtons: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'stats', label: 'Estadísticas', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'orders', label: 'Ventas', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'customers', label: 'Clientes y contactos', icon: <Users className="w-4 h-4" /> },
    { id: 'agenda', label: 'Agenda', icon: <Calendar className="w-4 h-4" /> },
  ];

  const pendingAgendaCount = storeAgendaItems.filter((a) => a.status === 'pendiente').length;
  const realContactsCount = storeContacts.filter((c) => c.clientType === 'real').length;
  const potentialContactsCount = storeContacts.filter((c) => c.clientType === 'potential').length;

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-28 space-y-6">
      {/* Header with back-to-stores button */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setSelectedPanelStoreId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Cambiar tienda</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {selectedStore.name}
            </h1>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {selectedStore.nicheCategory || 'Comercio general'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
          <span>{storeContacts.length} contactos</span>
          <span aria-hidden="true">·</span>
          <span>{pendingAgendaCount} pendientes en agenda</span>
        </div>
      </header>

      {/* Clean horizontal tab bar (No for-sale product views or editors) */}
      <nav className="flex items-center gap-2 overflow-x-auto pb-1">
        {navButtons.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-teal-700 text-white'
                : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* 1. ESTADÍSTICAS (Vendidos, más visitados, eliminados — cero productos a la venta) */}
      {tab === 'stats' && (
        <section className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Ingresos registrados</p>
              <p className="font-price text-xl sm:text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatPrice(storeAnalytics.totalRevenue, currency, config.usdExchangeRate)}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {storeAnalytics.totalOrders} pedidos activos · {storeAnalytics.pendingOrders} por atender
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Productos vendidos</p>
              <p className="font-mono-num text-xl sm:text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {storeAnalytics.totalUnitsSold.toLocaleString('es-CR')} u.
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                En {storeAnalytics.topSoldProducts.length} referencias
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Visitas a publicaciones</p>
              <p className="font-mono-num text-xl sm:text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {storeAnalytics.totalViews.toLocaleString('es-CR')}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Acumulado histórico de la tienda
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-1">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Productos eliminados</p>
              <p className="font-mono-num text-xl sm:text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {storeDeletedProducts.length}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Historial archivado al borrar
              </p>
            </div>
          </div>

          {/* Analytics Rankings: Sold + Most Visited */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Productos vendidos */}
            <div className="rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <h2 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Productos vendidos
                  </h2>
                </div>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {storeAnalytics.topSoldProducts.length} registros
                </span>
              </div>

              {storeAnalytics.topSoldProducts.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Aún no hay ventas registradas para esta tienda.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {storeAnalytics.topSoldProducts.slice(0, 10).map((item, idx) => (
                    <div key={item.productId} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="w-5 text-zinc-400 font-mono-num tabular-nums shrink-0">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {item.sku ? `SKU ${item.sku}` : 'Referencia registrada'}
                            {item.isDeleted ? ' · Eliminado' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.unitsSold} u.
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {formatPrice(item.revenue, currency, config.usdExchangeRate)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Productos más visitados */}
            <div className="rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <h2 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Publicaciones más visitadas
                  </h2>
                </div>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {storeAnalytics.mostVisitedProducts.length} registros
                </span>
              </div>

              {storeAnalytics.mostVisitedProducts.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Cuando los compradores abran tus publicaciones, aquí aparecerán las visitas acumuladas.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {storeAnalytics.mostVisitedProducts.slice(0, 10).map((item, idx) => (
                    <div key={item.productId} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="w-5 text-zinc-400 font-mono-num tabular-nums shrink-0">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {item.category}
                            {item.isDeleted ? ' · Eliminado' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.viewsCount.toLocaleString('es-CR')} visitas
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {item.salesCount} {item.salesCount === 1 ? 'venta' : 'ventas'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Productos eliminados */}
          <div className="rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-zinc-500" />
                <h2 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  Historial de productos eliminados
                </h2>
              </div>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {storeDeletedProducts.length} archivados
              </span>
            </div>

            {storeDeletedProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                Los artículos que elimines desde Mi tienda quedarán registrados aquí con su último precio, visitas y ventas.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-100 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <tr>
                      <th className="px-5 py-3 font-medium">Artículo</th>
                      <th className="px-4 py-3 font-medium">Categoría</th>
                      <th className="px-4 py-3 font-medium text-right">Último precio</th>
                      <th className="px-4 py-3 font-medium text-right">Visitas</th>
                      <th className="px-4 py-3 font-medium text-right">Ventas</th>
                      <th className="px-5 py-3 font-medium text-right">Eliminado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {storeDeletedProducts.map((rec) => (
                      <tr key={rec.id}>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-zinc-900 dark:text-zinc-100">{rec.name}</p>
                          <p className="text-[11px] text-zinc-500 font-mono-num">SKU: {rec.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{rec.category}</td>
                        <td className="px-4 py-3 text-right font-price tabular-nums text-zinc-800 dark:text-zinc-200">
                          {formatPrice(rec.price, currency, config.usdExchangeRate)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                          {rec.viewsCount}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                          {rec.salesCount}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums text-zinc-500">
                          {formatDateCR(rec.deletedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. VENTAS Y PEDIDOS */}
      {tab === 'orders' && (
        <section className="space-y-4">
          {storeOrders.length === 0 ? (
            <div className="p-12 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
              Aún no hay pedidos registrados en {selectedStore.name}.
            </div>
          ) : (
            <div className="space-y-3">
              {storeOrders
                .slice()
                .reverse()
                .map((ord) => (
                  <div
                    key={ord.id}
                    className="p-5 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                      <div>
                        <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          #{ord.orderNumber} · {ord.customerName}
                        </p>
                        <p className="text-xs text-zinc-500 tabular-nums">
                          {formatDateCR(ord.createdAt)} · Tel: {ord.customerPhone} · {PAYMENT_METHOD_LABELS[ord.paymentMethod]}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-semibold font-price tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatPrice(ord.total, currency, config.usdExchangeRate)}
                        </p>
                        <p className="text-xs text-teal-700 dark:text-teal-400 font-semibold">
                          {ORDER_STATUS_LABELS[ord.orderStatus]}
                        </p>
                      </div>
                    </div>

                    <div className="text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
                      {ord.items.map((it, i) => (
                        <p key={i} className="tabular-nums">
                          {it.quantity}x {it.name}
                        </p>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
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

                        <button
                          type="button"
                          onClick={() => {
                            openContactModal({
                              name: ord.customerName,
                              phone: ord.customerPhone,
                              email: ord.customerEmail || '',
                              clientType: 'real',
                              interest: ord.items.map((i) => i.name).join(', '),
                              notes: `Pedido #${ord.orderNumber}`,
                              source: 'order',
                            });
                            setTab('customers');
                          }}
                          className="inline-flex items-center gap-1 text-zinc-700 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 font-medium cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Guardar cliente</span>
                        </button>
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

      {/* 3. CLIENTES Y CONTACTOS (CRM de clientes reales o potenciales) */}
      {tab === 'customers' && (
        <section className="space-y-5">
          {/* Top toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setContactFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  contactFilter === 'all'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Todos ({storeContacts.length})
              </button>
              <button
                type="button"
                onClick={() => setContactFilter('real')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  contactFilter === 'real'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Clientes reales ({realContactsCount})
              </button>
              <button
                type="button"
                onClick={() => setContactFilter('potential')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  contactFilter === 'potential'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Potenciales ({potentialContactsCount})
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="Buscar nombre, tel o interés..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={() => openContactModal({ clientType: 'potential' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuevo contacto</span>
              </button>
            </div>
          </div>

          {/* Saved contacts directory */}
          {filteredContacts.length === 0 ? (
            <div className="p-10 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
              <Users className="w-8 h-8 mx-auto text-zinc-400" />
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Sin contactos guardados en esta vista
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Registra clientes reales o potenciales para guardar sus teléfonos, intereses y notas de seguimiento.
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredContacts.map((contact) => {
                const waUrl = contact.phone
                  ? buildWhatsAppUrl(contact.phone, `Hola ${contact.name}, te escribo de ${selectedStore.name}`)
                  : '';
                return (
                  <div key={contact.id} className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {contact.name}
                        </p>
                        <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                          · {contact.clientType === 'real' ? 'Cliente real' : 'Cliente potencial'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {contact.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            <span>{contact.phone}</span>
                          </span>
                        )}
                        {contact.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            <span>{contact.email}</span>
                          </span>
                        )}
                      </div>

                      {contact.interest && (
                        <p className="text-xs text-zinc-700 dark:text-zinc-300">
                          Interés: {contact.interest}
                        </p>
                      )}
                      {contact.notes && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {contact.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          openAgendaModal({
                            title: `Seguimiento con ${contact.name}`,
                            contactId: contact.id,
                            contactName: contact.name,
                            contactPhone: contact.phone || '',
                          });
                          setTab('agenda');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Agendar</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Editar contacto"
                        onClick={() => openEditContactModal(contact)}
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Eliminar contacto"
                        onClick={() => void deleteSellerContact(contact.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Auto-detected buyers / chat leads not yet saved */}
          {suggestedLeads.length > 0 && (
            <div className="rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Clientes detectados en pedidos y chats
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Guárdalos con un toque en tu directorio para agendar seguimientos.
                  </p>
                </div>
                <span className="text-[11px] text-zinc-500 tabular-nums">{suggestedLeads.length}</span>
              </div>

              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {suggestedLeads.map((lead) => (
                  <div key={lead.key} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {lead.name}{' '}
                        <span className="font-normal text-zinc-500">
                          · {lead.clientType === 'real' ? 'Comprador' : 'Consulta en chat'}
                        </span>
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {lead.phone ? `${lead.phone} · ` : ''}
                        {lead.interest}
                        {lead.ordersCount > 0
                          ? ` · ${formatPrice(lead.totalSpent, currency, config.usdExchangeRate)}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void saveSellerContact({
                          storeId: selectedStore.id,
                          name: lead.name,
                          phone: lead.phone,
                          email: lead.email,
                          clientType: lead.clientType,
                          interest: lead.interest,
                          source: lead.source,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-700/40 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/30 text-xs font-semibold cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Guardar ficha</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 4. AGENDA Y SEGUIMIENTOS */}
      {tab === 'agenda' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAgendaFilter('pending')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  agendaFilter === 'pending'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Pendientes ({pendingAgendaCount})
              </button>
              <button
                type="button"
                onClick={() => setAgendaFilter('completed')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  agendaFilter === 'completed'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Completadas ({storeAgendaItems.length - pendingAgendaCount})
              </button>
              <button
                type="button"
                onClick={() => setAgendaFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  agendaFilter === 'all'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Todas ({storeAgendaItems.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => openAgendaModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva actividad</span>
            </button>
          </div>

          {filteredAgenda.length === 0 ? (
            <div className="p-10 rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
              <Calendar className="w-8 h-8 mx-auto text-zinc-400" />
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                No hay actividades en esta lista
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Programa entregas, llamadas, cotizaciones o recordatorios vinculados a tus clientes.
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredAgenda.map((item) => {
                const isDone = item.status === 'completada';
                const waUrl = item.contactPhone
                  ? buildWhatsAppUrl(item.contactPhone, `Hola ${item.contactName || ''}, sobre: ${item.title}`)
                  : '';

                return (
                  <div key={item.id} className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        aria-label={isDone ? 'Marcar como pendiente' : 'Marcar como completada'}
                        onClick={() =>
                          void saveSellerAgendaItem({
                            id: item.id,
                            storeId: item.storeId,
                            title: item.title,
                            contactId: item.contactId,
                            contactName: item.contactName,
                            contactPhone: item.contactPhone,
                            dueDate: item.dueDate,
                            priority: item.priority,
                            status: isDone ? 'pendiente' : 'completada',
                            notes: item.notes,
                          })
                        }
                        className="mt-0.5 text-teal-700 dark:text-teal-400 cursor-pointer shrink-0"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5 text-zinc-400 hover:text-teal-700" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className={`text-sm font-semibold ${
                              isDone
                                ? 'line-through text-zinc-400 dark:text-zinc-500'
                                : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.priority === 'alta' && !isDone && (
                            <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              · Prioridad alta
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{formatAgendaDate(item.dueDate)}</span>
                          </span>
                          {item.contactName && (
                            <span>
                              Cliente: {item.contactName}
                              {item.contactPhone ? ` (${item.contactPhone})` : ''}
                            </span>
                          )}
                        </div>

                        {item.notes && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {item.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                      <button
                        type="button"
                        aria-label="Editar actividad"
                        onClick={() => openEditAgendaModal(item)}
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Eliminar actividad"
                        onClick={() => void deleteSellerAgendaItem(item.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* MODAL: CREAR / EDITAR CONTACTO DE CLIENTE */}
      {contactDraft && (
        <div
          onClick={() => setContactDraft(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                {contactDraft.id ? 'Editar contacto' : 'Guardar contacto de cliente'}
              </h3>
              <button
                type="button"
                onClick={() => setContactDraft(null)}
                aria-label="Cerrar"
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveContactSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  Nombre del cliente *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={contactDraft.name}
                  onChange={(e) => setContactDraft({ ...contactDraft, name: e.target.value })}
                  placeholder="Ej. María Fernanda Gómez"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={contactDraft.phone}
                    onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })}
                    placeholder="8888-0000"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                    Tipo de cliente
                  </label>
                  <select
                    value={contactDraft.clientType}
                    onChange={(e) =>
                      setContactDraft({
                        ...contactDraft,
                        clientType: e.target.value === 'real' ? 'real' : 'potential',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="real">Cliente real</option>
                    <option value="potential">Cliente potencial</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  maxLength={200}
                  value={contactDraft.email}
                  onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })}
                  placeholder="cliente@ejemplo.com"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  Producto o servicio de interés
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={contactDraft.interest}
                  onChange={(e) => setContactDraft({ ...contactDraft, interest: e.target.value })}
                  placeholder="Ej. Perfume árabe 100ml / Cotización al por mayor"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  Notas de seguimiento
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={contactDraft.notes}
                  onChange={(e) => setContactDraft({ ...contactDraft, notes: e.target.value })}
                  placeholder="Preferencias, horarios de entrega, presupuesto..."
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContactDraft(null)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {savingContact ? 'Guardando...' : 'Guardar contacto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREAR / EDITAR ACTIVIDAD EN AGENDA */}
      {agendaDraft && (
        <div
          onClick={() => setAgendaDraft(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                {agendaDraft.id ? 'Editar actividad' : 'Agendar cita o seguimiento'}
              </h3>
              <button
                type="button"
                onClick={() => setAgendaDraft(null)}
                aria-label="Cerrar"
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAgendaSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  Actividad o recordatorio *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={agendaDraft.title}
                  onChange={(e) => setAgendaDraft({ ...agendaDraft, title: e.target.value })}
                  placeholder="Ej. Enviar catálogo / Coordinar entrega en Heredia"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                    Fecha y hora *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={agendaDraft.dueDate}
                    onChange={(e) => setAgendaDraft({ ...agendaDraft, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                    Prioridad
                  </label>
                  <select
                    value={agendaDraft.priority}
                    onChange={(e) =>
                      setAgendaDraft({
                        ...agendaDraft,
                        priority: e.target.value === 'alta' ? 'alta' : 'normal',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="normal">Normal</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
              </div>

              {storeContacts.length > 0 && (
                <div>
                  <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                    Vincular cliente guardado (opcional)
                  </label>
                  <select
                    value={agendaDraft.contactId}
                    onChange={(e) => {
                      const picked = storeContacts.find((c) => c.id === e.target.value);
                      if (picked) {
                        setAgendaDraft({
                          ...agendaDraft,
                          contactId: picked.id,
                          contactName: picked.name,
                          contactPhone: picked.phone || '',
                        });
                      } else {
                        setAgendaDraft({ ...agendaDraft, contactId: '' });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="">-- Seleccionar de mis contactos --</option>
                    {storeContacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.phone ? `(${c.phone})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                    Nombre de cliente
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={agendaDraft.contactName}
                    onChange={(e) => setAgendaDraft({ ...agendaDraft, contactName: e.target.value })}
                    placeholder="Nombre"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={agendaDraft.contactPhone}
                    onChange={(e) => setAgendaDraft({ ...agendaDraft, contactPhone: e.target.value })}
                    placeholder="8888-0000"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  Notas
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={agendaDraft.notes}
                  onChange={(e) => setAgendaDraft({ ...agendaDraft, notes: e.target.value })}
                  placeholder="Detalles del acuerdo, dirección o monto..."
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAgendaDraft(null)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAgenda}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {savingAgenda ? 'Guardando...' : 'Guardar en agenda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
