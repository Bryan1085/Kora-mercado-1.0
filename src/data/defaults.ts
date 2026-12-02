import type { AdSettings, CommercialVideo, PlatformConfig, Product, Store, StoreAdCampaign, StoreStatus } from '../types';

export const SELLER_PRODUCT_TYPES = [
  'Artículos en general',
  'Servicios',
  'Herramientas',
  'Artículos de belleza',
  'Artículos de mascotas',
  'Perfumes y Fragancias',
  'Moda y Accesorios',
  'Tecnología',
  'Hogar y Café',
  'Alimentos y Bebidas (sin alcohol)',
] as const;

export const LEGACY_TEST_SEED_IDS = {
  stores: ['store-kora-atelier', 'store-cristian-perfumes'],
  products: [
    'prod-cafetera-tarrazu',
    'prod-audifonos-studio',
    'prod-serum-botanico',
    'prod-bolso-cuero-cognac',
    'prod-reloj-titanio',
    'prod-cristian-1',
    'prod-cristian-2',
    'prod-cristian-3',
    'prod-cristian-4',
    'prod-cristian-5',
    'prod-cristian-6',
    'prod-cristian-7',
    'prod-cristian-8',
    'prod-cristian-9',
    'prod-cristian-10',
  ],
  videos: ['vid-tarrazu-showcase', 'vid-audio-unboxing', 'vid-cuero-atelier'],
  storeStatuses: ['status-kora-tarrazu', 'status-kora-audio', 'status-cristian-gold', 'status-cristian-promo'],
  storeAds: ['ad-cristian-perfumes-spotlight'],
  coupons: ['BIENVENIDO10', 'CRISTIAN20'],
  sellers: ['cristian-owner-id'],
} as const;

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  slides: [],
  slideIntervalMs: 5500,
  sectionsConfig: [
    { id: 'featured', title: 'Productos destacados', enabled: true },
    { id: 'daily_deals', title: 'Ofertas del día', enabled: true },
    { id: 'videos', title: 'Videos comerciales', enabled: true },
    { id: 'new_arrivals', title: 'Nuevos lanzamientos', enabled: true },
    { id: 'best_sellers', title: 'Más vendidos', enabled: true },
    { id: 'stores', title: 'Tiendas destacadas', enabled: true },
    { id: 'categories', title: 'Categorías populares', enabled: true },
  ],
  platformCommissionPct: 2,
  rewardsFundPct: 50,
  maxCreditsPerOrder: 15000,
  minOrderForCredits: 5000,
  creditExpiryDays: 180,
  welcomeDiscountPct: 10,
  xpRules: {
    xpPerProduct: 25,
    xpPerVideo: 40,
    xpPerSale: 60,
    xpPerCompletedOrder: 50,
    xpPerReview: 30,
  },
  levelsConfig: [
    {
      level: 1,
      name: 'Emprendedor',
      xpRequired: 0,
      description: 'Inicio oficial de tu tienda en línea automatizada.',
      benefits: ['Catálogo ilimitado', 'Checkout SINPE Móvil y Transferencia'],
    },
    {
      level: 2,
      name: 'Comerciante',
      xpRequired: 150,
      description: 'Tienda activa con inventario y primeras ventas verificadas.',
      benefits: ['Insignia de Comerciante', 'Cupones promocionales personalizados'],
    },
    {
      level: 3,
      name: 'Profesional',
      xpRequired: 400,
      description: 'Dominio de contenido comercial y atención constante.',
      benefits: ['Espacio en sección Tiendas Destacadas', 'Asistente IA avanzado'],
    },
    {
      level: 4,
      name: 'Experto',
      xpRequired: 850,
      description: 'Operación sólida con reseñas verificadas y entregas puntuales.',
      benefits: ['Estadísticas de margen y rotación', 'Colores de marca personalizados'],
    },
    {
      level: 5,
      name: 'Élite',
      xpRequired: 1500,
      description: 'Referente comercial de alto rendimiento en la plataforma.',
      benefits: ['Prioridad en carrusel principal', 'Bonificación temporal en comisión (-0.5%)'],
    },
    {
      level: 6,
      name: 'Maestro Comercial',
      xpRequired: 2500,
      description: 'Máxima distinción de excelencia operativa y fidelización.',
      benefits: ['Insignia Maestro Comercial', 'Campañas destacadas sin costo adicional'],
    },
  ],
  missionsConfig: [
    {
      id: 'mission-5-products',
      title: 'Publicar primeros 5 productos',
      description: 'Completa tu escaparate inicial con 5 artículos reales publicados.',
      metric: 'products',
      target: 5,
      xpReward: 100,
      badge: 'Catálogo Inicial',
    },
    {
      id: 'mission-2-videos',
      title: 'Subir 2 videos comerciales',
      description: 'Conecta videos cortos verticales a tus productos.',
      metric: 'videos',
      target: 2,
      xpReward: 120,
      badge: 'Creador Visual',
    },
    {
      id: 'mission-1-sale',
      title: 'Completar la primera venta',
      description: 'Recibe y confirma tu primer pedido real de un cliente.',
      metric: 'sales',
      target: 1,
      xpReward: 150,
      badge: 'Primera Venta',
    },
    {
      id: 'mission-10-orders',
      title: 'Completar 10 pedidos entregados',
      description: 'Lleva 10 órdenes hasta estado Entregado.',
      metric: 'completedOrders',
      target: 10,
      xpReward: 300,
      badge: 'Logística Impecable',
    },
  ],
  shippingZones: [
    { id: 'gam', name: 'Gran Área Metropolitana (GAM)', costCrc: 2500, eta: '24 horas hábiles' },
    { id: 'guanacaste', name: 'Guanacaste y Pacífico Norte', costCrc: 4200, eta: '2 a 3 días hábiles' },
    { id: 'puntarenas', name: 'Puntarenas y Pacífico Central', costCrc: 3800, eta: '2 días hábiles' },
    { id: 'limon', name: 'Limón y Caribe', costCrc: 4000, eta: '2 a 3 días hábiles' },
    { id: 'zona-norte', name: 'Zona Norte (San Carlos / Upala)', costCrc: 3900, eta: '2 días hábiles' },
    { id: 'zona-sur', name: 'Zona Sur (Pérez Zeledón / Osa)', costCrc: 4500, eta: '2 a 4 días hábiles' },
    { id: 'retiro-tienda', name: 'Retiro en tienda (Escazú / San José)', costCrc: 0, eta: 'Listo en 2 horas' },
    { id: 'entrega-personal', name: 'Entrega personal coordinada', costCrc: 1500, eta: 'Mismo día' },
  ],
  usdExchangeRate: 515,
};

