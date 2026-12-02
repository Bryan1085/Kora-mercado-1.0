export type AppView =
  | 'home'
  | 'catalog'
  | 'videos'
  | 'rewards'
  | 'admin'
  | 'developer'
  | 'store';

export type CurrencyCode = 'CRC' | 'USD';

export type PaymentMethod = 'sinpe' | 'transfer' | 'card' | 'cod';

export type PaymentStatus =
  | 'pending'
  | 'awaiting_verification'
  | 'confirmed'
  | 'refunded';

export type OrderStatus =
  | 'pendiente'
  | 'pago_pendiente'
  | 'pago_confirmado'
  | 'en_preparacion'
  | 'listo_para_enviar'
  | 'enviado'
  | 'entregado'
  | 'cancelado'
  | 'devuelto';

export type LoyaltyTier = 'nuevo' | 'frecuente' | 'premium' | 'vip';

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  accountType: 'customer' | 'seller';
  loyaltyTier: LoyaltyTier;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  defaultAddress?: string;
  province?: string;
  creditsBalance: number;
  pointsBalance: number;
  referralCode: string;
  referredBy?: string;
  notificationsEnabled: boolean;
  updatedAt?: unknown;
}

export interface CartItem {
  id: string;
  userId: string;
  productId: string;
  storeId: string;
  sellerId: string;
  name: string;
  variantLabel?: string;
  image?: string;
  unitPrice: number;
  quantity: number;
  addedAt?: unknown;
}

