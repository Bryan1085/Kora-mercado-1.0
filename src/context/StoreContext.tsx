import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ADMIN_EMAIL, auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_AD_SETTINGS,
  DEFAULT_PLATFORM_CONFIG,
  LEGACY_TEST_SEED_IDS,
  normalizeAdSettings,
} from '../data/defaults';
import {
  MAX_LENGTHS,
  type AdSettings,
  type AppView,
  type CartItem,
  type CommercialVideo,
  type Coupon,
  type CurrencyCode,
  type DeletedProductRecord,
  type DeveloperAdminRecord,
  type DeveloperInvite,
  type DirectChat,
  type InventoryMovement,
  type LoyaltyTier,
  type NotificationItem,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type PlatformConfig,
  type Product,
  type ProductReview,
  type RewardsLedgerEntry,
  type SellerAgendaItem,
  type SellerContact,
  type SellerProfile,
  type SocialComment,
  type Store,
  type StoreAdCampaign,
  type StoreStatus,
  type UserPrivateInfo,
  type UserProfile,
} from '../types';
import { LOYALTY_TIER_INFO, sanitizeId } from '../utils/format';
import { checkProhibitedContent } from '../utils/moderation';
import {
  loadNotificationPrefs,
  mapNotificationTypeToCategory,
  playNotificationTone,
  requestBrowserPermission,
  saveNotificationPrefs,
  syncAppIconBadge,
  triggerDeviceNotification,
  type NotificationPreferences,
} from '../utils/notifications';

export function emailToDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface CheckoutInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingZoneId: string;
  shippingMethod: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  creditsToUse: number;
  notes?: string;
  paymentProofUrl?: string;
  referralSource?: string;
}

export interface CreateSellerStoreInput {
  name: string;
  description: string;
  nicheCategory?: string;
  whatsapp?: string;
  contactEmail?: string;
  physicalAddress?: string;
  deliveryEnabled?: boolean;
  sinpePhone?: string;
  sinpeName?: string;
  bankAccount?: string;
  accentColor?: string;
}