export const DEFAULT_AD_SETTINGS: Omit<AdSettings, 'updatedAt'> = {
  developerSinpePhone: '8888-2026',
  developerSinpeName: 'Administración Kora Mercado CR',
  developerBankAccount: 'CR45015202001234567890 (Banco de Costa Rica)',
  plans: [
    {
      id: 'boost-7d',
      name: 'Plan 1 · Banner Semanal (7 días)',
      description: 'Banner pequeño del artículo o la tienda cada 30 artículos durante 1 semana (7 días).',
      durationDays: 7,
      priceCrc: 5000,
      placement: 'banner',
      priorityWeight: 1,
    },
    {
      id: 'spotlight-15d',
      name: 'Plan 2 · Publicación + Banner (15 días)',
      description: 'Publicación normal del artículo o la tienda cada 20 artículos + banner pequeño cada 30 artículos durante 15 días.',
      durationDays: 15,
      priceCrc: 12000,
      placement: 'wall',
      priorityWeight: 2,
    },
    {
      id: 'mega-30d',
      name: 'Plan 3 · Encabezados + Carrusel + Muro (30 días)',
      description: 'Presencia en encabezados, carrusel principal, publicación cada 20 artículos y banner cada 30 artículos durante 30 días.',
      durationDays: 30,
      priceCrc: 22000,
      placement: 'both',
      priorityWeight: 3,
    },
  ],
};

export function normalizeAdSettings(raw?: Partial<AdSettings> | null): AdSettings {
  const existingPlans = Array.isArray(raw?.plans) ? raw.plans : [];
  const normalizedPlans = DEFAULT_AD_SETTINGS.plans.map((def, idx) => {
    const match = existingPlans.find((p) => p && p.id === def.id) || existingPlans[idx];
    const parsedPrice =
      typeof match?.priceCrc === 'number' && Number.isFinite(match.priceCrc) && match.priceCrc >= 0
        ? match.priceCrc
        : def.priceCrc;
    const parsedDays =
      typeof match?.durationDays === 'number' && Number.isFinite(match.durationDays) && match.durationDays >= 1
        ? Math.min(365, Math.floor(match.durationDays))
        : def.durationDays;

    return {
      id: def.id,
      name: def.name,
      description: def.description,
      placement: def.placement,
      priorityWeight: def.priorityWeight,
      priceCrc: parsedPrice,
      durationDays: parsedDays,
    };
  });

  return {
    developerSinpePhone:
      typeof raw?.developerSinpePhone === 'string' && raw.developerSinpePhone.trim()
        ? raw.developerSinpePhone
        : DEFAULT_AD_SETTINGS.developerSinpePhone,
    developerSinpeName:
      typeof raw?.developerSinpeName === 'string' && raw.developerSinpeName.trim()
        ? raw.developerSinpeName
        : DEFAULT_AD_SETTINGS.developerSinpeName,
    developerBankAccount:
      typeof raw?.developerBankAccount === 'string'
        ? raw.developerBankAccount
        : DEFAULT_AD_SETTINGS.developerBankAccount,
    plans: normalizedPlans,
    updatedAt: raw?.updatedAt,
  };
}

// Empty exports kept only to preserve module shape cleanly without any test/demo listings
export const STARTER_PRODUCTS: Array<Omit<Product, 'createdAt' | 'updatedAt'>> = [];
export const CRISTIAN_PERFUMES: Array<Omit<Product, 'createdAt' | 'updatedAt'>> = [];
export const STARTER_VIDEOS: Array<Omit<CommercialVideo, 'createdAt'>> = [];
export const STARTER_STORE_ADS: Array<Omit<StoreAdCampaign, 'createdAt' | 'updatedAt'>> = [];
export const STARTER_STATUSES: Array<Omit<StoreStatus, 'createdAt'>> = [];
export const STARTER_STORE: Store | null = null;
export const CRISTIAN_STORE: Store | null = null;