export interface Store {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  accentColor: string;
  logoUrl?: string;
  bannerUrl?: string;
  nicheCategory?: string;
  businessType?: 'fisica' | 'online' | 'hibrida';
  country?: string;
  currency?: CurrencyCode;
  hasPhysicalStore?: boolean;
  physicalAddress?: string;
  mapLocation?: string;
  schedule?: string;
  whatsapp?: string;
  contactEmail?: string;
  storePhotos?: string[];
  allowPickup?: boolean;
  sinpePhone?: string;
  sinpeName?: string;
  bankAccount?: string;
  codEnabled: boolean;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  taxId?: string;
  status: 'active' | 'paused';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SellerProfile {
  id: string;
  userId: string;
  storeId: string;
  storeName: string;
  xp: number;
  level: number;
  levelName: string;
  productsCount: number;
  salesCount: number;
  completedOrdersCount: number;
  badges: string[];
  completedMissions: string[];
  unlockedBenefits: string[];
  updatedAt?: unknown;
}

export interface ProductVariant {
  label: string;
  sku?: string;
  priceDelta?: number;
  stock: number;
}

export type ProductCondition = 'nuevo' | 'usado' | 'servicio';

export interface Product {
  id: string;
  storeId: string;
  sellerId: string;
  name: string;
  shortDescription: string;
  description: string;
  sku: string;
  category: string;
  condition?: ProductCondition;
  brand?: string;
  tags?: string[];
  images: string[];
  videoUrl?: string;
  price: number;
  salePrice?: number;
  cost?: number;
  stock: number;
  minStockAlert: number;
  reservedStock: number;
  variants?: ProductVariant[];
  colors?: string[];
  sizes?: string[];
  dimensions?: string;
  weightKg?: number;
  shippingInfo?: string;
  status: 'published' | 'draft' | 'archived';
  featured: boolean;
  isDailyDeal: boolean;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
  viewsCount: number;
  likesCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreStatus {
  id: string;
  storeId: string;
  sellerId: string;
  storeName: string;
  storeLogoUrl?: string;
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
  viewsCount: number;
  active: boolean;
  expiresAtMs: number;
  createdAt?: unknown;
}

export interface SocialComment {
  id: string;
  userId: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  createdAt?: unknown;
}

export interface ProductReview {
  id: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt?: unknown;
}

export interface CommercialVideo {
  id: string;
  storeId: string;
  sellerId: string;
  productId: string;
  relatedProductIds?: string[];
  title: string;
  caption?: string;
  videoUrl: string;
  posterUrl: string;
  audioUrl?: string;
  audioTitle?: string;
  audioVolume?: number;
  videoVolume?: number;
  audioStartSec?: number;
  trimStartSec?: number;
  trimEndSec?: number;
  likesCount: number;
  sharesCount: number;
  viewsCount: number;
  active: boolean;
  createdAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  variantLabel?: string;
  image?: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  storeId: string;
  sellerId: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  creditsUsed: number;
  shippingCost: number;
  commissionAmount: number;
  rewardsGenerated: number;
  total: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentProofUrl?: string;
  orderStatus: OrderStatus;
  shippingMethod: string;
  shippingZone: string;
  shippingAddress: string;
  referralSource?: string;
  notes?: string;
  rewardsSettled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  sellerId: string;
  type: 'entrada' | 'salida' | 'reserva' | 'ajuste' | 'devolucion';
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  orderId?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface RewardsLedgerEntry {
  id: string;
  userId: string;
  orderId?: string;
  type: 'earned' | 'redeemed' | 'reversed' | 'bonus' | 'review' | 'referral';
  creditsDelta: number;
  pointsDelta: number;
  description: string;
  createdAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  storeId: string;
  sellerId: string;
  discountType: 'percent' | 'fixed' | 'giftcard';
  value: number;
  minOrderAmount: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt?: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  audience: 'customer' | 'seller';
  type: string;
  title: string;
  message: string;
  read: boolean;
  linkView?: string;
  createdAt?: unknown;
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetCategory?: string;
  productId?: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
}

export interface HomeSectionConfig {
  id: string;
  title: string;
  enabled: boolean;
}

export interface ShippingZoneConfig {
  id: string;
  name: string;
  costCrc: number;
  eta: string;
}

export interface GamificationLevel {
  level: number;
  name: string;
  xpRequired: number;
  description: string;
  benefits: string[];
}

export interface GamificationMission {
  id: string;
  title: string;
  description: string;
  metric: 'products' | 'videos' | 'sales' | 'completedOrders' | 'reviews';
  target: number;
  xpReward: number;
  badge: string;
}

export interface PlatformConfig {
  slides: HeroSlide[];
  slideIntervalMs: number;
  sectionsConfig: HomeSectionConfig[];
  platformCommissionPct: number;
  rewardsFundPct: number;
  maxCreditsPerOrder: number;
  minOrderForCredits: number;
  creditExpiryDays: number;
  welcomeDiscountPct: number;
  xpRules: {
    xpPerProduct: number;
    xpPerVideo: number;
    xpPerSale: number;
    xpPerCompletedOrder: number;
    xpPerReview: number;
  };
  levelsConfig: GamificationLevel[];
  missionsConfig: GamificationMission[];
  shippingZones: ShippingZoneConfig[];
  usdExchangeRate: number;
  updatedAt?: unknown;
}

export type AdPlacement = 'banner' | 'wall' | 'hero' | 'both';

export interface AdPlan {
  id: string;
  name: string;
  description: string;
  durationDays: number;
  priceCrc: number;
  placement: AdPlacement;
  priorityWeight: number;
}

export interface AdSettings {
  developerSinpePhone: string;
  developerSinpeName: string;
  developerBankAccount: string;
  plans: AdPlan[];
  updatedAt?: unknown;
}

export interface StoreAdCampaign {
  id: string;
  storeId: string;
  sellerId: string;
  storeName: string;
  storeLogoUrl?: string;
  productId?: string;
  contactWhatsapp?: string;
  targetUrl?: string;
  isManagedByApp?: boolean;
  planId: string;
  planName: string;
  placement: AdPlacement;
  durationDays: number;
  amountCrc: number;
  priorityWeight: number;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  paymentMethod: 'sinpe' | 'transfer' | 'card';
  paymentReference?: string;
  paymentProofUrl?: string;
  paymentStatus: 'pending' | 'awaiting_verification' | 'confirmed' | 'rejected';
  status: 'pending_approval' | 'active' | 'paused' | 'completed' | 'rejected';
  startsAtMs: number;
  endsAtMs: number;
  impressionsCount: number;
  clicksCount: number;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeveloperAdminRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'primary' | 'developer';
  addedBy: string;
  addedByEmail?: string;
  createdAt?: unknown;
}

export interface DeveloperInvite {
  id: string;
  email: string;
  displayName: string;
  role: 'developer';
  invitedBy: string;
  invitedByEmail: string;
  createdAt?: unknown;
}

export interface DirectChat {
  id: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  storeId: string;
  storeName: string;
  productId?: string;
  productName?: string;
  productImage?: string;
  lastMessageText: string;
  lastSenderId: string;
  buyerUnreadCount: number;
  sellerUnreadCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt?: unknown;
}

export interface DeletedProductRecord {
  id: string;
  productId: string;
  storeId: string;
  sellerId: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  salesCount: number;
  viewsCount: number;
  image?: string;
  deletedAt?: unknown;
}

export interface SellerContact {
  id: string;
  storeId: string;
  sellerId: string;
  name: string;
  phone?: string;
  email?: string;
  clientType: 'real' | 'potential';
  interest?: string;
  notes?: string;
  source: 'manual' | 'order' | 'chat';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SellerAgendaItem {
  id: string;
  storeId: string;
  sellerId: string;
  title: string;
  contactId?: string;
  contactName?: string;
  contactPhone?: string;
  dueDate: string;
  priority: 'normal' | 'alta';
  status: 'pendiente' | 'completada';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const MAX_LENGTHS = {
  id: 128,
  displayName: 100,
  productName: 160,
  shortDescription: 280,
  description: 3000,
  sku: 60,
  category: 80,
  brand: 80,
  storeName: 100,
  storeDescription: 600,
  address: 400,
  notes: 500,
  reviewComment: 1000,
  couponCode: 40,
  adTitle: 140,
  adSubtitle: 280,
  adCta: 50,
} as const;