export interface CreateStoreAdInput {
  storeId?: string;
  customBusinessName?: string;
  productId?: string;
  contactWhatsapp?: string;
  targetUrl?: string;
  isManagedByApp?: boolean;
  planId: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  paymentMethod: 'sinpe' | 'transfer' | 'card';
  paymentReference?: string;
  paymentProofUrl?: string;
  activateImmediately?: boolean;
}

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isPrimaryDeveloper: boolean;
  userProfile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  activeView: AppView;
  setActiveView: (v: AppView) => void;
  selectedStoreId: string | null;
  setSelectedStoreId: (id: string | null) => void;
  selectedCategory: string;
  setSelectedCategory: (c: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (p: Product | null) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  aiOpen: boolean;
  setAiOpen: (open: boolean) => void;
  adModalOpen: boolean;
  setAdModalOpen: (open: boolean) => void;
  shareTarget: { type: 'product' | 'store'; product?: Product; store?: Store } | null;
  setShareTarget: (t: { type: 'product' | 'store'; product?: Product; store?: Store } | null) => void;
  filterPanelOpen: boolean;
  setFilterPanelOpen: (open: boolean) => void;
  wallLayout: 'grid' | 'feed';
  setWallLayout: (layout: 'grid' | 'feed') => void;
  tutorialRole: 'buyer' | 'seller' | 'developer' | null;
  setTutorialRole: (role: 'buyer' | 'seller' | 'developer' | null) => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;

  // Data
  config: PlatformConfig;
  products: Product[];
  allSellerProducts: Product[];
  stores: Store[];
  sellers: SellerProfile[];
  myStore: Store | null;
  myStores: Store[];
  mySellerProfile: SellerProfile | null;
  videos: CommercialVideo[];
  cart: CartItem[];
  wishlistIds: string[];
  stockAlertProductIds: string[];
  orders: Order[];
  sellerOrders: Order[];
  allOrders: Order[];
  rewardsLedger: RewardsLedgerEntry[];
  inventoryMovements: InventoryMovement[];
  coupons: Coupon[];
  notifications: NotificationItem[];
  allUsers: UserProfile[];
  deletedProducts: DeletedProductRecord[];
  sellerContacts: SellerContact[];
  sellerAgenda: SellerAgendaItem[];
  usingStarterFallback: boolean;

  // Auth & Profile
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfilePii: (patch: Partial<Pick<UserPrivateInfo, 'phone' | 'defaultAddress' | 'province' | 'notificationsEnabled'>>) => Promise<void>;
  createSellerStore: (input: CreateSellerStoreInput) => Promise<string | null>;
  saveStoreSettings: (storeId: string, patch: Partial<Store>) => Promise<void>;
  deleteStore: (storeId: string) => Promise<void>;

  // Catalog & Cart
  seedStarterCatalog: () => Promise<void>;
  addToCart: (product: Product, quantity?: number, variantLabel?: string, priceDelta?: number) => Promise<void>;
  updateCartQty: (itemId: string, qty: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  toggleStockAlert: (productId: string) => Promise<void>;

  // Checkout & Orders
  placeOrder: (input: CheckoutInput) => Promise<Order[]>;
  attachPaymentProof: (orderId: string, proofUrl: string) => Promise<void>;
  updateOrderStatus: (orderId: string, newStatus: OrderStatus, notes?: string) => Promise<void>;
  settlePendingRewards: () => Promise<void>;

  // Seller / Admin CRUD
  saveProduct: (product: Partial<Product> & { id?: string }) => Promise<string>;
  duplicateProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  adjustInventory: (productId: string, newStock: number, type: InventoryMovement['type'], reason: string) => Promise<void>;
  importProductsFromCsv: (rows: Array<Record<string, string>>) => Promise<number>;
  saveVideo: (video: Omit<CommercialVideo, 'id' | 'likesCount' | 'sharesCount' | 'viewsCount' | 'createdAt'>) => Promise<void>;
  interactVideo: (videoId: string, field: 'likesCount' | 'sharesCount' | 'viewsCount') => Promise<void>;
  submitReview: (productId: string, rating: number, comment: string) => Promise<void>;
  saveCoupon: (coupon: Omit<Coupon, 'id' | 'usedCount' | 'createdAt'>) => Promise<void>;
  toggleCouponActive: (couponId: string, active: boolean) => Promise<void>;
  savePlatformConfig: (newConfig: PlatformConfig) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  notificationPrefs: NotificationPreferences;
  updateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  notificationModalOpen: boolean;
  setNotificationModalOpen: (open: boolean) => void;
  requestBrowserNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  sendTestNotification: () => Promise<void>;
  recordReferralClick: (channel: string, productId?: string, storeId?: string) => Promise<void>;

  // Paid Advertising (Publicidad Paga)
  adSettings: AdSettings;
  activeStoreAds: StoreAdCampaign[];
  myStoreAds: StoreAdCampaign[];
  allStoreAds: StoreAdCampaign[];
  boostedStorePriority: Map<string, number>;
  createStoreAd: (input: CreateStoreAdInput) => Promise<boolean>;
  moderateStoreAd: (
    adId: string,
    decision: 'activate' | 'pause' | 'resume' | 'reject',
    adminNotes?: string
  ) => Promise<void>;
  updateStoreAdCreative: (
    adId: string,
    patch: Partial<Pick<StoreAdCampaign, 'title' | 'subtitle' | 'ctaLabel' | 'imageUrl' | 'productId'>>
  ) => Promise<void>;
  deleteStoreAd: (adId: string) => Promise<void>;
  saveAdSettings: (settings: AdSettings) => Promise<void>;
  trackAdMetric: (adId: string, metric: 'impressionsCount' | 'clicksCount') => Promise<void>;

  // Direct Seller-Buyer Chat
  directChats: DirectChat[];
  activeChatId: string | null;
  setActiveChatId: (id: string | null) => void;
  chatTab: 'direct' | 'ai';
  setChatTab: (tab: 'direct' | 'ai') => void;
  unreadChatCount: number;
  openChatWithSeller: (product: Product, initialMessage?: string) => Promise<void>;
  sendDirectChatMessage: (chatId: string, text: string) => Promise<void>;
  markChatRead: (chatId: string) => Promise<void>;

  // Social Commerce (WhatsApp-style Statuses, Post Likes & Comments, Reels)
  storeStatuses: StoreStatus[];
  viewedStatusIds: string[];
  likedProductIds: string[];
  likedVideoIds: string[];
  fallbackCommentsByTarget: Record<string, SocialComment[]>;
  markStatusViewed: (statusId: string) => void;
  createStoreStatus: (input: {
    storeId: string;
    mediaType: 'video' | 'image' | 'text';
    mediaUrl?: string;
    posterUrl?: string;
    bgColor?: string;
    caption: string;
    productId?: string;
    audioUrl?: string;
    audioTitle?: string;
    audioVolume?: number;
    videoVolume?: number;
    audioStartSec?: number;
    trimStartSec?: number;
    trimEndSec?: number;
  }) => Promise<boolean>;
  deleteStoreStatus: (statusId: string) => Promise<void>;
  toggleProductLike: (productId: string) => Promise<void>;
  toggleVideoLike: (videoId: string) => Promise<void>;
  addProductComment: (productId: string, text: string) => Promise<boolean>;
  addVideoComment: (videoId: string, text: string) => Promise<boolean>;
  openChatWithStore: (store: Store, initialMessage?: string, product?: Product) => Promise<void>;

  // Seller CRM, Agenda & Product View Analytics
  trackProductView: (productId: string) => Promise<void>;
  saveSellerContact: (input: {
    id?: string;
    storeId: string;
    name: string;
    phone?: string;
    email?: string;
    clientType: 'real' | 'potential';
    interest?: string;
    notes?: string;
    source?: 'manual' | 'order' | 'chat';
  }) => Promise<string | null>;
  deleteSellerContact: (contactId: string) => Promise<void>;
  saveSellerAgendaItem: (input: {
    id?: string;
    storeId: string;
    title: string;
    contactId?: string;
    contactName?: string;
    contactPhone?: string;
    dueDate: string;
    priority: 'normal' | 'alta';
    status: 'pendiente' | 'completada';
    notes?: string;
  }) => Promise<string | null>;
  deleteSellerAgendaItem: (itemId: string) => Promise<void>;

  // Developer Team Management
  developersList: DeveloperAdminRecord[];
  developerInvites: DeveloperInvite[];
  addDeveloper: (input: { email: string; displayName?: string }) => Promise<boolean>;
  removeDeveloper: (target: { kind: 'admin' | 'invite'; id: string; email?: string }) => Promise<void>;

  // Hardware / Phone Back Navigation Stack
  registerBackHandler: (id: string, priority: 'modal' | 'subview', onBack: () => void) => void;
  unregisterBackHandler: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const GUEST_CART_KEY = 'kora_guest_cart_v1';
const THEME_KEY = 'kora_theme_v1';
const CURRENCY_KEY = 'kora_currency_v1';
const LEGACY_STORE_IDS = new Set<string>(LEGACY_TEST_SEED_IDS.stores);
const LEGACY_PRODUCT_IDS = new Set<string>(LEGACY_TEST_SEED_IDS.products);
const LEGACY_VIDEO_IDS = new Set<string>(LEGACY_TEST_SEED_IDS.videos);
const LEGACY_STATUS_IDS = new Set<string>(LEGACY_TEST_SEED_IDS.storeStatuses);
const LEGACY_AD_IDS = new Set<string>(LEGACY_TEST_SEED_IDS.storeAds);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    const saved = localStorage.getItem(CURRENCY_KEY);
    return saved === 'USD' ? 'USD' : 'CRC';
  });

  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [chatTab, setChatTab] = useState<'direct' | 'ai'>('direct');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [buyerChats, setBuyerChats] = useState<DirectChat[]>([]);
  const [sellerChats, setSellerChats] = useState<DirectChat[]>([]);
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ type: 'product' | 'store'; product?: Product; store?: Store } | null>(null);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [wallLayout, setWallLayout] = useState<'grid' | 'feed'>('feed');
  const [tutorialRole, setTutorialRole] = useState<'buyer' | 'seller' | 'developer' | null>(null);
  const [notificationModalOpen, setNotificationModalOpen] = useState(false);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(() =>
    loadNotificationPrefs()
  );
  const notificationPrefsRef = useRef<NotificationPreferences>(notificationPrefs);
  const notificationsHydratedRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isDbAdmin, setIsDbAdmin] = useState(false);
  const [developersList, setDevelopersList] = useState<DeveloperAdminRecord[]>([]);
  const [developerInvites, setDeveloperInvites] = useState<DeveloperInvite[]>([]);
  const autoSeedTriggeredRef = useRef(false);
  const viewedProductIdsRef = useRef<Set<string>>(new Set());

  // Collections state
  const [config, setConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [publishedProducts, setPublishedProducts] = useState<Product[]>([]);
  const [ownProducts, setOwnProducts] = useState<Product[]>([]);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [firestoreLoadedProducts, setFirestoreLoadedProducts] = useState(false);

  const [activeStores, setActiveStores] = useState<Store[]>([]);
  const [ownStores, setOwnStores] = useState<Store[]>([]);
  const [firestoreLoadedStores, setFirestoreLoadedStores] = useState(false);
  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [activeVideos, setActiveVideos] = useState<CommercialVideo[]>([]);
  const [activeStoreStatuses, setActiveStoreStatuses] = useState<StoreStatus[]>([]);
  const [firestoreLoadedStatuses, setFirestoreLoadedStatuses] = useState(false);
  const [viewedStatusIds, setViewedStatusIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('kora_seen_statuses_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [likedProductIds, setLikedProductIds] = useState<string[]>([]);
  const [likedVideoIds, setLikedVideoIds] = useState<string[]>([]);
  const [fallbackLikesDelta, setFallbackLikesDelta] = useState<Record<string, number>>({});
  const [fallbackCommentsByTarget, setFallbackCommentsByTarget] = useState<Record<string, SocialComment[]>>({});
  const [coupons, setCoupons] = useState<Coupon[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [stockAlertProductIds, setStockAlertProductIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [rewardsLedger, setRewardsLedger] = useState<RewardsLedgerEntry[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [adSettings, setAdSettings] = useState<AdSettings>(DEFAULT_AD_SETTINGS);
  const [publicStoreAds, setPublicStoreAds] = useState<StoreAdCampaign[]>([]);
  const [ownStoreAds, setOwnStoreAds] = useState<StoreAdCampaign[]>([]);
  const [adminStoreAds, setAdminStoreAds] = useState<StoreAdCampaign[]>([]);
  const [deletedProducts, setDeletedProducts] = useState<DeletedProductRecord[]>([]);
  const [sellerContacts, setSellerContacts] = useState<SellerContact[]>([]);
  const [sellerAgenda, setSellerAgenda] = useState<SellerAgendaItem[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Theme sync with <html> class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const setCurrency = useCallback((c: CurrencyCode) => {
    setCurrencyState(c);
    localStorage.setItem(CURRENCY_KEY, c);
  }, []);

  // --- Mobile / Browser Back Button Navigation Manager ---
  const localBackStackRef = useRef<
    Array<{ id: string; priority: 'modal' | 'subview'; onBack: () => void }>
  >([]);
  const viewHistoryRef = useRef<Array<{ view: AppView; storeId: string | null }>>([
    { view: 'home', storeId: null },
  ]);
  const restoringViewFromBackRef = useRef(false);
  const lastRootBackRef = useRef(0);
  const exitingAppRef = useRef(false);

  const backStateRef = useRef({
    activeView,
    selectedStoreId,
    selectedProduct,
    cartOpen,
    aiOpen,
    chatTab,
    activeChatId,
    adModalOpen,
    shareTarget,
    filterPanelOpen,
    notificationModalOpen,
    tutorialRole,
  });
  backStateRef.current = {
    activeView,
    selectedStoreId,
    selectedProduct,
    cartOpen,
    aiOpen,
    chatTab,
    activeChatId,
    adModalOpen,
    shareTarget,
    filterPanelOpen,
    notificationModalOpen,
    tutorialRole,
  };

  const ensureHistoryGuard = useCallback(() => {
    if (typeof window === 'undefined' || exitingAppRef.current) return;
    try {
      const st = window.history.state as { koraMarker?: string } | null;
      if (!st || st.koraMarker !== 'guard') {
        window.history.pushState({ koraMarker: 'guard' }, '');
      }
    } catch {
      // Ignore restricted history API contexts
    }
  }, []);

  const registerBackHandler = useCallback(
    (id: string, priority: 'modal' | 'subview', onBack: () => void) => {
      localBackStackRef.current = [
        ...localBackStackRef.current.filter((item) => item.id !== id),
        { id, priority, onBack },
      ];
      ensureHistoryGuard();
    },
    [ensureHistoryGuard]
  );

  const unregisterBackHandler = useCallback((id: string) => {
    localBackStackRef.current = localBackStackRef.current.filter((item) => item.id !== id);
  }, []);

  // Track view transitions so Back navigates to previously visited views
  useEffect(() => {
    if (restoringViewFromBackRef.current) {
      restoringViewFromBackRef.current = false;
      return;
    }
    const stack = viewHistoryRef.current;
    const top = stack[stack.length - 1];
    if (!top || top.view !== activeView || top.storeId !== selectedStoreId) {
      stack.push({ view: activeView, storeId: selectedStoreId });
      if (stack.length > 30) {
        stack.shift();
      }
    }
    ensureHistoryGuard();
  }, [activeView, selectedStoreId, ensureHistoryGuard]);

  // Keep guard active whenever any global overlay/modal opens
  useEffect(() => {
    if (
      selectedProduct ||
      cartOpen ||
      aiOpen ||
      adModalOpen ||
      shareTarget ||
      filterPanelOpen ||
      notificationModalOpen ||
      tutorialRole
    ) {
      ensureHistoryGuard();
    }
  }, [
    selectedProduct,
    cartOpen,
    aiOpen,
    adModalOpen,
    shareTarget,
    filterPanelOpen,
    notificationModalOpen,
    tutorialRole,
    ensureHistoryGuard,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const currentState = window.history.state as { koraMarker?: string } | null;
      if (!currentState?.koraMarker) {
        window.history.replaceState({ koraMarker: 'root' }, '');
      }
      ensureHistoryGuard();
    } catch {
      // Ignore restricted history API contexts
    }

    const handleUserGesture = () => {
      ensureHistoryGuard();
    };

    const handlePopState = () => {
      if (exitingAppRef.current) return;

      // 1. Local modals/drawers (LIFO order)
      const localModals = localBackStackRef.current.filter((item) => item.priority === 'modal');
      if (localModals.length > 0) {
        const topModal = localModals[localModals.length - 1];
        topModal.onBack();
        ensureHistoryGuard();
        return;
      }

      // 2. Global overlays/modals (topmost layer down)
      const cur = backStateRef.current;
      if (cur.tutorialRole) {
        setTutorialRole(null);
        ensureHistoryGuard();
        return;
      }
      if (cur.notificationModalOpen) {
        setNotificationModalOpen(false);
        ensureHistoryGuard();
        return;
      }
      if (cur.shareTarget) {
        setShareTarget(null);
        ensureHistoryGuard();
        return;
      }
      if (cur.adModalOpen) {
        setAdModalOpen(false);
        ensureHistoryGuard();
        return;
      }
      if (cur.cartOpen) {
        setCartOpen(false);
        ensureHistoryGuard();
        return;
      }
      if (cur.aiOpen) {
        if (cur.chatTab === 'direct' && cur.activeChatId) {
          setActiveChatId(null);
        } else {
          setAiOpen(false);
        }
        ensureHistoryGuard();
        return;
      }
      if (cur.selectedProduct) {
        setSelectedProduct(null);
        ensureHistoryGuard();
        return;
      }
      if (cur.filterPanelOpen) {
        setFilterPanelOpen(false);
        ensureHistoryGuard();
        return;
      }

      // 3. Local subviews (e.g. selected store inside Panel, Reels/Tiendas sub-tab in HomeView)
      const localSubviews = localBackStackRef.current.filter((item) => item.priority === 'subview');
      if (localSubviews.length > 0) {
        const topSub = localSubviews[localSubviews.length - 1];
        topSub.onBack();
        ensureHistoryGuard();
        return;
      }

      // 4. Previous app view / store history stack
      if (viewHistoryRef.current.length > 1) {
        viewHistoryRef.current.pop();
        const prev = viewHistoryRef.current[viewHistoryRef.current.length - 1];
        if (prev) {
          restoringViewFromBackRef.current = true;
          setSelectedStoreId(prev.storeId);
          setActiveView(prev.view);
          ensureHistoryGuard();
          return;
        }
      }

      // 5. Fallback to Home if currently on another view
      if (cur.activeView !== 'home' || cur.selectedStoreId !== null) {
        restoringViewFromBackRef.current = true;
        viewHistoryRef.current = [{ view: 'home', storeId: null }];
        setSelectedStoreId(null);
        setActiveView('home');
        ensureHistoryGuard();
        return;
      }

      // 6. At Home root: double-press Back within 2.2s to exit intentionally
      const now = Date.now();
      if (now - lastRootBackRef.current < 2200) {
        exitingAppRef.current = true;
        window.history.back();
        setTimeout(() => {
          exitingAppRef.current = false;
        }, 1200);
        return;
      }
      lastRootBackRef.current = now;
      pushToast('info', 'Toca atrás una vez más para salir');
      ensureHistoryGuard();
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
    };
  }, [ensureHistoryGuard, pushToast]);

  const isPrimaryDeveloper = Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);
  const isAdmin = Boolean(user && user.emailVerified && (user.email === ADMIN_EMAIL || isDbAdmin));

  // Real Firestore catalog (zero test/demo fallback items)
  const usingStarterFallback = false;

  const products = useMemo(() => {
    const real = publishedProducts.filter(
      (p) => !LEGACY_PRODUCT_IDS.has(p.id) && !LEGACY_STORE_IDS.has(p.storeId)
    );
    if (Object.keys(fallbackLikesDelta).length === 0) return real;
    return real.map((p) => {
      const delta = fallbackLikesDelta[p.id];
      return delta ? { ...p, likesCount: Math.max(0, (p.likesCount || 0) + delta) } : p;
    });
  }, [publishedProducts, fallbackLikesDelta]);

  const allSellerProducts = useMemo(() => {
    const source = isAdmin && adminProducts.length > 0 ? adminProducts : ownProducts;
    return source.filter((p) => !LEGACY_PRODUCT_IDS.has(p.id) && !LEGACY_STORE_IDS.has(p.storeId));
  }, [isAdmin, adminProducts, ownProducts]);

  const stores = useMemo(() => {
    const map = new Map<string, Store>();
    for (const s of activeStores) {
      if (!LEGACY_STORE_IDS.has(s.id)) map.set(s.id, s);
    }
    for (const s of ownStores) {
      if (!LEGACY_STORE_IDS.has(s.id)) map.set(s.id, s);
    }
    return Array.from(map.values());
  }, [activeStores, ownStores]);

  const videos = useMemo(() => {
    const real = activeVideos.filter(
      (v) => !LEGACY_VIDEO_IDS.has(v.id) && !LEGACY_STORE_IDS.has(v.storeId)
    );
    if (Object.keys(fallbackLikesDelta).length === 0) return real;
    return real.map((v) => {
      const delta = fallbackLikesDelta[v.id];
      return delta ? { ...v, likesCount: Math.max(0, (v.likesCount || 0) + delta) } : v;
    });
  }, [activeVideos, fallbackLikesDelta]);

  const storeStatuses = useMemo(() => {
    const now = Date.now();
    return activeStoreStatuses.filter(
      (s) =>
        s.active &&
        !LEGACY_STATUS_IDS.has(s.id) &&
        !LEGACY_STORE_IDS.has(s.storeId) &&
        (s.expiresAtMs === 0 || s.expiresAtMs > now)
    );
  }, [activeStoreStatuses]);

  const activeStoreAds = useMemo(() => {
    const now = Date.now();
    return publicStoreAds
      .filter(
        (ad) =>
          ad.status === 'active' &&
          !LEGACY_AD_IDS.has(ad.id) &&
          !LEGACY_STORE_IDS.has(ad.storeId) &&
          (ad.endsAtMs === 0 || ad.endsAtMs > now)
      )
      .sort((a, b) => b.priorityWeight - a.priorityWeight);
  }, [publicStoreAds]);

  const allStoreAds = useMemo(() => {
    const source = isAdmin ? adminStoreAds : ownStoreAds;
    return source.filter((ad) => !LEGACY_AD_IDS.has(ad.id) && !LEGACY_STORE_IDS.has(ad.storeId));
  }, [isAdmin, adminStoreAds, ownStoreAds]);

  const boostedStorePriority = useMemo(() => {
    const map = new Map<string, number>();
    for (const ad of activeStoreAds) {
      const prev = map.get(ad.storeId) || 0;
      if (ad.priorityWeight > prev) map.set(ad.storeId, ad.priorityWeight);
    }
    return map;
  }, [activeStoreAds]);

  const myStores = useMemo(() => {
    if (!user) return [];
    return ownStores;
  }, [user, ownStores]);

  const myStore = useMemo(() => {
    if (!user) return null;
    return ownStores[0] ?? null;
  }, [user, ownStores]);

  const mySellerProfile = useMemo(() => {
    if (!user) return null;
    return sellers.find((s) => s.userId === user.uid) ?? null;
  }, [user, sellers]);

  const directChats = useMemo(() => {
    const map = new Map<string, DirectChat>();
    for (const c of buyerChats) map.set(c.id, c);
    for (const c of sellerChats) map.set(c.id, c);
    const toMs = (val: unknown): number => {
      if (!val) return 0;
      if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
        return (val as { toMillis: () => number }).toMillis();
      }
      if (val instanceof Date) return val.getTime();
      return 0;
    };
    return Array.from(map.values()).sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt));
  }, [buyerChats, sellerChats]);

  const unreadChatCount = useMemo(() => {
    if (!user) return 0;
    return directChats.reduce((sum, chat) => {
      let add = 0;
      if (chat.buyerId === user.uid) add += chat.buyerUnreadCount || 0;
      if (chat.sellerId === user.uid && chat.buyerId !== user.uid) add += chat.sellerUnreadCount || 0;
      return sum + add;
    }, 0);
  }, [directChats, user]);

  useEffect(() => {
    notificationPrefsRef.current = notificationPrefs;
  }, [notificationPrefs]);

  useEffect(() => {
    syncAppIconBadge(notificationPrefs.badgeEnabled ? unreadChatCount : 0);
  }, [unreadChatCount, notificationPrefs.badgeEnabled]);

  // Clean up any legacy test/demo documents previously seeded into Firestore & ensure base config exists
  const seedStarterCatalog = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const cfgRef = doc(db, 'platformConfig', 'global');
      const adCfgRef = doc(db, 'adSettings', 'global');
      const [cfgSnap, adCfgSnap] = await Promise.all([getDoc(cfgRef), getDoc(adCfgRef)]);

      const configBatch = writeBatch(db);
      let configOps = 0;

      if (!cfgSnap.exists()) {
        configBatch.set(cfgRef, {
          ...DEFAULT_PLATFORM_CONFIG,
          updatedAt: serverTimestamp(),
        });
        configOps++;
      } else {
        const existingCfg = cfgSnap.data() as PlatformConfig;
        const legacySlideIds = new Set(['slide-1', 'slide-2', 'slide-3']);
        const filteredSlides = (existingCfg.slides || []).filter(
          (s) =>
            !legacySlideIds.has(s.id) &&
            !LEGACY_PRODUCT_IDS.has(s.productId || '')
        );
        if (filteredSlides.length !== (existingCfg.slides || []).length) {
          configBatch.set(cfgRef, {
            ...existingCfg,
            slides: filteredSlides,
            updatedAt: serverTimestamp(),
          });
          configOps++;
        }
      }

      if (!adCfgSnap.exists()) {
        configBatch.set(adCfgRef, {
          ...DEFAULT_AD_SETTINGS,
          updatedAt: serverTimestamp(),
        });
        configOps++;
      } else {
        const existingAdCfg = adCfgSnap.data() as Partial<AdSettings>;
        const rawPlans = Array.isArray(existingAdCfg.plans) ? existingAdCfg.plans : [];
        const needsAdPlanSync =
          rawPlans.length !== 3 ||
          rawPlans[0]?.placement !== 'banner' ||
          rawPlans[1]?.placement !== 'wall' ||
          rawPlans[2]?.placement !== 'both' ||
          rawPlans[0]?.name !== DEFAULT_AD_SETTINGS.plans[0].name ||
          rawPlans[1]?.name !== DEFAULT_AD_SETTINGS.plans[1].name ||
          rawPlans[2]?.name !== DEFAULT_AD_SETTINGS.plans[2].name;
        if (needsAdPlanSync) {
          const synced = normalizeAdSettings(existingAdCfg);
          configBatch.set(adCfgRef, {
            developerSinpePhone: synced.developerSinpePhone,
            developerSinpeName: synced.developerSinpeName,
            developerBankAccount: synced.developerBankAccount,
            plans: synced.plans,
            updatedAt: serverTimestamp(),
          });
          configOps++;
        }
      }

      if (configOps > 0) {
        await configBatch.commit();
      }

      const targets: Array<{ col: string; id: string }> = [
        ...LEGACY_TEST_SEED_IDS.products.map((id) => ({ col: 'products', id })),
        ...LEGACY_TEST_SEED_IDS.stores.map((id) => ({ col: 'stores', id })),
        ...LEGACY_TEST_SEED_IDS.videos.map((id) => ({ col: 'videos', id })),
        ...LEGACY_TEST_SEED_IDS.storeStatuses.map((id) => ({ col: 'storeStatuses', id })),
        ...LEGACY_TEST_SEED_IDS.storeAds.map((id) => ({ col: 'storeAds', id })),
        ...LEGACY_TEST_SEED_IDS.coupons.map((id) => ({ col: 'coupons', id })),
        ...LEGACY_TEST_SEED_IDS.sellers.map((id) => ({ col: 'sellers', id })),
      ];

      const snaps = await Promise.all(targets.map((t) => getDoc(doc(db, t.col, t.id))));
      const delBatch = writeBatch(db);
      let deletedCount = 0;
      snaps.forEach((snap, idx) => {
        if (snap.exists()) {
          delBatch.delete(doc(db, targets[idx].col, targets[idx].id));
          deletedCount++;
        }
      });

      if (deletedCount > 0) {
        await delBatch.commit();
      }
    } catch (err) {
      console.error('Error limpiando registros de prueba:', err);
    }
  }, [user, isAdmin]);

  // Auth listener & User bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setUserProfile(null);
        setPrivateInfo(null);
        setIsDbAdmin(false);
        setDevelopersList([]);
        setDeveloperInvites([]);
        setWishlistIds([]);
        setLikedProductIds([]);
        setLikedVideoIds([]);
        setStockAlertProductIds([]);
        setOrders([]);
        setSellerOrders([]);
        setAllOrders([]);
        setRewardsLedger([]);
        setInventoryMovements([]);
        setNotifications([]);
        setAllUsers([]);
        setOwnStoreAds([]);
        setAdminStoreAds([]);
        setOwnStores([]);
        setOwnProducts([]);
        setAdminProducts([]);
        setBuyerChats([]);
        setSellerChats([]);
        setActiveChatId(null);
        setDeletedProducts([]);
        setSellerContacts([]);
        setSellerAgenda([]);
        try {
          const raw = localStorage.getItem(GUEST_CART_KEY);
          setCart(raw ? JSON.parse(raw) : []);
        } catch {
          setCart([]);
        }
        return;
      }

      // Bootstrap user profile & PII doc
      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const privRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
        const userSnap = await getDocs(query(collection(db, 'users'), where('uid', '==', firebaseUser.uid)));
        if (userSnap.empty) {
          await setDoc(userRef, {
            uid: firebaseUser.uid,
            displayName: (firebaseUser.displayName || 'Cliente Kora').slice(0, MAX_LENGTHS.displayName),
            photoURL: firebaseUser.photoURL || '',
            accountType: 'customer',
            loyaltyTier: 'nuevo',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const refCode = `KORA-${firebaseUser.uid.slice(0, 6).toUpperCase()}`;
          const savedRef = new URLSearchParams(window.location.search).get('ref') || '';
          await setDoc(privRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            phone: '',
            defaultAddress: '',
            province: 'San José',
            creditsBalance: 1000, // ₡1,000 bienvenida en Mis Recompensas
            pointsBalance: 50,
            referralCode: refCode,
            referredBy: savedRef.slice(0, 40),
            notificationsEnabled: true,
            updatedAt: serverTimestamp(),
          });

          await setDoc(doc(db, 'rewardsLedger', `welcome-${firebaseUser.uid}`), {
            userId: firebaseUser.uid,
            type: 'bonus',
            creditsDelta: 1000,
            pointsDelta: 50,
            description: 'Bono de bienvenida a Mis Recompensas',
            createdAt: serverTimestamp(),
          });
        }

        // Merge any guest cart items into Firestore cart
        const guestRaw = localStorage.getItem(GUEST_CART_KEY);
        if (guestRaw) {
          const guestItems: CartItem[] = JSON.parse(guestRaw);
          if (Array.isArray(guestItems) && guestItems.length > 0) {
            for (const item of guestItems) {
              const itemId = sanitizeId(`${item.productId}-${item.variantLabel || 'std'}`);
              await setDoc(doc(db, 'users', firebaseUser.uid, 'cart', itemId), {
                userId: firebaseUser.uid,
                productId: item.productId,
                storeId: item.storeId,
                sellerId: item.sellerId,
                name: item.name.slice(0, MAX_LENGTHS.productName),
                variantLabel: (item.variantLabel || '').slice(0, 80),
                image: item.image || '',
                unitPrice: item.unitPrice,
                quantity: Math.min(999, Math.max(1, item.quantity)),
                addedAt: serverTimestamp(),
              });
            }
            localStorage.removeItem(GUEST_CART_KEY);
          }
        }
      } catch (err) {
        console.error('Profile bootstrap note:', err);
      }
    });

    return () => unsub();
  }, []);

  // Clean up any leftover test/demo documents from Firestore once when Admin signs in
  useEffect(() => {
    if (!user || !isAdmin || !firestoreLoadedProducts) return;
    if (!autoSeedTriggeredRef.current) {
      autoSeedTriggeredRef.current = true;
      void seedStarterCatalog();
    }
  }, [user, isAdmin, firestoreLoadedProducts, seedStarterCatalog]);

  // Public Firestore listeners
  useEffect(() => {
    const unsubs: Unsubscribe[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'platformConfig', 'global'),
        (snap) => {
          if (snap.exists()) {
            setConfig({ ...DEFAULT_PLATFORM_CONFIG, ...(snap.data() as PlatformConfig) });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'platformConfig/global')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'products'), where('status', '==', 'published')),
        (snap) => {
          setPublishedProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
          setFirestoreLoadedProducts(true);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'products')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'stores'), where('status', '==', 'active')),
        (snap) => {
          setActiveStores(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) })));
          setFirestoreLoadedStores(true);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'stores')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'sellers'), where('level', '>=', 1)),
        (snap) => {
          setSellers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SellerProfile, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'sellers')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'videos'), where('active', '==', true)),
        (snap) => {
          setActiveVideos(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommercialVideo, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'videos')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'coupons'), where('active', '==', true)),
        (snap) => {
          setCoupons(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'storeAds'), where('status', '==', 'active')),
        (snap) => {
          setPublicStoreAds(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoreAdCampaign, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'storeAds')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'adSettings', 'global'),
        (snap) => {
          if (snap.exists()) {
            setAdSettings(normalizeAdSettings(snap.data() as Partial<AdSettings>));
          }
        },
        () => {
          // Keep default ad settings if global doc is not seeded yet
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'storeStatuses'), where('active', '==', true)),
        (snap) => {
          setActiveStoreStatuses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoreStatus, 'id'>) })));
          setFirestoreLoadedStatuses(true);
        },
        () => {
          setFirestoreLoadedStatuses(true);
        }
      )
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  // Authenticated User-scoped Firestore listeners
  useEffect(() => {
    if (!authReady || !user) {
      notificationsHydratedRef.current = false;
      seenNotifIdsRef.current.clear();
      setNotifications([]);
      return;
    }
    notificationsHydratedRef.current = false;
    seenNotifIdsRef.current.clear();
    const unsubs: Unsubscribe[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (snap.exists()) setUserProfile(snap.data() as UserProfile);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'users', user.uid, 'private', 'info'),
        (snap) => {
          if (snap.exists()) setPrivateInfo(snap.data() as UserPrivateInfo);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}/private/info`)
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'users', user.uid, 'cart'),
        (snap) => {
          setCart(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CartItem, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/cart`)
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'users', user.uid, 'wishlist'),
        (snap) => {
          setWishlistIds(snap.docs.map((d) => d.id));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/wishlist`)
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'users', user.uid, 'likedProducts'),
        (snap) => {
          setLikedProductIds(snap.docs.map((d) => d.id));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'users', user.uid, 'likedVideos'),
        (snap) => {
          setLikedVideoIds(snap.docs.map((d) => d.id));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'stockAlerts'), where('userId', '==', user.uid)),
        (snap) => {
          setStockAlertProductIds(snap.docs.map((d) => String(d.data().productId)));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'stockAlerts')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), where('customerId', '==', user.uid)),
        (snap) => {
          setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders(customer)')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), where('sellerId', '==', user.uid)),
        (snap) => {
          setSellerOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders(seller)')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'products'), where('sellerId', '==', user.uid)),
        (snap) => {
          setOwnProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'products(seller)')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'stores'), where('ownerId', '==', user.uid)),
        (snap) => {
          setOwnStores(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'stores(owner)')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rewardsLedger'), where('userId', '==', user.uid)),
        (snap) => {
          setRewardsLedger(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RewardsLedgerEntry, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rewardsLedger')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'inventoryMovements'), where('sellerId', '==', user.uid)),
        (snap) => {
          setInventoryMovements(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryMovement, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'inventoryMovements')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', user.uid)),
        (snap) => {
          const nextList = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, 'id'>),
          }));
          setNotifications(nextList);

          if (!notificationsHydratedRef.current) {
            for (const item of nextList) {
              seenNotifIdsRef.current.add(item.id);
            }
            notificationsHydratedRef.current = true;
            return;
          }

          const prefs = notificationPrefsRef.current;
          for (const item of nextList) {
            if (seenNotifIdsRef.current.has(item.id)) continue;
            seenNotifIdsRef.current.add(item.id);
            if (item.read) continue;

            const category = mapNotificationTypeToCategory(item.type);
            if (!prefs.enabled || !prefs.categories[category]) continue;

            if (prefs.soundEnabled && prefs.tone !== 'silencio') {
              playNotificationTone(prefs.tone);
            }
            pushToast('info', `${item.title}: ${item.message}`);
            void triggerDeviceNotification({
              title: item.title,
              body: item.message,
              tag: item.id,
              url: '/',
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'admins', user.uid),
        async (snap) => {
          if (snap.exists()) {
            setIsDbAdmin(true);
            return;
          }
          setIsDbAdmin(false);
          // Bootstrap primary developer record or claim pending developer invite
          if (user.email && user.emailVerified) {
            try {
              if (user.email === ADMIN_EMAIL) {
                await setDoc(doc(db, 'admins', user.uid), {
                  uid: user.uid,
                  email: user.email,
                  displayName: (user.displayName || 'Desarrollador Principal').slice(0, MAX_LENGTHS.displayName),
                  role: 'primary',
                  addedBy: user.uid,
                  addedByEmail: user.email,
                  createdAt: serverTimestamp(),
                });
                return;
              }
              const inviteId = emailToDocId(user.email);
              const invSnap = await getDoc(doc(db, 'developerInvites', inviteId));
              if (invSnap.exists()) {
                const inv = invSnap.data() as Omit<DeveloperInvite, 'id'>;
                await setDoc(doc(db, 'admins', user.uid), {
                  uid: user.uid,
                  email: user.email,
                  displayName: (user.displayName || inv.displayName || 'Desarrollador').slice(0, MAX_LENGTHS.displayName),
                  role: 'developer',
                  addedBy: inv.invitedBy,
                  addedByEmail: inv.invitedByEmail,
                  createdAt: serverTimestamp(),
                });
                setIsDbAdmin(true);
                pushToast('success', 'Acceso de desarrollador activado en tu cuenta.');
              }
            } catch {
              // Non-invited users will simply remain non-developers
            }
          }
        },
        () => {
          setIsDbAdmin(false);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'storeAds'), where('sellerId', '==', user.uid)),
        (snap) => {
          setOwnStoreAds(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoreAdCampaign, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'storeAds(seller)')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'chats'), where('buyerId', '==', user.uid)),
        (snap) => {
          setBuyerChats(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectChat, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'chats(buyer)')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'chats'), where('sellerId', '==', user.uid)),
        (snap) => {
          setSellerChats(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectChat, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'chats(seller)')
      )
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'deletedProducts'),
          (snap) => {
            setDeletedProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeletedProductRecord, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'deletedProducts(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'sellerContacts'),
          (snap) => {
            setSellerContacts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SellerContact, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerContacts(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'sellerAgenda'),
          (snap) => {
            setSellerAgenda(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SellerAgendaItem, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerAgenda(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'orders'),
          (snap) => {
            setAllOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'products'),
          (snap) => {
            setAdminProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'products(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            setAllUsers(snap.docs.map((d) => d.data() as UserProfile));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'inventoryMovements'),
          (snap) => {
            setInventoryMovements(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryMovement, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'inventoryMovements(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'storeAds'),
          (snap) => {
            setAdminStoreAds(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoreAdCampaign, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'storeAds(admin)')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'admins'),
          (snap) => {
            setDevelopersList(snap.docs.map((d) => d.data() as DeveloperAdminRecord));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'developerInvites'),
          (snap) => {
            setDeveloperInvites(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeveloperInvite, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'developerInvites')
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'deletedProducts'), where('sellerId', '==', user.uid)),
          (snap) => {
            setDeletedProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeletedProductRecord, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'deletedProducts')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sellerContacts'), where('sellerId', '==', user.uid)),
          (snap) => {
            setSellerContacts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SellerContact, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerContacts')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sellerAgenda'), where('sellerId', '==', user.uid)),
          (snap) => {
            setSellerAgenda(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SellerAgendaItem, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellerAgenda')
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [authReady, user, isAdmin, pushToast]);

  // Settle any confirmed orders whose rewards haven't been credited yet
  const settlePendingRewards = useCallback(async () => {
    if (!user || !privateInfo) return;
    const pending = orders.filter(
      (o) => o.paymentStatus === 'confirmed' && !o.rewardsSettled && o.rewardsGenerated > 0
    );
    if (pending.length === 0) return;

    try {
      let totalCreditsAdded = 0;
      let totalPointsAdded = 0;

      for (const ord of pending) {
        await updateDoc(doc(db, 'orders', ord.id), {
          rewardsSettled: true,
          updatedAt: serverTimestamp(),
        });

        const pts = Math.max(10, Math.round(ord.rewardsGenerated / 25));
        totalCreditsAdded += ord.rewardsGenerated;
        totalPointsAdded += pts;

        await setDoc(doc(db, 'rewardsLedger', `earn-${ord.id}`), {
          userId: user.uid,
          orderId: ord.id,
          type: 'earned',
          creditsDelta: ord.rewardsGenerated,
          pointsDelta: pts,
          description: `Créditos por pedido confirmado #${ord.orderNumber}`,
          createdAt: serverTimestamp(),
        });
      }

      const newCredits = Math.max(0, (privateInfo.creditsBalance || 0) + totalCreditsAdded);
      const newPoints = Math.max(0, (privateInfo.pointsBalance || 0) + totalPointsAdded);

      await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        creditsBalance: newCredits,
        pointsBalance: newPoints,
        updatedAt: serverTimestamp(),
      });

      // Upgrade loyalty tier if applicable (admin-approved or client display check; note rules lock loyaltyTier on user update for non-admin, so we notify)
      let nextTier: LoyaltyTier = 'nuevo';
      if (newPoints >= LOYALTY_TIER_INFO.vip.minPoints) nextTier = 'vip';
      else if (newPoints >= LOYALTY_TIER_INFO.premium.minPoints) nextTier = 'premium';
      else if (newPoints >= LOYALTY_TIER_INFO.frecuente.minPoints) nextTier = 'frecuente';

      if (isAdmin && userProfile && userProfile.loyaltyTier !== nextTier) {
        await updateDoc(doc(db, 'users', user.uid), {
          loyaltyTier: nextTier,
          updatedAt: serverTimestamp(),
        });
      }

      pushToast('success', `Se acreditaron ${totalCreditsAdded} créditos en Mis Recompensas.`);
    } catch (err) {
      console.error('Error settling rewards:', err);
    }
  }, [user, privateInfo, orders, isAdmin, userProfile, pushToast]);

  useEffect(() => {
    if (user && privateInfo && orders.some((o) => o.paymentStatus === 'confirmed' && !o.rewardsSettled && o.rewardsGenerated > 0)) {
      settlePendingRewards();
    }
  }, [user, privateInfo, orders, settlePendingRewards]);

  // Auth Actions
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('success', 'Sesión iniciada correctamente.');
    } catch (err) {
      console.error('Sign in failed:', err);
      pushToast('error', 'No se pudo iniciar sesión con Google.');
    }
  }, [pushToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    localStorage.removeItem('kora_onboarding_completed_v1');
    setSelectedStoreId(null);
    setActiveView('home');
    setTutorialRole(null);
    pushToast('info', 'Has cerrado sesión. Elige tu rol para continuar.');
  }, [pushToast]);

  const updateProfilePii = useCallback(
    async (patch: Partial<Pick<UserPrivateInfo, 'phone' | 'defaultAddress' | 'province' | 'notificationsEnabled'>>) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
        pushToast('success', 'Datos de entrega y preferencias guardados.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/info`);
      }
    },
    [user, pushToast]
  );

  // Seller onboarding & gamification progression helper
  const syncSellerGamification = useCallback(
    async (sellerUid: string, deltaXp: number, extraSales = 0, extraCompleted = 0) => {
      const current = sellers.find((s) => s.userId === sellerUid);
      if (!current) return;
      const sellerProds = [...publishedProducts, ...ownProducts].filter(
        (p) => p.sellerId === sellerUid && p.status === 'published'
      );
      const uniqueProdCount = new Set(sellerProds.map((p) => p.id)).size;
      const sellerVideoCount = activeVideos.filter((v) => v.sellerId === sellerUid).length;

      let totalXp = Math.max(0, current.xp + deltaXp);
      const nextSales = current.salesCount + extraSales;
      const nextCompleted = current.completedOrdersCount + extraCompleted;
      const completedMissions = [...current.completedMissions];
      const badges = [...current.badges];

      for (const mission of config.missionsConfig) {
        if (completedMissions.includes(mission.id)) continue;
        let achieved = false;
        if (mission.metric === 'products' && uniqueProdCount >= mission.target) achieved = true;
        if (mission.metric === 'videos' && sellerVideoCount >= mission.target) achieved = true;
        if (mission.metric === 'sales' && nextSales >= mission.target) achieved = true;
        if (mission.metric === 'completedOrders' && nextCompleted >= mission.target) achieved = true;
        if (achieved) {
          completedMissions.push(mission.id);
          if (!badges.includes(mission.badge)) badges.push(mission.badge);
          totalXp += mission.xpReward;
        }
      }

      // Determine level
      const sortedLevels = [...config.levelsConfig].sort((a, b) => b.xpRequired - a.xpRequired);
      const matchedLevel = sortedLevels.find((l) => totalXp >= l.xpRequired) ?? config.levelsConfig[0];

      await updateDoc(doc(db, 'sellers', sellerUid), {
        xp: totalXp,
        level: matchedLevel.level,
        levelName: matchedLevel.name,
        productsCount: uniqueProdCount,
        salesCount: nextSales,
        completedOrdersCount: nextCompleted,
        badges: badges.slice(0, 20),
        completedMissions: completedMissions.slice(0, 30),
        unlockedBenefits: matchedLevel.benefits.slice(0, 20),
        updatedAt: serverTimestamp(),
      });

      if (matchedLevel.level > current.level) {
        await setDoc(doc(db, 'notifications', `lvl-${sellerUid}-${Date.now()}`), {
          userId: sellerUid,
          audience: 'seller',
          type: 'level_up',
          title: `Subiste al Nivel ${matchedLevel.level}: ${matchedLevel.name}`,
          message: `Desbloqueaste nuevos beneficios para tu tienda: ${matchedLevel.benefits.join(', ')}.`,
          read: false,
          linkView: 'admin',
          createdAt: serverTimestamp(),
        });
      }
    },
    [sellers, publishedProducts, ownProducts, activeVideos, config]
  );

  const createSellerStore = useCallback(
    async (input: CreateSellerStoreInput): Promise<string | null> => {
      let activeUser = user;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch (err) {
          console.error('Google sign-in cancelled or failed:', err);
          pushToast('info', 'Inicia sesión con Google para guardar tu perfil de vendedor.');
          return null;
        }
      }

      const cleanName = input.name.trim().slice(0, MAX_LENGTHS.storeName);
      if (cleanName.length < 2) {
        pushToast('error', 'El nombre de la tienda debe tener al menos 2 caracteres.');
        return null;
      }

      const modCheck = checkProhibitedContent([cleanName, input.description, input.nicheCategory]);
      if (!modCheck.allowed) {
        pushToast('error', modCheck.message || 'Contenido restringido por política de la plataforma.');
        return null;
      }

      const storeId = sanitizeId(`store-${activeUser.uid.slice(0, 8)}-${Date.now()}`);
      const rawSlug = sanitizeId(cleanName).toLowerCase().replace(/_/g, '-').replace(/^-+|-+$/g, '');
      const fallbackSlug = storeId.toLowerCase().replace(/_/g, '-');
      const slug = (rawSlug.length >= 2 ? rawSlug : fallbackSlug).slice(0, 100);

      const cleanWhatsapp = (input.whatsapp || input.sinpePhone || '').trim().slice(0, 40);
      const cleanSinpe = (input.sinpePhone || input.whatsapp || '').trim().slice(0, 30);
      const cleanEmail = (input.contactEmail || activeUser.email || '').trim().slice(0, 200);
      const cleanAddress = (input.physicalAddress || '').trim().slice(0, 400);
      const cleanNiche = (input.nicheCategory || 'Artículos en general').trim().slice(0, 80);

      try {
        const userRef = doc(db, 'users', activeUser.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: activeUser.uid,
            displayName: (activeUser.displayName || cleanName || 'Vendedor Kora').slice(0, MAX_LENGTHS.displayName),
            photoURL: activeUser.photoURL || '',
            accountType: 'customer',
            loyaltyTier: 'nuevo',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await setDoc(doc(db, 'stores', storeId), {
          ownerId: activeUser.uid,
          name: cleanName,
          slug,
          description: (input.description || '').trim().slice(0, MAX_LENGTHS.storeDescription),
          accentColor: (input.accentColor || '#0F766E').trim().slice(0, 20) || '#0F766E',
          bannerUrl: '/src/assets/images/hero_modern_commerce_1795846201171.jpg',
          nicheCategory: cleanNiche,
          physicalAddress: cleanAddress,
          whatsapp: cleanWhatsapp,
          contactEmail: cleanEmail,
          sinpePhone: cleanSinpe,
          sinpeName: (input.sinpeName || cleanName).trim().slice(0, 100),
          bankAccount: (input.bankAccount || '').trim().slice(0, 120),
          codEnabled: true,
          pickupEnabled: true,
          deliveryEnabled: input.deliveryEnabled ?? true,
          taxId: '',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const sellerRef = doc(db, 'sellers', activeUser.uid);
        const sellerSnap = await getDoc(sellerRef);
        if (!sellerSnap.exists()) {
          await setDoc(sellerRef, {
            userId: activeUser.uid,
            storeId,
            storeName: cleanName,
            xp: 50,
            level: 1,
            levelName: config.levelsConfig[0]?.name || 'Emprendedor',
            productsCount: 0,
            salesCount: 0,
            completedOrdersCount: 0,
            badges: ['Nueva Tienda'],
            completedMissions: [],
            unlockedBenefits: config.levelsConfig[0]?.benefits || ['Catálogo ilimitado'],
            updatedAt: serverTimestamp(),
          });
        }

        await updateDoc(userRef, {
          accountType: 'seller',
          updatedAt: serverTimestamp(),
        });

        pushToast('success', `Tienda "${cleanName}" creada correctamente.`);
        return storeId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `stores/${storeId}`);
        return null;
      }
    },
    [user, config.levelsConfig, pushToast]
  );

  const saveStoreSettings = useCallback(
    async (storeId: string, patch: Partial<Store>) => {
      if (!user) return;
      const modCheck = checkProhibitedContent([
        patch.name,
        patch.description,
        patch.nicheCategory,
      ]);
      if (!modCheck.allowed) {
        pushToast('error', modCheck.message || 'Contenido restringido por política de la plataforma.');
        return;
      }

      const sanitizedPatch: Record<string, unknown> = {};

      if (patch.name !== undefined) {
        const cleanName = String(patch.name).trim().slice(0, MAX_LENGTHS.storeName);
        if (cleanName.length < 2) {
          pushToast('error', 'El nombre de la tienda debe tener al menos 2 caracteres.');
          return;
        }
        sanitizedPatch.name = cleanName;
        if (patch.slug === undefined) {
          const derived = sanitizeId(cleanName).toLowerCase().replace(/_/g, '-').replace(/^-+|-+$/g, '');
          if (derived.length >= 2) {
            sanitizedPatch.slug = derived.slice(0, 100);
          }
        }
      }
      if (patch.slug !== undefined) {
        const cleanSlug = sanitizeId(String(patch.slug)).toLowerCase().replace(/_/g, '-').replace(/^-+|-+$/g, '');
        if (cleanSlug.length >= 2) {
          sanitizedPatch.slug = cleanSlug.slice(0, 100);
        }
      }
      if (patch.description !== undefined) {
        sanitizedPatch.description = String(patch.description).trim().slice(0, MAX_LENGTHS.storeDescription);
      }
      if (patch.accentColor !== undefined) {
        sanitizedPatch.accentColor = (String(patch.accentColor).trim() || '#0F766E').slice(0, 20);
      }
      if (patch.bannerUrl !== undefined) {
        sanitizedPatch.bannerUrl = String(patch.bannerUrl).trim().slice(0, 500);
      }
      if (patch.nicheCategory !== undefined) {
        sanitizedPatch.nicheCategory = String(patch.nicheCategory).trim().slice(0, 80);
      }
      if (patch.physicalAddress !== undefined) {
        sanitizedPatch.physicalAddress = String(patch.physicalAddress).trim().slice(0, 400);
      }
      if (patch.whatsapp !== undefined) {
        sanitizedPatch.whatsapp = String(patch.whatsapp).trim().slice(0, 40);
      }
      if (patch.contactEmail !== undefined) {
        sanitizedPatch.contactEmail = String(patch.contactEmail).trim().slice(0, 200);
      }
      if (patch.sinpePhone !== undefined) {
        sanitizedPatch.sinpePhone = String(patch.sinpePhone).trim().slice(0, 30);
      }
      if (patch.sinpeName !== undefined) {
        sanitizedPatch.sinpeName = String(patch.sinpeName).trim().slice(0, 100);
      }
      if (patch.bankAccount !== undefined) {
        sanitizedPatch.bankAccount = String(patch.bankAccount).trim().slice(0, 120);
      }
      if (patch.taxId !== undefined) {
        sanitizedPatch.taxId = String(patch.taxId).trim().slice(0, 40);
      }
      if (patch.codEnabled !== undefined) {
        sanitizedPatch.codEnabled = Boolean(patch.codEnabled);
      }
      if (patch.pickupEnabled !== undefined) {
        sanitizedPatch.pickupEnabled = Boolean(patch.pickupEnabled);
      }
      if (patch.deliveryEnabled !== undefined) {
        sanitizedPatch.deliveryEnabled = Boolean(patch.deliveryEnabled);
      }
      if (patch.status === 'active' || patch.status === 'paused') {
        sanitizedPatch.status = patch.status;
      }

      try {
        await updateDoc(doc(db, 'stores', storeId), {
          ...sanitizedPatch,
          updatedAt: serverTimestamp(),
        });
        pushToast('success', 'Tienda actualizada correctamente.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
      }
    },
    [user, pushToast]
  );

  const deleteStore = useCallback(
    async (storeId: string) => {
      if (!user) return;
      try {
        const prodQuery = isAdmin
          ? query(collection(db, 'products'), where('storeId', '==', storeId))
          : query(collection(db, 'products'), where('storeId', '==', storeId), where('sellerId', '==', user.uid));
        const prodSnap = await getDocs(prodQuery);
        if (!prodSnap.empty) {
          const docs = prodSnap.docs;
          for (let i = 0; i < docs.length; i += 400) {
            const batch = writeBatch(db);
            for (const d of docs.slice(i, i + 400)) {
              batch.delete(d.ref);
            }
            await batch.commit();
          }
        }
        await deleteDoc(doc(db, 'stores', storeId));
        setSelectedStoreId((prev) => (prev === storeId ? null : prev));
        pushToast('info', 'Tienda y sus artículos eliminados.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `stores/${storeId}`);
      }
    },
    [user, isAdmin, pushToast]
  );

  // Cart Actions
  const addToCart = useCallback(
    async (product: Product, quantity = 1, variantLabel = '', priceDelta = 0) => {
      if (product.stock <= 0) {
        pushToast('error', 'Este producto está agotado actualmente.');
        return;
      }
      const basePrice = product.salePrice && product.salePrice > 0 && product.salePrice < product.price
        ? product.salePrice
        : product.price;
      const unitPrice = Math.max(0, basePrice + priceDelta);
      const itemId = sanitizeId(`${product.id}-${variantLabel || 'std'}`);

      const existing = cart.find((c) => c.id === itemId);
      const nextQty = Math.min(product.stock, (existing?.quantity || 0) + quantity);

      if (existing && nextQty === existing.quantity) {
        pushToast('info', `Alcanzaste el stock máximo disponible (${product.stock} u.).`);
        return;
      }

      if (!user) {
        const nextCart: CartItem[] = existing
          ? cart.map((c) => (c.id === itemId ? { ...c, quantity: nextQty } : c))
          : [
              ...cart,
              {
                id: itemId,
                userId: 'guest',
                productId: product.id,
                storeId: product.storeId,
                sellerId: product.sellerId,
                name: product.name,
                variantLabel,
                image: product.images[0] || '',
                unitPrice,
                quantity: nextQty,
              },
            ];
        setCart(nextCart);
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(nextCart));
        pushToast('success', `${product.name} agregado al carrito.`);
        return;
      }

      try {
        await setDoc(doc(db, 'users', user.uid, 'cart', itemId), {
          userId: user.uid,
          productId: product.id,
          storeId: product.storeId,
          sellerId: product.sellerId,
          name: product.name.slice(0, MAX_LENGTHS.productName),
          variantLabel: variantLabel.slice(0, 80),
          image: product.images[0] || '',
          unitPrice,
          quantity: nextQty,
          addedAt: serverTimestamp(),
        });
        pushToast('success', `${product.name} agregado al carrito.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/cart/${itemId}`);
      }
    },
    [cart, user, pushToast]
  );

  const updateCartQty = useCallback(
    async (itemId: string, qty: number) => {
      const target = cart.find((c) => c.id === itemId);
      if (!target) return;
      const prod = products.find((p) => p.id === target.productId);
      const maxAllowed = prod ? prod.stock : 99;
      const safeQty = Math.min(maxAllowed, Math.max(1, qty));

      if (!user) {
        const next = cart.map((c) => (c.id === itemId ? { ...c, quantity: safeQty } : c));
        setCart(next);
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', user.uid, 'cart', itemId), {
          quantity: safeQty,
          addedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/cart/${itemId}`);
      }
    },
    [cart, products, user]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      if (!user) {
        const next = cart.filter((c) => c.id !== itemId);
        setCart(next);
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'cart', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/cart/${itemId}`);
      }
    },
    [cart, user]
  );

  const clearCart = useCallback(async () => {
    if (!user) {
      setCart([]);
      localStorage.removeItem(GUEST_CART_KEY);
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const item of cart) {
        batch.delete(doc(db, 'users', user.uid, 'cart', item.id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/cart`);
    }
  }, [cart, user]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        pushToast('info', 'Inicia sesión con Google para guardar tus productos favoritos.');
        return;
      }
      try {
        const ref = doc(db, 'users', user.uid, 'wishlist', productId);
        if (wishlistIds.includes(productId)) {
          await deleteDoc(ref);
          pushToast('info', 'Eliminado de favoritos.');
        } else {
          await setDoc(ref, {
            userId: user.uid,
            productId,
            addedAt: serverTimestamp(),
          });
          pushToast('success', 'Guardado en tus favoritos.');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/wishlist/${productId}`);
      }
    },
    [user, wishlistIds, pushToast]
  );

  const toggleStockAlert = useCallback(
    async (productId: string) => {
      if (!user) {
        pushToast('info', 'Inicia sesión para recibir avisos de reposición.');
        return;
      }
      const alertId = sanitizeId(`${user.uid}-${productId}`);
      try {
        const ref = doc(db, 'stockAlerts', alertId);
        if (stockAlertProductIds.includes(productId)) {
          await deleteDoc(ref);
          pushToast('info', 'Aviso de reposición cancelado.');
        } else {
          await setDoc(ref, {
            userId: user.uid,
            productId,
            type: 'restock',
            notified: false,
            createdAt: serverTimestamp(),
          });
          pushToast('success', 'Te avisaremos en cuanto este producto vuelva a tener stock.');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `stockAlerts/${alertId}`);
      }
    },
    [user, stockAlertProductIds, pushToast]
  );

  // Place Order
  const placeOrder = useCallback(
    async (input: CheckoutInput): Promise<Order[]> => {
      if (!user || !privateInfo) {
        throw new Error('Debes iniciar sesión con Google para confirmar tu compra.');
      }
      if (cart.length === 0) {
        throw new Error('Tu carrito está vacío.');
      }

      // Ensure starter products exist in Firestore if the user checks out before admin seeded
      if (usingStarterFallback) {
        throw new Error('El catálogo inicial aún se está sincronizando. El administrador debe inicializar la tienda primero.');
      }

      // Validate stock against live products
      for (const item of cart) {
        const liveProd = products.find((p) => p.id === item.productId);
        if (!liveProd || liveProd.stock < item.quantity) {
          throw new Error(`Inventario insuficiente para "${item.name}". Disponible: ${liveProd?.stock ?? 0}.`);
        }
      }

      const zone = config.shippingZones.find((z) => z.id === input.shippingZoneId) || config.shippingZones[0];
      const coupon = input.couponCode
        ? coupons.find(
            (c) =>
              c.code.toUpperCase() === input.couponCode!.trim().toUpperCase() &&
              c.active &&
              c.usedCount < c.maxUses
          )
        : undefined;

      // Group items by storeId
      const grouped = new Map<string, CartItem[]>();
      for (const item of cart) {
        const list = grouped.get(item.storeId) || [];
        list.push(item);
        grouped.set(item.storeId, list);
      }

      const createdOrders: Order[] = [];
      let remainingCredits = Math.min(Math.max(0, input.creditsToUse), privateInfo.creditsBalance || 0);
      const tierBonusPct = LOYALTY_TIER_INFO[userProfile?.loyaltyTier || 'nuevo']?.bonusPct || 0;

      for (const [storeId, storeItems] of grouped.entries()) {
        const store = stores.find((s) => s.id === storeId) || stores[0];
        const sellerId = storeItems[0].sellerId;
        const subtotal = storeItems.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);

        let discountAmount = 0;
        if (coupon && subtotal >= coupon.minOrderAmount) {
          if (coupon.discountType === 'percent') {
            discountAmount = Math.round((subtotal * coupon.value) / 100);
          } else {
            discountAmount = Math.min(subtotal, coupon.value);
          }
        }

        const afterDiscount = Math.max(0, subtotal - discountAmount);
        const creditsUsed = Math.min(remainingCredits, afterDiscount);
        remainingCredits -= creditsUsed;

        const shippingCost = zone.costCrc;
        const netMerchandise = Math.max(0, afterDiscount - creditsUsed);
        const total = netMerchandise + shippingCost;

        // Commission calculated strictly on merchandise base (never shipping!)
        const commissionAmount = Math.round((netMerchandise * config.platformCommissionPct) / 100);
        const rawRewards =
          netMerchandise >= config.minOrderForCredits
            ? Math.round(
                ((commissionAmount * config.rewardsFundPct) / 100) * (1 + tierBonusPct / 100)
              )
            : 0;
        const rewardsGenerated = Math.min(rawRewards, config.maxCreditsPerOrder);

        const orderId = sanitizeId(`ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const orderNumber = `KM-${String(Date.now()).slice(-6)}`;

        const initialOrderStatus: OrderStatus =
          input.paymentMethod === 'cod' ? 'pendiente' : 'pago_pendiente';
        const initialPaymentStatus =
          input.paymentProofUrl ? 'awaiting_verification' : 'pending';

        const orderPayload: Record<string, unknown> = {
          orderNumber,
          customerId: user.uid,
          customerName: input.customerName.trim().slice(0, 120),
          customerEmail: (input.customerEmail || user.email || '').slice(0, 200),
          customerPhone: input.customerPhone.trim().slice(0, 40),
          storeId: store.id,
          sellerId,
          items: storeItems.map((i) => ({
            productId: i.productId,
            name: i.name,
            variantLabel: i.variantLabel || '',
            image: i.image || '',
            unitPrice: i.unitPrice,
            quantity: i.quantity,
          })),
          subtotal,
          discountAmount,
          couponCode: coupon ? coupon.code : '',
          creditsUsed,
          shippingCost,
          commissionAmount,
          rewardsGenerated,
          total,
          currency,
          paymentMethod: input.paymentMethod,
          paymentStatus: initialPaymentStatus,
          paymentProofUrl: input.paymentProofUrl || '',
          orderStatus: initialOrderStatus,
          shippingMethod: input.shippingMethod.slice(0, 80),
          shippingZone: zone.name.slice(0, 80),
          shippingAddress: input.shippingAddress.trim().slice(0, MAX_LENGTHS.address),
          referralSource: (input.referralSource || '').slice(0, 120),
          notes: (input.notes || '').slice(0, MAX_LENGTHS.notes),
          rewardsSettled: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(doc(db, 'orders', orderId), orderPayload);

        // Update product inventory & create movement logs
        for (const item of storeItems) {
          const liveProd = products.find((p) => p.id === item.productId);
          if (!liveProd) continue;
          const prevStock = liveProd.stock;
          const nextStock = Math.max(0, prevStock - item.quantity);

          await updateDoc(doc(db, 'products', item.productId), {
            stock: nextStock,
            salesCount: liveProd.salesCount + item.quantity,
            updatedAt: serverTimestamp(),
          });

          await setDoc(doc(db, 'inventoryMovements', `mov-${orderId}-${item.productId}`), {
            productId: item.productId,
            productName: item.name.slice(0, MAX_LENGTHS.productName),
            sellerId,
            type: 'salida',
            quantityDelta: -item.quantity,
            previousStock: prevStock,
            newStock: nextStock,
            reason: `Venta pedido #${orderNumber}`,
            orderId,
            createdBy: user.uid,
            createdAt: serverTimestamp(),
          });

          if (nextStock <= liveProd.minStockAlert) {
            await setDoc(doc(db, 'notifications', `lowstock-${item.productId}-${Date.now()}`), {
              userId: sellerId,
              audience: 'seller',
              type: nextStock === 0 ? 'out_of_stock' : 'low_stock',
              title: nextStock === 0 ? `Producto agotado: ${item.name}` : `Stock bajo: ${item.name}`,
              message: `Quedan ${nextStock} unidades disponibles (mínimo configurado: ${liveProd.minStockAlert}).`,
              read: false,
              linkView: 'admin',
              createdAt: serverTimestamp(),
            });
          }
        }

        // Redeem credits if used
        if (creditsUsed > 0) {
          await setDoc(doc(db, 'rewardsLedger', `red-${orderId}`), {
            userId: user.uid,
            orderId,
            type: 'redeemed',
            creditsDelta: -creditsUsed,
            pointsDelta: 0,
            description: `Canje en pedido #${orderNumber}`,
            createdAt: serverTimestamp(),
          });
        }

        // Increment coupon usedCount
        if (coupon) {
          await updateDoc(doc(db, 'coupons', coupon.id), {
            usedCount: coupon.usedCount + 1,
          });
        }

        // Notifications for customer & seller
        await setDoc(doc(db, 'notifications', `notif-cust-${orderId}`), {
          userId: user.uid,
          audience: 'customer',
          type: 'order_created',
          title: `Pedido #${orderNumber} registrado`,
          message: `Tu orden por ₡${Math.round(total).toLocaleString('es-CR')} está en proceso.`,
          read: false,
          linkView: 'rewards',
          createdAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'notifications', `notif-sell-${orderId}`), {
          userId: sellerId,
          audience: 'seller',
          type: 'new_order',
          title: `Nuevo pedido #${orderNumber}`,
          message: `${input.customerName} realizó una compra por ₡${Math.round(total).toLocaleString('es-CR')}.`,
          read: false,
          linkView: 'admin',
          createdAt: serverTimestamp(),
        });

        createdOrders.push({ id: orderId, ...(orderPayload as Omit<Order, 'id'>) });
      }

      // Deduct used credits from private/info & save latest shipping info
      const totalCreditsSpent = createdOrders.reduce((acc, o) => acc + o.creditsUsed, 0);
      await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        creditsBalance: Math.max(0, (privateInfo.creditsBalance || 0) - totalCreditsSpent),
        phone: input.customerPhone.trim().slice(0, 40),
        defaultAddress: input.shippingAddress.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });

      await clearCart();
      pushToast('success', 'Pedido confirmado correctamente.');
      return createdOrders;
    },
    [
      user,
      privateInfo,
      cart,
      usingStarterFallback,
      products,
      config,
      coupons,
      userProfile,
      stores,
      currency,
      clearCart,
      pushToast,
    ]
  );

  const attachPaymentProof = useCallback(
    async (orderId: string, proofUrl: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          paymentProofUrl: proofUrl,
          paymentStatus: 'awaiting_verification',
          orderStatus: 'pago_pendiente',
          updatedAt: serverTimestamp(),
        });
        pushToast('success', 'Comprobante adjuntado. El vendedor lo verificará pronto.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [user, pushToast]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, newStatus: OrderStatus, notes?: string) => {
      if (!user) return;
      const target = [...orders, ...sellerOrders, ...allOrders].find((o) => o.id === orderId);
      if (!target) return;

      try {
        let nextPaymentStatus = target.paymentStatus;
        if (newStatus === 'pago_confirmado' || newStatus === 'en_preparacion' || newStatus === 'listo_para_enviar' || newStatus === 'enviado' || newStatus === 'entregado') {
          nextPaymentStatus = 'confirmed';
        } else if (newStatus === 'devuelto' || newStatus === 'cancelado') {
          nextPaymentStatus = target.paymentStatus === 'confirmed' ? 'refunded' : 'pending';
        }

        await updateDoc(doc(db, 'orders', orderId), {
          orderStatus: newStatus,
          paymentStatus: nextPaymentStatus,
          notes: notes !== undefined ? notes.slice(0, MAX_LENGTHS.notes) : target.notes || '',
          updatedAt: serverTimestamp(),
        });

        // If cancelled or returned, restore inventory
        if ((newStatus === 'cancelado' || newStatus === 'devuelto') && target.orderStatus !== 'cancelado' && target.orderStatus !== 'devuelto') {
          for (const item of target.items) {
            const prod = [...products, ...allSellerProducts].find((p) => p.id === item.productId);
            if (!prod) continue;
            const prevStock = prod.stock;
            const nextStock = prevStock + item.quantity;
            await updateDoc(doc(db, 'products', prod.id), {
              stock: nextStock,
              salesCount: Math.max(0, prod.salesCount - item.quantity),
              updatedAt: serverTimestamp(),
            });
            await setDoc(doc(db, 'inventoryMovements', `ret-${orderId}-${prod.id}-${Date.now()}`), {
              productId: prod.id,
              productName: prod.name.slice(0, MAX_LENGTHS.productName),
              sellerId: target.sellerId,
              type: 'devolucion',
              quantityDelta: item.quantity,
              previousStock: prevStock,
              newStock: nextStock,
              reason: `Reposición por pedido ${newStatus} #${target.orderNumber}`,
              orderId,
              createdBy: user.uid,
              createdAt: serverTimestamp(),
            });
          }
        }

        // Award seller XP on payment confirmation or delivery
        if (newStatus === 'pago_confirmado' && target.paymentStatus !== 'confirmed') {
          await syncSellerGamification(target.sellerId, config.xpRules.xpPerSale, 1, 0);
        } else if (newStatus === 'entregado' && target.orderStatus !== 'entregado') {
          await syncSellerGamification(target.sellerId, config.xpRules.xpPerCompletedOrder, 0, 1);
        }

        // Notify customer
        await setDoc(doc(db, 'notifications', `ord-upd-${orderId}-${Date.now()}`), {
          userId: target.customerId,
          audience: 'customer',
          type: 'order_status',
          title: `Pedido #${target.orderNumber}: ${newStatus.replace(/_/g, ' ')}`,
          message: `Tu orden cambió a estado "${newStatus.replace(/_/g, ' ')}".`,
          read: false,
          linkView: 'rewards',
          createdAt: serverTimestamp(),
        });

        pushToast('success', `Pedido #${target.orderNumber} actualizado.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [user, orders, sellerOrders, allOrders, products, allSellerProducts, syncSellerGamification, config.xpRules, pushToast]
  );

  // Seller / Admin CRUD
  const saveProduct = useCallback(
    async (input: Partial<Product> & { id?: string }): Promise<string> => {
      if (!user) throw new Error('Debes iniciar sesión.');
      const targetStore =
        (input.storeId ? stores.find((s) => s.id === input.storeId) : null) || myStore || stores[0];
      if (!targetStore) throw new Error('Crea tu tienda primero antes de publicar productos.');

      const modCheck = checkProhibitedContent([
        input.name,
        input.shortDescription,
        input.description,
        input.category,
        input.brand,
        input.tags,
      ]);
      if (!modCheck.allowed) {
        throw new Error(modCheck.message || 'Artículo restringido por políticas de Kora Mercado.');
      }

      const cleanImages = Array.isArray(input.images)
        ? input.images.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 8)
        : [];
      if (cleanImages.length === 0) {
        throw new Error('Debes subir o agregar al menos una fotografía de tu artículo.');
      }

      const isNew = !input.id;
      const productId = input.id ? sanitizeId(input.id) : sanitizeId(`prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

      const payload: Record<string, unknown> = {
        storeId: input.storeId || targetStore.id,
        sellerId: input.sellerId || user.uid,
        name: String(input.name || 'Producto sin nombre').trim().slice(0, MAX_LENGTHS.productName),
        shortDescription: String(input.shortDescription || '').trim().slice(0, MAX_LENGTHS.shortDescription),
        description: String(input.description || '').trim().slice(0, MAX_LENGTHS.description),
        sku: String(input.sku || `SKU-${Date.now().toString().slice(-6)}`).trim().slice(0, MAX_LENGTHS.sku),
        category: String(input.category || 'General').trim().slice(0, MAX_LENGTHS.category),
        condition: input.condition === 'usado' || input.condition === 'servicio' ? input.condition : 'nuevo',
        brand: String(input.brand || targetStore.name).trim().slice(0, MAX_LENGTHS.brand),
        tags: Array.isArray(input.tags) ? input.tags.slice(0, 10) : [],
        images: cleanImages,
        videoUrl: String(input.videoUrl || '').trim().slice(0, 500),
        price: Math.max(0, Number(input.price) || 0),
        salePrice: Number(input.salePrice) > 0 ? Number(input.salePrice) : 0,
        cost: Number(input.cost) >= 0 ? Number(input.cost) : 0,
        stock: Math.max(0, Math.round(Number(input.stock) || 0)),
        minStockAlert: Math.max(0, Math.round(Number(input.minStockAlert) || 3)),
        reservedStock: Math.max(0, Math.round(Number(input.reservedStock) || 0)),
        variants: Array.isArray(input.variants) ? input.variants.slice(0, 20) : [],
        colors: Array.isArray(input.colors) ? input.colors.slice(0, 10) : [],
        sizes: Array.isArray(input.sizes) ? input.sizes.slice(0, 10) : [],
        dimensions: String(input.dimensions || '').slice(0, 80),
        weightKg: Math.max(0, Number(input.weightKg) || 0),
        shippingInfo: String(input.shippingInfo || 'Envío a todo Costa Rica').slice(0, 300),
        status: input.status || 'published',
        featured: Boolean(input.featured),
        isDailyDeal: Boolean(input.isDailyDeal),
        salesCount: input.salesCount ?? 0,
        ratingAvg: input.ratingAvg ?? 5,
        ratingCount: input.ratingCount ?? 0,
        viewsCount: input.viewsCount ?? 0,
        updatedAt: serverTimestamp(),
      };

      try {
        if (isNew) {
          payload.createdAt = serverTimestamp();
          await setDoc(doc(db, 'products', productId), payload);
          await syncSellerGamification(user.uid, config.xpRules.xpPerProduct);
          pushToast('success', 'Producto publicado. Ganaste XP por completar tu catálogo.');
        } else {
          await updateDoc(doc(db, 'products', productId), payload);
          pushToast('success', 'Producto actualizado.');
        }
        return productId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
      }
    },
    [user, myStore, stores, syncSellerGamification, config.xpRules.xpPerProduct, pushToast]
  );

  const duplicateProduct = useCallback(
    async (product: Product) => {
      await saveProduct({
        ...product,
        id: undefined,
        name: `${product.name} (Copia)`.slice(0, MAX_LENGTHS.productName),
        sku: `${product.sku}-CP`.slice(0, MAX_LENGTHS.sku),
        status: 'draft',
        salesCount: 0,
        viewsCount: 0,
      });
    },
    [saveProduct]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!user) return;
      try {
        let prod = [...publishedProducts, ...ownProducts, ...adminProducts].find((p) => p.id === productId);
        if (!prod) {
          const snap = await getDoc(doc(db, 'products', productId));
          if (snap.exists()) {
            prod = { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) };
          }
        }
        if (prod && prod.storeId) {
          const recordId = sanitizeId(`del-${productId}-${Date.now()}`);
          const effectivePrice =
            prod.salePrice && prod.salePrice > 0 && prod.salePrice < prod.price
              ? prod.salePrice
              : prod.price || 0;
          await setDoc(doc(db, 'deletedProducts', recordId), {
            productId: sanitizeId(productId),
            storeId: sanitizeId(prod.storeId),
            sellerId: sanitizeId(prod.sellerId || user.uid),
            name: (prod.name || 'Producto eliminado').trim().slice(0, MAX_LENGTHS.productName) || 'Producto eliminado',
            sku: (prod.sku || 'SIN-SKU').trim().slice(0, MAX_LENGTHS.sku) || 'SIN-SKU',
            category: (prod.category || 'General').trim().slice(0, MAX_LENGTHS.category) || 'General',
            price: Math.max(0, Number(effectivePrice) || 0),
            salesCount: Math.max(0, Math.round(Number(prod.salesCount) || 0)),
            viewsCount: Math.max(0, Math.round(Number(prod.viewsCount) || 0)),
            image: (prod.images?.[0] || '').slice(0, 500),
            deletedAt: serverTimestamp(),
          });
        }
        await deleteDoc(doc(db, 'products', productId));
        pushToast('info', 'Producto eliminado del catálogo y registrado en el historial.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
      }
    },
    [user, publishedProducts, ownProducts, adminProducts, pushToast]
  );

  const adjustInventory = useCallback(
    async (productId: string, newStock: number, type: InventoryMovement['type'], reason: string) => {
      if (!user) return;
      const prod = [...products, ...allSellerProducts].find((p) => p.id === productId);
      if (!prod) return;
      const safeStock = Math.max(0, Math.round(newStock));
      const delta = safeStock - prod.stock;
      try {
        await updateDoc(doc(db, 'products', productId), {
          stock: safeStock,
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'inventoryMovements', `adj-${productId}-${Date.now()}`), {
          productId,
          productName: prod.name.slice(0, MAX_LENGTHS.productName),
          sellerId: prod.sellerId,
          type,
          quantityDelta: delta,
          previousStock: prod.stock,
          newStock: safeStock,
          reason: reason.trim().slice(0, 240) || 'Ajuste manual de inventario',
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
        pushToast('success', `Inventario actualizado a ${safeStock} unidades.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      }
    },
    [user, products, allSellerProducts, pushToast]
  );

  const importProductsFromCsv = useCallback(
    async (rows: Array<Record<string, string>>): Promise<number> => {
      if (!user) return 0;
      let count = 0;
      for (const row of rows.slice(0, 50)) {
        const name = row.nombre || row.name;
        const price = Number(row.precio || row.price || 0);
        if (!name || price <= 0) continue;
        await saveProduct({
          name,
          shortDescription: row.resumen || row.shortdescription || name,
          description: row.descripcion || row.description || name,
          sku: row.sku || `CSV-${Date.now().toString().slice(-4)}-${count}`,
          category: row.categoria || row.category || 'General',
          brand: row.marca || row.brand || '',
          price,
          salePrice: Number(row.oferta || row.saleprice || 0),
          cost: Number(row.costo || row.cost || 0),
          stock: Math.max(0, Math.round(Number(row.stock || row.cantidad || 10))),
          minStockAlert: 3,
          status: 'published',
        });
        count++;
      }
      return count;
    },
    [user, saveProduct]
  );

  const saveVideo = useCallback(
    async (video: Omit<CommercialVideo, 'id' | 'likesCount' | 'sharesCount' | 'viewsCount' | 'createdAt'>) => {
      if (!user) return;
      const modCheck = checkProhibitedContent([video.title, video.caption]);
      if (!modCheck.allowed) {
        pushToast('error', modCheck.message || 'Reel bloqueado por políticas de Kora Mercado.');
        return;
      }
      const videoId = sanitizeId(`vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      try {
        const docPayload: Record<string, unknown> = {
          storeId: sanitizeId(video.storeId),
          sellerId: user.uid,
          productId: sanitizeId(video.productId),
          relatedProductIds: Array.isArray(video.relatedProductIds) ? video.relatedProductIds.slice(0, 6) : [],
          title: video.title.trim().slice(0, 140),
          caption: (video.caption || '').trim().slice(0, 300),
          videoUrl: video.videoUrl.trim().slice(0, 500),
          posterUrl: video.posterUrl.trim().slice(0, 500),
          active: Boolean(video.active),
          likesCount: 0,
          sharesCount: 0,
          viewsCount: 0,
          createdAt: serverTimestamp(),
        };
        if (video.audioUrl?.trim()) docPayload.audioUrl = video.audioUrl.trim().slice(0, 500);
        if (video.audioTitle?.trim()) docPayload.audioTitle = video.audioTitle.trim().slice(0, 120);
        if (typeof video.audioVolume === 'number' && Number.isFinite(video.audioVolume)) {
          docPayload.audioVolume = Math.max(0, Math.min(1, video.audioVolume));
        }
        if (typeof video.videoVolume === 'number' && Number.isFinite(video.videoVolume)) {
          docPayload.videoVolume = Math.max(0, Math.min(1, video.videoVolume));
        }
        if (typeof video.audioStartSec === 'number' && Number.isFinite(video.audioStartSec)) {
          docPayload.audioStartSec = Math.max(0, Math.min(600, video.audioStartSec));
        }
        if (typeof video.trimStartSec === 'number' && Number.isFinite(video.trimStartSec)) {
          docPayload.trimStartSec = Math.max(0, Math.min(600, video.trimStartSec));
        }
        if (typeof video.trimEndSec === 'number' && Number.isFinite(video.trimEndSec)) {
          docPayload.trimEndSec = Math.max(0, Math.min(600, video.trimEndSec));
        }

        await setDoc(doc(db, 'videos', videoId), docPayload);
        await syncSellerGamification(user.uid, config.xpRules.xpPerVideo);
        pushToast('success', 'Video comercial publicado. Ganaste XP de creador.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `videos/${videoId}`);
      }
    },
    [user, syncSellerGamification, config.xpRules.xpPerVideo, pushToast]
  );

  const interactVideo = useCallback(
    async (videoId: string, field: 'likesCount' | 'sharesCount' | 'viewsCount') => {
      if (!user) return;
      const vid = videos.find((v) => v.id === videoId);
      if (!vid || usingStarterFallback) return;
      try {
        await updateDoc(doc(db, 'videos', videoId), {
          [field]: (vid[field] || 0) + 1,
        });
      } catch {
        // Non-blocking telemetry counter
      }
    },
    [user, videos, usingStarterFallback]
  );

  const submitReview = useCallback(
    async (productId: string, rating: number, comment: string) => {
      if (!user || !privateInfo) {
        pushToast('info', 'Inicia sesión con Google para publicar tu reseña.');
        return;
      }
      const prod = products.find((p) => p.id === productId);
      if (!prod) return;

      const hasPurchased = orders.some(
        (o) => o.paymentStatus === 'confirmed' && o.items.some((i) => i.productId === productId)
      );
      const reviewId = sanitizeId(`rev-${user.uid}-${Date.now()}`);
      try {
        await setDoc(doc(db, 'products', productId, 'reviews', reviewId), {
          userId: user.uid,
          authorName: (user.displayName || 'Cliente Verificado').slice(0, 100),
          rating: Math.min(5, Math.max(1, Math.round(rating))),
          comment: comment.trim().slice(0, MAX_LENGTHS.reviewComment),
          verifiedPurchase: hasPurchased,
          createdAt: serverTimestamp(),
        });

        const nextCount = (prod.ratingCount || 0) + 1;
        const nextAvg = Number(
          (((prod.ratingAvg || 5) * (prod.ratingCount || 0) + rating) / nextCount).toFixed(2)
        );
        await updateDoc(doc(db, 'products', productId), {
          ratingAvg: nextAvg,
          ratingCount: nextCount,
          updatedAt: serverTimestamp(),
        });

        if (hasPurchased) {
          await setDoc(doc(db, 'rewardsLedger', `rev-rew-${reviewId}`), {
            userId: user.uid,
            type: 'review',
            creditsDelta: 300,
            pointsDelta: 20,
            description: `Recompensa por reseña verificada en ${prod.name}`,
            createdAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
            creditsBalance: (privateInfo.creditsBalance || 0) + 300,
            pointsBalance: (privateInfo.pointsBalance || 0) + 20,
            updatedAt: serverTimestamp(),
          });
          pushToast('success', 'Reseña publicada. Ganaste ₡300 en créditos por compra verificada.');
        } else {
          pushToast('success', 'Gracias por tu calificación.');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}/reviews/${reviewId}`);
      }
    },
    [user, privateInfo, products, orders, pushToast]
  );

  const saveCoupon = useCallback(
    async (coupon: Omit<Coupon, 'id' | 'usedCount' | 'createdAt'>) => {
      if (!user) return;
      const code = coupon.code.toUpperCase().replace(/[^A-Z0-9_\-]/g, '').slice(0, MAX_LENGTHS.couponCode);
      if (code.length < 3) {
        pushToast('error', 'El código debe tener al menos 3 caracteres.');
        return;
      }
      try {
        await setDoc(doc(db, 'coupons', code), {
          ...coupon,
          code,
          sellerId: user.uid,
          usedCount: 0,
          createdAt: serverTimestamp(),
        });
        pushToast('success', `Cupón ${code} guardado.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coupons/${code}`);
      }
    },
    [user, pushToast]
  );

  const toggleCouponActive = useCallback(
    async (couponId: string, active: boolean) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'coupons', couponId), { active });
        pushToast('info', active ? 'Cupón activado.' : 'Cupón desactivado.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `coupons/${couponId}`);
      }
    },
    [user, pushToast]
  );

  const savePlatformConfig = useCallback(
    async (newConfig: PlatformConfig) => {
      if (!isAdmin) {
        pushToast('error', 'Solo el administrador principal puede actualizar la configuración global.');
        return;
      }
      try {
        await setDoc(doc(db, 'platformConfig', 'global'), {
          ...newConfig,
          updatedAt: serverTimestamp(),
        });
        pushToast('success', 'Configuración global guardada.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'platformConfig/global');
      }
    },
    [isAdmin, pushToast]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'notifications', id), { read: true });
      } catch {
        // Ignore non-critical read toggle
      }
    },
    [user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const item of unread.slice(0, 450)) {
        batch.update(doc(db, 'notifications', item.id), { read: true });
      }
      await batch.commit();
      pushToast('success', 'Todas las notificaciones marcadas como leídas.');
    } catch {
      // Non-blocking bulk read
    }
  }, [user, notifications, pushToast]);

  const updateNotificationPrefs = useCallback(
    (patch: Partial<NotificationPreferences>) => {
      setNotificationPrefs((prev) => {
        const next: NotificationPreferences = {
          ...prev,
          ...patch,
          categories: patch.categories ? { ...prev.categories, ...patch.categories } : prev.categories,
        };
        saveNotificationPrefs(next);
        notificationPrefsRef.current = next;
        if (typeof patch.enabled === 'boolean' && user) {
          updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
            notificationsEnabled: patch.enabled,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        return next;
      });
    },
    [user]
  );

  const requestBrowserNotificationPermission = useCallback(async () => {
    const result = await requestBrowserPermission();
    if (result === 'granted') {
      updateNotificationPrefs({ enabled: true });
      if (notificationPrefsRef.current.soundEnabled && notificationPrefsRef.current.tone !== 'silencio') {
        playNotificationTone(notificationPrefsRef.current.tone);
      }
      void triggerDeviceNotification({
        title: 'Kora Mercado',
        body: 'Las notificaciones en tu dispositivo quedaron activadas correctamente.',
        tag: `kora-perm-${Date.now()}`,
        url: '/',
      });
      pushToast('success', 'Notificaciones del dispositivo activadas.');
    } else if (result === 'denied') {
      pushToast('error', 'El navegador bloqueó las notificaciones. Puedes habilitarlas en los ajustes del sitio.');
    } else if (result === 'unsupported') {
      pushToast('info', 'Este navegador solo muestra alertas dentro de la aplicación.');
    }
    return result;
  }, [pushToast, updateNotificationPrefs]);

  const sendTestNotification = useCallback(async () => {
    const prefs = notificationPrefsRef.current;
    if (prefs.soundEnabled && prefs.tone !== 'silencio') {
      playNotificationTone(prefs.tone);
    }
    const sent = await triggerDeviceNotification({
      title: 'Prueba de notificación · Kora Mercado',
      body: 'Así sonarán y aparecerán tus avisos configurados.',
      tag: `kora-test-${Date.now()}`,
      url: '/',
    });
    if (sent) {
      pushToast('success', 'Notificación de prueba enviada al dispositivo.');
    } else {
      pushToast('info', 'Aviso visual de prueba dentro de la app (activa el permiso del navegador para recibirlos fuera).');
    }
  }, [pushToast]);

  const recordReferralClick = useCallback(async (channel: string, productId?: string, storeId?: string) => {
    try {
      const refCode = new URLSearchParams(window.location.search).get('ref') || 'direct-share';
      const clickId = sanitizeId(`clk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      await setDoc(doc(db, 'referralClicks', clickId), {
        productId: productId || '',
        storeId: storeId || '',
        referrerCode: refCode.slice(0, 60),
        channel: channel.slice(0, 40),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Respectful non-blocking share telemetry
    }
  }, []);

  const createStoreAd = useCallback(
    async (input: CreateStoreAdInput): Promise<boolean> => {
      let activeUser = user;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para enviar y dar seguimiento a tu pauta publicitaria.');
          return false;
        }
      }

      const plan = adSettings.plans.find((p) => p.id === input.planId) || adSettings.plans[0];
      if (!plan) {
        pushToast('error', 'Selecciona un plan de publicidad válido.');
        return false;
      }

      const modCheck = checkProhibitedContent([
        input.title,
        input.subtitle,
        input.ctaLabel,
        input.customBusinessName,
      ]);
      if (!modCheck.allowed) {
        pushToast('error', modCheck.message || 'Anuncio bloqueado por políticas de Kora Mercado.');
        return false;
      }

      const isExternalPromo = Boolean(input.isManagedByApp || !input.storeId || input.storeId === 'app-promo');
      const targetStore = !isExternalPromo ? stores.find((s) => s.id === input.storeId) : undefined;
      if (!isExternalPromo && !targetStore) {
        pushToast('error', 'Selecciona una tienda válida o elige "Publicidad administrada por la app".');
        return false;
      }

      const resolvedStoreId = isExternalPromo ? 'app-promo' : targetStore!.id;
      const resolvedStoreName = isExternalPromo
        ? (input.customBusinessName?.trim() || input.title.trim() || 'Anunciante Kora').slice(0, MAX_LENGTHS.storeName)
        : targetStore!.name.slice(0, MAX_LENGTHS.storeName);

      const adId = sanitizeId(`ad-${activeUser.uid.slice(0, 6)}-${Date.now()}`);
      const activateNow = Boolean(isAdmin && input.activateImmediately);
      const nowMs = Date.now();
      const hasProof = Boolean(input.paymentReference?.trim() || input.paymentProofUrl?.trim());

      try {
        await setDoc(doc(db, 'storeAds', adId), {
          storeId: resolvedStoreId,
          sellerId: !isExternalPromo && isAdmin ? targetStore!.ownerId || activeUser.uid : activeUser.uid,
          storeName: resolvedStoreName,
          storeLogoUrl: targetStore?.logoUrl ? targetStore.logoUrl.slice(0, 500) : '',
          productId: isExternalPromo ? '' : (input.productId || '').slice(0, MAX_LENGTHS.id),
          contactWhatsapp: (input.contactWhatsapp || targetStore?.whatsapp || '').trim().slice(0, 40),
          targetUrl: (input.targetUrl || '').trim().slice(0, 500),
          isManagedByApp: isExternalPromo,
          planId: plan.id.slice(0, 40),
          planName: plan.name.slice(0, 100),
          placement: plan.placement,
          durationDays: Math.max(1, Math.round(plan.durationDays)),
          amountCrc: Math.max(0, Number(plan.priceCrc)),
          priorityWeight: Math.max(1, Math.min(10, Math.round(plan.priorityWeight))),
          title: (input.title.trim() || resolvedStoreName).slice(0, MAX_LENGTHS.adTitle),
          subtitle: input.subtitle.trim().slice(0, MAX_LENGTHS.adSubtitle),
          ctaLabel: (input.ctaLabel.trim() || (isExternalPromo ? 'Contactar ahora' : 'Ver tienda')).slice(0, MAX_LENGTHS.adCta),
          imageUrl: (
            input.imageUrl.trim() ||
            targetStore?.bannerUrl ||
            '/src/assets/images/hero_modern_commerce_1795846201171.jpg'
          ).slice(0, 500),
          paymentMethod: input.paymentMethod,
          paymentReference: (input.paymentReference || '').trim().slice(0, 100),
          paymentProofUrl: (input.paymentProofUrl || '').trim().slice(0, 500),
          paymentStatus: activateNow ? 'confirmed' : hasProof ? 'awaiting_verification' : 'pending',
          status: activateNow ? 'active' : 'pending_approval',
          startsAtMs: activateNow ? nowMs : 0,
          endsAtMs: activateNow ? nowMs + plan.durationDays * 86400000 : 0,
          impressionsCount: 0,
          clicksCount: 0,
          adminNotes: activateNow ? 'Activado por el desarrollador' : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        pushToast(
          'success',
          activateNow
            ? 'Campaña publicitaria publicada y activa.'
            : 'Pago/solicitud enviada. Tu publicidad se activará en la app al confirmar el pago.'
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `storeAds/${adId}`);
        return false;
      }
    },
    [user, stores, adSettings.plans, isAdmin, pushToast]
  );

  const moderateStoreAd = useCallback(
    async (adId: string, decision: 'activate' | 'pause' | 'resume' | 'reject', adminNotes?: string) => {
      if (!user) return;
      const target = [...adminStoreAds, ...ownStoreAds, ...publicStoreAds].find((a) => a.id === adId);
      if (!target) return;

      const nowMs = Date.now();
      try {
        if (decision === 'activate') {
          if (!isAdmin) return;
          const startsAtMs = target.startsAtMs > 0 ? target.startsAtMs : nowMs;
          const endsAtMs =
            target.endsAtMs > nowMs ? target.endsAtMs : startsAtMs + Math.max(1, target.durationDays) * 86400000;
          await updateDoc(doc(db, 'storeAds', adId), {
            status: 'active',
            paymentStatus: 'confirmed',
            startsAtMs,
            endsAtMs,
            adminNotes: (adminNotes ?? target.adminNotes ?? 'Pago verificado y campaña activa').slice(0, 300),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'notifications', `ad-act-${adId}-${Date.now()}`), {
            userId: target.sellerId,
            audience: 'seller',
            type: 'ad_approved',
            title: `Anuncio activo: ${target.storeName}`,
            message: `Tu campaña "${target.planName}" fue aprobada y ya está apareciendo en la app.`,
            read: false,
            linkView: 'admin',
            createdAt: serverTimestamp(),
          });
          pushToast('success', 'Pago confirmado y anuncio activado en la plataforma.');
        } else if (decision === 'reject') {
          if (!isAdmin) return;
          await updateDoc(doc(db, 'storeAds', adId), {
            status: 'rejected',
            paymentStatus: 'rejected',
            adminNotes: (adminNotes || 'Pago no verificado o anuncio rechazado').slice(0, 300),
            updatedAt: serverTimestamp(),
          });
          pushToast('info', 'Campaña marcada como rechazada.');
        } else if (decision === 'pause' || decision === 'resume') {
          await updateDoc(doc(db, 'storeAds', adId), {
            status: decision === 'pause' ? 'paused' : 'active',
            updatedAt: serverTimestamp(),
          });
          pushToast('info', decision === 'pause' ? 'Anuncio pausado.' : 'Anuncio reanudado.');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `storeAds/${adId}`);
      }
    },
    [user, isAdmin, adminStoreAds, ownStoreAds, publicStoreAds, pushToast]
  );

  const updateStoreAdCreative = useCallback(
    async (
      adId: string,
      patch: Partial<Pick<StoreAdCampaign, 'title' | 'subtitle' | 'ctaLabel' | 'imageUrl' | 'productId'>>
    ) => {
      if (!user) return;
      const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.title !== undefined) sanitized.title = patch.title.trim().slice(0, MAX_LENGTHS.adTitle);
      if (patch.subtitle !== undefined) sanitized.subtitle = patch.subtitle.trim().slice(0, MAX_LENGTHS.adSubtitle);
      if (patch.ctaLabel !== undefined) sanitized.ctaLabel = patch.ctaLabel.trim().slice(0, MAX_LENGTHS.adCta);
      if (patch.imageUrl !== undefined) sanitized.imageUrl = patch.imageUrl.trim().slice(0, 500);
      if (patch.productId !== undefined) sanitized.productId = patch.productId.trim().slice(0, MAX_LENGTHS.id);
      try {
        await updateDoc(doc(db, 'storeAds', adId), sanitized);
        pushToast('success', 'Contenido del anuncio actualizado.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `storeAds/${adId}`);
      }
    },
    [user, pushToast]
  );

  const deleteStoreAd = useCallback(
    async (adId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'storeAds', adId));
        pushToast('info', 'Campaña eliminada.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `storeAds/${adId}`);
      }
    },
    [user, pushToast]
  );

  const saveAdSettings = useCallback(
    async (settings: AdSettings) => {
      if (!isAdmin) {
        pushToast('error', 'Solo el desarrollador administrador puede editar las tarifas.');
        return;
      }
      const normalized = normalizeAdSettings(settings);
      try {
        await setDoc(doc(db, 'adSettings', 'global'), {
          developerSinpePhone: normalized.developerSinpePhone.trim().slice(0, 30),
          developerSinpeName: normalized.developerSinpeName.trim().slice(0, 100),
          developerBankAccount: normalized.developerBankAccount.trim().slice(0, 120),
          plans: normalized.plans.slice(0, 8),
          updatedAt: serverTimestamp(),
        });
        pushToast('success', 'Precios de los 3 planes y cuentas de cobro actualizados.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'adSettings/global');
      }
    },
    [isAdmin, pushToast]
  );

  const trackAdMetric = useCallback(
    async (adId: string, metric: 'impressionsCount' | 'clicksCount') => {
      if (!user || !user.emailVerified || usingStarterFallback) return;
      const ad = publicStoreAds.find((a) => a.id === adId);
      if (!ad || ad.status !== 'active') return;
      try {
        await updateDoc(doc(db, 'storeAds', adId), {
          [metric]: (ad[metric] || 0) + 1,
        });
      } catch {
        // Non-blocking ad analytics
      }
    },
    [user, usingStarterFallback, publicStoreAds]
  );

  const addDeveloper = useCallback(
    async ({ email, displayName }: { email: string; displayName?: string }): Promise<boolean> => {
      if (!user || !isAdmin) {
        pushToast('error', 'Solo un desarrollador autorizado puede agregar desarrolladores.');
        return false;
      }
      const cleanEmail = email.trim().toLowerCase().slice(0, 200);
      if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        pushToast('error', 'Ingresa un correo electrónico de Google válido.');
        return false;
      }
      if (cleanEmail === ADMIN_EMAIL) {
        pushToast('info', 'Este correo ya es el desarrollador principal de la app.');
        return false;
      }
      const inviteId = emailToDocId(cleanEmail);
      const cleanName = (displayName?.trim() || cleanEmail.split('@')[0] || 'Desarrollador').slice(0, MAX_LENGTHS.displayName);
      try {
        await setDoc(doc(db, 'developerInvites', inviteId), {
          email: cleanEmail,
          displayName: cleanName,
          role: 'developer',
          invitedBy: user.uid,
          invitedByEmail: (user.email || ADMIN_EMAIL).slice(0, 200),
          createdAt: serverTimestamp(),
        });
        pushToast('success', `Desarrollador invitado (${cleanEmail}). Al iniciar sesión tendrá acceso al Panel de Desarrollador.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `developerInvites/${inviteId}`);
        return false;
      }
    },
    [user, isAdmin, pushToast]
  );

  const removeDeveloper = useCallback(
    async (target: { kind: 'admin' | 'invite'; id: string; email?: string }) => {
      if (!user || !isAdmin) return;
      if (target.email?.toLowerCase() === ADMIN_EMAIL || target.id === user.uid) {
        pushToast('error', 'No puedes revocar al desarrollador principal ni a tu propia sesión activa.');
        return;
      }
      try {
        if (target.kind === 'admin') {
          await deleteDoc(doc(db, 'admins', target.id));
          if (target.email) {
            await deleteDoc(doc(db, 'developerInvites', emailToDocId(target.email)));
          }
        } else {
          await deleteDoc(doc(db, 'developerInvites', target.id));
        }
        pushToast('info', 'Acceso de desarrollador revocado.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `admins/${target.id}`);
      }
    },
    [user, isAdmin, pushToast]
  );

  const sendDirectChatMessage = useCallback(
    async (chatId: string, text: string) => {
      const cleanText = text.trim().slice(0, 1000);
      if (!cleanText) return;

      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para enviar mensajes.');
          return;
        }
      }

      try {
        const chatRef = doc(db, 'chats', chatId);
        let chat = directChats.find((c) => c.id === chatId);
        if (!chat) {
          const snap = await getDoc(chatRef);
          if (snap.exists()) {
            chat = { id: snap.id, ...(snap.data() as Omit<DirectChat, 'id'>) };
          }
        }
        if (!chat) return;

        const msgId = sanitizeId(`msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        await setDoc(doc(db, 'chats', chatId, 'messages', msgId), {
          senderId: activeUser.uid,
          senderName: (activeUser.displayName || activeUser.email?.split('@')[0] || 'Usuario Kora').slice(0, 100),
          text: cleanText,
          createdAt: serverTimestamp(),
        });

        const isBuyer = chat.buyerId === activeUser.uid;
        const isSeller = chat.sellerId === activeUser.uid;
        const isSameUser = chat.buyerId === chat.sellerId;

        const nextBuyerUnread = isSameUser || isBuyer ? 0 : Math.min(9999, (chat.buyerUnreadCount || 0) + 1);
        const nextSellerUnread = isSameUser || isSeller ? 0 : Math.min(9999, (chat.sellerUnreadCount || 0) + 1);

        await updateDoc(chatRef, {
          lastMessageText: cleanText,
          lastSenderId: activeUser.uid,
          buyerUnreadCount: nextBuyerUnread,
          sellerUnreadCount: nextSellerUnread,
          updatedAt: serverTimestamp(),
        });

        const recipientUid = isBuyer ? chat.sellerId : chat.buyerId;
        if (recipientUid && recipientUid !== activeUser.uid) {
          try {
            const notifId = sanitizeId(`chat-${chatId}-${Date.now()}`);
            await setDoc(doc(db, 'notifications', notifId), {
              userId: recipientUid,
              audience: isBuyer ? 'seller' : 'customer',
              type: 'chat_message',
              title: `Nuevo mensaje${chat.productName ? `: ${chat.productName}` : ''}`,
              message: `${(activeUser.displayName || 'Un cliente').slice(0, 40)}: ${cleanText.slice(0, 180)}`,
              read: false,
              linkView: 'home',
              createdAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking notification
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}/messages`);
      }
    },
    [user, directChats, pushToast]
  );

  const openChatWithSeller = useCallback(
    async (product: Product, initialMessage?: string) => {
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para chatear con el vendedor.');
          return;
        }
      }

      const store = stores.find((s) => s.id === product.storeId);
      const sellerId = product.sellerId || store?.ownerId || 'kora-starter-seller';
      const storeName = (store?.name || product.brand || 'Tienda Kora').trim().slice(0, 100);
      const chatId = sanitizeId(
        `chat-${activeUser.uid.slice(0, 14)}-${sellerId.slice(0, 14)}-${product.id.slice(0, 20)}`
      );

      try {
        const chatRef = doc(db, 'chats', chatId);
        const snap = await getDoc(chatRef);
        if (!snap.exists()) {
          await setDoc(chatRef, {
            buyerId: activeUser.uid,
            buyerName: (activeUser.displayName || activeUser.email?.split('@')[0] || 'Comprador').slice(0, 100),
            sellerId,
            storeId: product.storeId,
            storeName,
            productId: product.id.slice(0, 128),
            productName: product.name.slice(0, MAX_LENGTHS.productName),
            productImage: (product.images?.[0] || '').slice(0, 500),
            lastMessageText: '',
            lastSenderId: activeUser.uid,
            buyerUnreadCount: 0,
            sellerUnreadCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        setSelectedProduct(null);
        setActiveChatId(chatId);
        setChatTab('direct');
        setAiOpen(true);

        if (initialMessage && initialMessage.trim()) {
          await sendDirectChatMessage(chatId, initialMessage.trim());
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}`);
      }
    },
    [user, stores, pushToast, sendDirectChatMessage]
  );

  const markChatRead = useCallback(
    async (chatId: string) => {
      if (!user) return;
      const chat = directChats.find((c) => c.id === chatId);
      if (!chat) return;
      const patch: Record<string, unknown> = {};
      if (chat.buyerId === user.uid && (chat.buyerUnreadCount || 0) > 0) {
        patch.buyerUnreadCount = 0;
      }
      if (chat.sellerId === user.uid && (chat.sellerUnreadCount || 0) > 0) {
        patch.sellerUnreadCount = 0;
      }
      if (Object.keys(patch).length === 0) return;
      try {
        await updateDoc(doc(db, 'chats', chatId), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking unread reset
      }
    },
    [user, directChats]
  );

  const trackProductView = useCallback(
    async (productId: string) => {
      if (!productId || !user || !user.emailVerified || usingStarterFallback) return;
      if (viewedProductIdsRef.current.has(productId)) return;
      const liveProd = publishedProducts.find((p) => p.id === productId);
      if (!liveProd) return;
      viewedProductIdsRef.current.add(productId);
      try {
        await updateDoc(doc(db, 'products', productId), {
          viewsCount: Math.max(0, Math.round(Number(liveProd.viewsCount) || 0)) + 1,
          updatedAt: serverTimestamp(),
        });
        if (liveProd.sellerId && liveProd.sellerId !== user.uid) {
          const notifId = sanitizeId(`vw-${productId.slice(0, 18)}-${user.uid.slice(0, 8)}-${Date.now()}`);
          setDoc(doc(db, 'notifications', notifId), {
            userId: liveProd.sellerId,
            audience: 'seller',
            type: 'product_view',
            title: 'Nueva vista en tu publicación',
            message: `Alguien visitó "${liveProd.name.slice(0, 90)}" en tu tienda.`,
            read: false,
            linkView: 'home',
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch {
        // Non-blocking visit analytics
      }
    },
    [user, usingStarterFallback, publishedProducts]
  );

  const saveSellerContact = useCallback(
    async (input: {
      id?: string;
      storeId: string;
      name: string;
      phone?: string;
      email?: string;
      clientType: 'real' | 'potential';
      interest?: string;
      notes?: string;
      source?: 'manual' | 'order' | 'chat';
    }): Promise<string | null> => {
      if (!user) {
        pushToast('info', 'Inicia sesión para guardar contactos de clientes.');
        return null;
      }
      const cleanName = input.name.trim().slice(0, 120);
      if (!cleanName) {
        pushToast('error', 'Ingresa el nombre del cliente.');
        return null;
      }
      const targetStore = stores.find((s) => s.id === input.storeId);
      const sellerUid = isAdmin && targetStore?.ownerId ? targetStore.ownerId : user.uid;
      const contactId = input.id
        ? sanitizeId(input.id)
        : sanitizeId(`ctc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

      try {
        if (input.id) {
          await updateDoc(doc(db, 'sellerContacts', contactId), {
            name: cleanName,
            phone: (input.phone || '').trim().slice(0, 40),
            email: (input.email || '').trim().slice(0, 200),
            clientType: input.clientType === 'real' ? 'real' : 'potential',
            interest: (input.interest || '').trim().slice(0, 200),
            notes: (input.notes || '').trim().slice(0, 1000),
            source: input.source || 'manual',
            updatedAt: serverTimestamp(),
          });
          pushToast('success', 'Contacto actualizado.');
        } else {
          await setDoc(doc(db, 'sellerContacts', contactId), {
            storeId: sanitizeId(input.storeId),
            sellerId: sanitizeId(sellerUid),
            name: cleanName,
            phone: (input.phone || '').trim().slice(0, 40),
            email: (input.email || '').trim().slice(0, 200),
            clientType: input.clientType === 'real' ? 'real' : 'potential',
            interest: (input.interest || '').trim().slice(0, 200),
            notes: (input.notes || '').trim().slice(0, 1000),
            source: input.source || 'manual',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast('success', 'Contacto guardado en tu agenda de clientes.');
        }
        return contactId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `sellerContacts/${contactId}`);
        return null;
      }
    },
    [user, stores, isAdmin, pushToast]
  );

  const deleteSellerContact = useCallback(
    async (contactId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'sellerContacts', contactId));
        pushToast('info', 'Contacto eliminado.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `sellerContacts/${contactId}`);
      }
    },
    [user, pushToast]
  );

  const saveSellerAgendaItem = useCallback(
    async (input: {
      id?: string;
      storeId: string;
      title: string;
      contactId?: string;
      contactName?: string;
      contactPhone?: string;
      dueDate: string;
      priority: 'normal' | 'alta';
      status: 'pendiente' | 'completada';
      notes?: string;
    }): Promise<string | null> => {
      if (!user) {
        pushToast('info', 'Inicia sesión para gestionar tu agenda.');
        return null;
      }
      const cleanTitle = input.title.trim().slice(0, 160);
      const cleanDate = input.dueDate.trim().slice(0, 40);
      if (!cleanTitle || !cleanDate) {
        pushToast('error', 'Completa el título y la fecha del recordatorio.');
        return null;
      }
      const targetStore = stores.find((s) => s.id === input.storeId);
      const sellerUid = isAdmin && targetStore?.ownerId ? targetStore.ownerId : user.uid;
      const itemId = input.id
        ? sanitizeId(input.id)
        : sanitizeId(`agd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

      try {
        if (input.id) {
          await updateDoc(doc(db, 'sellerAgenda', itemId), {
            title: cleanTitle,
            contactId: input.contactId ? sanitizeId(input.contactId) : '',
            contactName: (input.contactName || '').trim().slice(0, 120),
            contactPhone: (input.contactPhone || '').trim().slice(0, 40),
            dueDate: cleanDate,
            priority: input.priority === 'alta' ? 'alta' : 'normal',
            status: input.status === 'completada' ? 'completada' : 'pendiente',
            notes: (input.notes || '').trim().slice(0, 1000),
            updatedAt: serverTimestamp(),
          });
          pushToast('success', 'Recordatorio actualizado.');
        } else {
          await setDoc(doc(db, 'sellerAgenda', itemId), {
            storeId: sanitizeId(input.storeId),
            sellerId: sanitizeId(sellerUid),
            title: cleanTitle,
            contactId: input.contactId ? sanitizeId(input.contactId) : '',
            contactName: (input.contactName || '').trim().slice(0, 120),
            contactPhone: (input.contactPhone || '').trim().slice(0, 40),
            dueDate: cleanDate,
            priority: input.priority === 'alta' ? 'alta' : 'normal',
            status: input.status === 'completada' ? 'completada' : 'pendiente',
            notes: (input.notes || '').trim().slice(0, 1000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast('success', 'Actividad agregada a tu agenda.');
        }
        return itemId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `sellerAgenda/${itemId}`);
        return null;
      }
    },
    [user, stores, isAdmin, pushToast]
  );

  const markStatusViewed = useCallback((statusId: string) => {
    setViewedStatusIds((prev) => {
      if (prev.includes(statusId)) return prev;
      const next = [...prev.slice(-199), statusId];
      try {
        localStorage.setItem('kora_seen_statuses_v1', JSON.stringify(next));
      } catch {
        // Ignore storage quota error
      }
      return next;
    });
  }, []);

  const createStoreStatus = useCallback(
    async (input: {
      storeId: string;
      mediaType: 'video' | 'image' | 'text';
      mediaUrl?: string;
      posterUrl?: string;
      bgColor?: string;
      caption: string;
      productId?: string;
      audioUrl?: string;
      audioTitle?: string;
      audioVolume?: number;
      videoVolume?: number;
      audioStartSec?: number;
      trimStartSec?: number;
      trimEndSec?: number;
    }): Promise<boolean> => {
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para publicar un estado.');
          return false;
        }
      }
      const targetStore = stores.find((s) => s.id === input.storeId) || myStore;
      if (!targetStore) {
        pushToast('error', 'Selecciona una tienda válida para publicar tu estado.');
        return false;
      }
      const cleanCaption = input.caption.trim().slice(0, 280);
      if (input.mediaType === 'text' && !cleanCaption) {
        pushToast('error', 'Escribe un texto para publicar tu estado.');
        return false;
      }
      const modCheck = checkProhibitedContent([cleanCaption]);
      if (!modCheck.allowed) {
        pushToast('error', modCheck.message || 'Estado bloqueado por políticas de Kora Mercado.');
        return false;
      }
      if (input.mediaType === 'video' && !input.mediaUrl?.trim()) {
        pushToast('error', 'Sube un video corto para publicar tu estado.');
        return false;
      }
      if (input.mediaType === 'image' && !input.mediaUrl?.trim()) {
        pushToast('error', 'Sube o selecciona una imagen para tu estado.');
        return false;
      }

      const statusId = sanitizeId(`st-${activeUser.uid.slice(0, 6)}-${Date.now()}`);
      try {
        const statusPayload: Record<string, unknown> = {
          storeId: sanitizeId(targetStore.id),
          sellerId: activeUser.uid,
          storeName: targetStore.name.slice(0, 100),
          storeLogoUrl: (targetStore.logoUrl || '').slice(0, 500),
          mediaType: input.mediaType,
          mediaUrl: (input.mediaUrl || '').trim().slice(0, 500),
          bgColor: (input.bgColor || '#0F766E').slice(0, 30),
          caption: cleanCaption,
          productId: input.productId ? sanitizeId(input.productId) : '',
          viewsCount: 0,
          active: true,
          expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
          createdAt: serverTimestamp(),
        };
        if (input.posterUrl?.trim()) statusPayload.posterUrl = input.posterUrl.trim().slice(0, 500);
        if (input.audioUrl?.trim()) statusPayload.audioUrl = input.audioUrl.trim().slice(0, 500);
        if (input.audioTitle?.trim()) statusPayload.audioTitle = input.audioTitle.trim().slice(0, 120);
        if (typeof input.audioVolume === 'number' && Number.isFinite(input.audioVolume)) {
          statusPayload.audioVolume = Math.max(0, Math.min(1, input.audioVolume));
        }
        if (typeof input.videoVolume === 'number' && Number.isFinite(input.videoVolume)) {
          statusPayload.videoVolume = Math.max(0, Math.min(1, input.videoVolume));
        }
        if (typeof input.audioStartSec === 'number' && Number.isFinite(input.audioStartSec)) {
          statusPayload.audioStartSec = Math.max(0, Math.min(600, input.audioStartSec));
        }
        if (typeof input.trimStartSec === 'number' && Number.isFinite(input.trimStartSec)) {
          statusPayload.trimStartSec = Math.max(0, Math.min(600, input.trimStartSec));
        }
        if (typeof input.trimEndSec === 'number' && Number.isFinite(input.trimEndSec)) {
          statusPayload.trimEndSec = Math.max(0, Math.min(600, input.trimEndSec));
        }

        await setDoc(doc(db, 'storeStatuses', statusId), statusPayload);
        pushToast('success', 'Estado publicado por 24 horas.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `storeStatuses/${statusId}`);
        return false;
      }
    },
    [user, stores, myStore, pushToast]
  );

  const deleteStoreStatus = useCallback(
    async (statusId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'storeStatuses', statusId));
        pushToast('info', 'Estado eliminado.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `storeStatuses/${statusId}`);
      }
    },
    [user, pushToast]
  );

  const toggleProductLike = useCallback(
    async (productId: string) => {
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para dar Me gusta.');
          return;
        }
      }

      const isCurrentlyLiked = likedProductIds.includes(productId);
      const isLiveInFirestore = publishedProducts.some((p) => p.id === productId);

      if (!isLiveInFirestore) {
        setLikedProductIds((prev) =>
          isCurrentlyLiked ? prev.filter((id) => id !== productId) : [...prev, productId]
        );
        setFallbackLikesDelta((prev) => ({
          ...prev,
          [productId]: (prev[productId] || 0) + (isCurrentlyLiked ? -1 : 1),
        }));
        return;
      }

      const liveProd = publishedProducts.find((p) => p.id === productId);
      const currentCount = Math.max(0, Math.round(Number(liveProd?.likesCount || 0)));
      const nextCount = isCurrentlyLiked ? Math.max(0, currentCount - 1) : currentCount + 1;

      try {
        const likeRef = doc(db, 'users', activeUser.uid, 'likedProducts', productId);
        if (isCurrentlyLiked) {
          await deleteDoc(likeRef);
        } else {
          await setDoc(likeRef, {
            userId: activeUser.uid,
            targetId: productId,
            createdAt: serverTimestamp(),
          });
        }
        await updateDoc(doc(db, 'products', productId), {
          likesCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        if (!isCurrentlyLiked && liveProd?.sellerId && liveProd.sellerId !== activeUser.uid) {
          const likerName = (activeUser.displayName || 'Un cliente').slice(0, 40);
          const notifId = sanitizeId(`lk-${productId.slice(0, 16)}-${activeUser.uid.slice(0, 8)}-${Date.now()}`);
          setDoc(doc(db, 'notifications', notifId), {
            userId: liveProd.sellerId,
            audience: 'seller',
            type: 'product_like',
            title: 'Nuevo Me gusta en tu artículo',
            message: `${likerName} le dio Me gusta a "${liveProd.name.slice(0, 80)}".`,
            read: false,
            linkView: 'home',
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}/likes`);
      }
    },
    [user, likedProductIds, publishedProducts, pushToast]
  );

  const toggleVideoLike = useCallback(
    async (videoId: string) => {
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para dar Me gusta al reel.');
          return;
        }
      }

      const isCurrentlyLiked = likedVideoIds.includes(videoId);
      const liveVideo = activeVideos.find((v) => v.id === videoId);
      if (!liveVideo) {
        setLikedVideoIds((prev) =>
          isCurrentlyLiked ? prev.filter((id) => id !== videoId) : [...prev, videoId]
        );
        setFallbackLikesDelta((prev) => ({
          ...prev,
          [videoId]: (prev[videoId] || 0) + (isCurrentlyLiked ? -1 : 1),
        }));
        return;
      }

      const currentCount = Math.max(0, Math.round(Number(liveVideo.likesCount || 0)));
      const nextCount = isCurrentlyLiked ? Math.max(0, currentCount - 1) : currentCount + 1;
      try {
        const likeRef = doc(db, 'users', activeUser.uid, 'likedVideos', videoId);
        if (isCurrentlyLiked) {
          await deleteDoc(likeRef);
        } else {
          await setDoc(likeRef, {
            userId: activeUser.uid,
            targetId: videoId,
            createdAt: serverTimestamp(),
          });
        }
        await updateDoc(doc(db, 'videos', videoId), {
          likesCount: nextCount,
        });
        if (!isCurrentlyLiked && liveVideo.sellerId && liveVideo.sellerId !== activeUser.uid) {
          const likerName = (activeUser.displayName || 'Un cliente').slice(0, 40);
          const notifId = sanitizeId(`vlk-${videoId.slice(0, 16)}-${activeUser.uid.slice(0, 8)}-${Date.now()}`);
          setDoc(doc(db, 'notifications', notifId), {
            userId: liveVideo.sellerId,
            audience: 'seller',
            type: 'video_like',
            title: 'Nuevo Me gusta en tu reel',
            message: `${likerName} le dio Me gusta a tu reel "${liveVideo.title.slice(0, 80)}".`,
            read: false,
            linkView: 'videos',
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `videos/${videoId}/likes`);
      }
    },
    [user, likedVideoIds, activeVideos, pushToast]
  );

  const addProductComment = useCallback(
    async (productId: string, text: string): Promise<boolean> => {
      const cleanText = text.trim().slice(0, 600);
      if (!cleanText) return false;
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para comentar en la publicación.');
          return false;
        }
      }

      const isLiveInFirestore = publishedProducts.some((p) => p.id === productId);
      const commentId = sanitizeId(`cmt-${activeUser.uid.slice(0, 6)}-${Date.now()}`);
      const authorName = (activeUser.displayName || activeUser.email?.split('@')[0] || 'Cliente Kora').slice(0, 100);
      const authorPhoto = (activeUser.photoURL || '').slice(0, 500);

      if (!isLiveInFirestore) {
        const key = `product:${productId}`;
        setFallbackCommentsByTarget((prev) => ({
          ...prev,
          [key]: [
            ...(prev[key] || []),
            {
              id: commentId,
              userId: activeUser!.uid,
              authorName,
              authorPhoto,
              text: cleanText,
              createdAt: new Date(),
            },
          ],
        }));
        pushToast('success', 'Comentario publicado.');
        return true;
      }

      try {
        await setDoc(doc(db, 'products', productId, 'comments', commentId), {
          userId: activeUser.uid,
          authorName,
          authorPhoto,
          text: cleanText,
          createdAt: serverTimestamp(),
        });
        const liveProd = publishedProducts.find((p) => p.id === productId);
        if (liveProd?.sellerId && liveProd.sellerId !== activeUser.uid) {
          const notifId = sanitizeId(`cmt-${productId.slice(0, 16)}-${activeUser.uid.slice(0, 8)}-${Date.now()}`);
          setDoc(doc(db, 'notifications', notifId), {
            userId: liveProd.sellerId,
            audience: 'seller',
            type: 'product_comment',
            title: `Nuevo comentario en ${liveProd.name.slice(0, 60)}`,
            message: `${authorName.slice(0, 40)}: ${cleanText.slice(0, 160)}`,
            read: false,
            linkView: 'home',
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
        pushToast('success', 'Comentario publicado.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}/comments/${commentId}`);
        return false;
      }
    },
    [user, publishedProducts, pushToast]
  );

  const addVideoComment = useCallback(
    async (videoId: string, text: string): Promise<boolean> => {
      const cleanText = text.trim().slice(0, 600);
      if (!cleanText) return false;
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para comentar en este reel.');
          return false;
        }
      }

      const isLiveInFirestore = activeVideos.some((v) => v.id === videoId);
      const commentId = sanitizeId(`vcmt-${activeUser.uid.slice(0, 6)}-${Date.now()}`);
      const authorName = (activeUser.displayName || activeUser.email?.split('@')[0] || 'Cliente Kora').slice(0, 100);
      const authorPhoto = (activeUser.photoURL || '').slice(0, 500);

      if (!isLiveInFirestore) {
        const key = `video:${videoId}`;
        setFallbackCommentsByTarget((prev) => ({
          ...prev,
          [key]: [
            ...(prev[key] || []),
            {
              id: commentId,
              userId: activeUser!.uid,
              authorName,
              authorPhoto,
              text: cleanText,
              createdAt: new Date(),
            },
          ],
        }));
        pushToast('success', 'Comentario publicado en el reel.');
        return true;
      }

      try {
        await setDoc(doc(db, 'videos', videoId, 'comments', commentId), {
          userId: activeUser.uid,
          authorName,
          authorPhoto,
          text: cleanText,
          createdAt: serverTimestamp(),
        });
        const liveVideo = activeVideos.find((v) => v.id === videoId);
        if (liveVideo?.sellerId && liveVideo.sellerId !== activeUser.uid) {
          const notifId = sanitizeId(`vcmt-${videoId.slice(0, 16)}-${activeUser.uid.slice(0, 8)}-${Date.now()}`);
          setDoc(doc(db, 'notifications', notifId), {
            userId: liveVideo.sellerId,
            audience: 'seller',
            type: 'video_comment',
            title: `Nuevo comentario en tu reel`,
            message: `${authorName.slice(0, 40)}: ${cleanText.slice(0, 160)}`,
            read: false,
            linkView: 'videos',
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
        pushToast('success', 'Comentario publicado en el reel.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `videos/${videoId}/comments/${commentId}`);
        return false;
      }
    },
    [user, activeVideos, pushToast]
  );

  const openChatWithStore = useCallback(
    async (store: Store, initialMessage?: string, product?: Product) => {
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        try {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        } catch {
          pushToast('info', 'Inicia sesión con Google para enviar un mensaje al vendedor.');
          return;
        }
      }

      const sellerId = store.ownerId || product?.sellerId || 'kora-starter-seller';
      const storeName = store.name.trim().slice(0, 100);
      const prodPart = product ? product.id.slice(0, 20) : store.id.slice(0, 20);
      const chatId = sanitizeId(
        `chat-${activeUser.uid.slice(0, 14)}-${sellerId.slice(0, 14)}-${prodPart}`
      );

      try {
        const chatRef = doc(db, 'chats', chatId);
        const snap = await getDoc(chatRef);
        if (!snap.exists()) {
          await setDoc(chatRef, {
            buyerId: activeUser.uid,
            buyerName: (activeUser.displayName || activeUser.email?.split('@')[0] || 'Comprador').slice(0, 100),
            sellerId,
            storeId: store.id,
            storeName,
            productId: product ? product.id.slice(0, 128) : '',
            productName: product ? product.name.slice(0, MAX_LENGTHS.productName) : '',
            productImage: (product?.images?.[0] || store.logoUrl || '').slice(0, 500),
            lastMessageText: '',
            lastSenderId: activeUser.uid,
            buyerUnreadCount: 0,
            sellerUnreadCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        setSelectedProduct(null);
        setActiveChatId(chatId);
        setChatTab('direct');
        setAiOpen(true);

        if (initialMessage && initialMessage.trim()) {
          await sendDirectChatMessage(chatId, initialMessage.trim());
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}`);
      }
    },
    [user, pushToast, sendDirectChatMessage]
  );

  const deleteSellerAgendaItem = useCallback(
    async (itemId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'sellerAgenda', itemId));
        pushToast('info', 'Actividad eliminada de la agenda.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `sellerAgenda/${itemId}`);
      }
    },
    [user, pushToast]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      authReady,
      isAdmin,
      isPrimaryDeveloper,
      userProfile,
      privateInfo,
      theme,
      toggleTheme,
      currency,
      setCurrency,
      activeView,
      setActiveView,
      selectedStoreId,
      setSelectedStoreId,
      selectedCategory,
      setSelectedCategory,
      searchQuery,
      setSearchQuery,
      selectedProduct,
      setSelectedProduct,
      cartOpen,
      setCartOpen,
      aiOpen,
      setAiOpen,
      adModalOpen,
      setAdModalOpen,
      shareTarget,
      setShareTarget,
      filterPanelOpen,
      setFilterPanelOpen,
      wallLayout,
      setWallLayout,
      tutorialRole,
      setTutorialRole,
      toasts,
      pushToast,
      config,
      products,
      allSellerProducts,
      stores,
      sellers,
      myStore,
      myStores,
      mySellerProfile,
      videos,
      cart,
      wishlistIds,
      stockAlertProductIds,
      orders,
      sellerOrders,
      allOrders,
      rewardsLedger,
      inventoryMovements,
      coupons,
      notifications,
      allUsers,
      deletedProducts,
      sellerContacts,
      sellerAgenda,
      usingStarterFallback,
      signInWithGoogle,
      logout,
      updateProfilePii,
      createSellerStore,
      saveStoreSettings,
      deleteStore,
      seedStarterCatalog,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      toggleStockAlert,
      placeOrder,
      attachPaymentProof,
      updateOrderStatus,
      settlePendingRewards,
      saveProduct,
      duplicateProduct,
      deleteProduct,
      adjustInventory,
      importProductsFromCsv,
      saveVideo,
      interactVideo,
      submitReview,
      saveCoupon,
      toggleCouponActive,
      savePlatformConfig,
      markNotificationRead,
      markAllNotificationsRead,
      notificationPrefs,
      updateNotificationPrefs,
      notificationModalOpen,
      setNotificationModalOpen,
      requestBrowserNotificationPermission,
      sendTestNotification,
      recordReferralClick,
      adSettings,
      activeStoreAds,
      myStoreAds: ownStoreAds,
      allStoreAds,
      boostedStorePriority,
      createStoreAd,
      moderateStoreAd,
      updateStoreAdCreative,
      deleteStoreAd,
      saveAdSettings,
      trackAdMetric,
      trackProductView,
      saveSellerContact,
      deleteSellerContact,
      saveSellerAgendaItem,
      deleteSellerAgendaItem,
      developersList,
      developerInvites,
      addDeveloper,
      removeDeveloper,
      directChats,
      activeChatId,
      setActiveChatId,
      chatTab,
      setChatTab,
      unreadChatCount,
      openChatWithSeller,
      sendDirectChatMessage,
      markChatRead,
      storeStatuses,
      viewedStatusIds,
      likedProductIds,
      likedVideoIds,
      fallbackCommentsByTarget,
      markStatusViewed,
      createStoreStatus,
      deleteStoreStatus,
      toggleProductLike,
      toggleVideoLike,
      addProductComment,
      addVideoComment,
      openChatWithStore,
      registerBackHandler,
      unregisterBackHandler,
    }),
    [
      user,
      authReady,
      isAdmin,
      isPrimaryDeveloper,
      userProfile,
      privateInfo,
      theme,
      toggleTheme,
      currency,
      setCurrency,
      activeView,
      selectedStoreId,
      selectedCategory,
      searchQuery,
      selectedProduct,
      cartOpen,
      aiOpen,
      adModalOpen,
      shareTarget,
      filterPanelOpen,
      wallLayout,
      tutorialRole,
      toasts,
      pushToast,
      config,
      products,
      allSellerProducts,
      stores,
      sellers,
      myStore,
      myStores,
      mySellerProfile,
      videos,
      cart,
      wishlistIds,
      stockAlertProductIds,
      orders,
      sellerOrders,
      allOrders,
      rewardsLedger,
      inventoryMovements,
      coupons,
      notifications,
      allUsers,
      deletedProducts,
      sellerContacts,
      sellerAgenda,
      usingStarterFallback,
      signInWithGoogle,
      logout,
      updateProfilePii,
      createSellerStore,
      saveStoreSettings,
      deleteStore,
      seedStarterCatalog,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      toggleStockAlert,
      placeOrder,
      attachPaymentProof,
      updateOrderStatus,
      settlePendingRewards,
      saveProduct,
      duplicateProduct,
      deleteProduct,
      adjustInventory,
      importProductsFromCsv,
      saveVideo,
      interactVideo,
      submitReview,
      saveCoupon,
      toggleCouponActive,
      savePlatformConfig,
      markNotificationRead,
      markAllNotificationsRead,
      notificationPrefs,
      updateNotificationPrefs,
      notificationModalOpen,
      setNotificationModalOpen,
      requestBrowserNotificationPermission,
      sendTestNotification,
      recordReferralClick,
      adSettings,
      activeStoreAds,
      ownStoreAds,
      allStoreAds,
      boostedStorePriority,
      createStoreAd,
      moderateStoreAd,
      updateStoreAdCreative,
      deleteStoreAd,
      saveAdSettings,
      trackAdMetric,
      trackProductView,
      saveSellerContact,
      deleteSellerContact,
      saveSellerAgendaItem,
      deleteSellerAgendaItem,
      developersList,
      developerInvites,
      addDeveloper,
      removeDeveloper,
      directChats,
      activeChatId,
      setActiveChatId,
      chatTab,
      setChatTab,
      unreadChatCount,
      openChatWithSeller,
      sendDirectChatMessage,
      markChatRead,
      storeStatuses,
      viewedStatusIds,
      likedProductIds,
      likedVideoIds,
      fallbackCommentsByTarget,
      markStatusViewed,
      createStoreStatus,
      deleteStoreStatus,
      toggleProductLike,
      toggleVideoLike,
      addProductComment,
      addVideoComment,
      openChatWithStore,
      registerBackHandler,
      unregisterBackHandler,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de StoreProvider.');
  return ctx;
}

export function useRegisterBackHandler(
  active: boolean,
  onBack: () => void,
  priority: 'modal' | 'subview' = 'modal'
): void {
  const { registerBackHandler, unregisterBackHandler } = useStore();
  const id = useId();
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    registerBackHandler(id, priority, () => onBackRef.current());
    return () => unregisterBackHandler(id);
  }, [active, id, priority, registerBackHandler, unregisterBackHandler]);
}

export type { ProductReview };
