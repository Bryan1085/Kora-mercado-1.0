import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Compass,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Package,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useRegisterBackHandler, useStore } from '../context/StoreContext';
import { SELLER_PRODUCT_TYPES } from '../data/defaults';
import { AiCreatorChat, type StoreCreatorDraft } from './AiCreatorChat';

const ONBOARDING_STORAGE_KEY = 'kora_onboarding_completed_v1';
const TUTORIAL_SEEN_PREFIX = 'kora_tutorial_seen_v1_';

interface TutorialStepItem {
  title: string;
  description: string;
  icon: React.ReactNode;
}

const ROLE_TUTORIALS: Record<
  'buyer' | 'seller' | 'developer',
  { badge: string; heading: string; intro: string; steps: TutorialStepItem[] }
> = {
  buyer: {
    badge: 'Guía de Comprador',
    heading: 'Todo lo que puedes hacer en Kora Mercado',
    intro: 'Explora tiendas verificadas en Costa Rica, compara productos y contacta directo a cada vendedor.',
    steps: [
      {
        title: 'Explora el muro y filtra a tu gusto',
        description:
          'Desliza las fotos directamente en cada tarjeta, cambia entre vista en cuadrícula o publicación a publicación y usa Filtros para buscar por categoría, zona o precio.',
        icon: <Compass className="w-5 h-5 text-teal-600" />,
      },
      {
        title: 'Contacta y deja comentarios reales',
        description:
          'Abre cualquier artículo para enviar mensajes directos por WhatsApp al vendedor, hacer consultas con el Asistente o dejar comentarios y reseñas.',
        icon: <MessageCircle className="w-5 h-5 text-emerald-600" />,
      },
      {
        title: '¿Quieres vender tus productos?',
        description:
          'Cuando quieras abrir tu propia tienda, toca "¿Quieres ser vendedor?" en el menú superior o en la barra inferior móvil.',
        icon: <Store className="w-5 h-5 text-amber-600" />,
      },
    ],
  },
  seller: {
    badge: 'Guía de Vendedor',
    heading: 'Tu tienda está lista para vender',
    intro: 'Administra tu catálogo, recibe pedidos y promociona tus artículos desde tu celular o computadora.',
    steps: [
      {
        title: 'Gestiona "Mi tienda" y tu Panel',
        description:
          'En "Mi tienda" ves únicamente tus artículos a la venta. En "Panel" controlas inventario, pedidos recibidos, clientes y datos de SINPE Móvil.',
        icon: <Package className="w-5 h-5 text-teal-600" />,
      },
      {
        title: 'Publica rápido con el botón "+"',
        description:
          'Usa el botón flotante "+" en tu panel para subir múltiples fotos, editar con el Estudio Fotográfico y publicar nuevos artículos o servicios.',
        icon: <Plus className="w-5 h-5 text-teal-600" />,
      },
      {
        title: 'Convierte publicaciones en anuncios',
        description:
          'Al crear o editar un artículo puedes activar "Convertir en anuncio publicitario" o usar "Anunciarse en la app" para aparecer en el muro y encabezado.',
        icon: <Megaphone className="w-5 h-5 text-amber-600" />,
      },
    ],
  },
  developer: {
    badge: 'Guía de Desarrollador',
    heading: 'Control total de Kora Mercado',
    intro: 'Tienes acceso exclusivo a la configuración global, ingresos por pautas publicitarias y gestión del equipo.',
    steps: [
      {
        title: 'Panel de Desarrollador privado',
        description:
          'Solo tú y los desarrolladores que autorices pueden ver y acceder al Panel de Desarrollador desde el menú principal o la barra móvil.',
        icon: <Code2 className="w-5 h-5 text-teal-600" />,
      },
      {
        title: 'Aprueba anuncios y mide ganancias',
        description:
          'Revisa comprobantes de SINPE/transferencia, activa o pausa campañas en muro y encabezado, y ajusta los precios por nivel de visibilidad.',
        icon: <Megaphone className="w-5 h-5 text-amber-600" />,
      },
      {
        title: 'Personaliza la app y tu equipo',
        description:
          'Edita comisiones, tipo de cambio, intervalos del carrusel, sincronización del catálogo base e invita nuevos desarrolladores por correo de Google.',
        icon: <SlidersHorizontal className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />,
      },
    ],
  },
};

export function OnboardingModal() {
  const {
    user,
    authReady,
    myStore,
    isAdmin,
    createSellerStore,
    setActiveView,
    tutorialRole,
    setTutorialRole,
  } = useStore();

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'role' | 'seller_form'>('role');
  const [sellerSetupMode, setSellerSetupMode] = useState<'ai' | 'form'>('ai');
  const [submitting, setSubmitting] = useState(false);
  const [tutorialIdx, setTutorialIdx] = useState(0);
  const enteredViaSharedLinkRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).has('product') ||
        new URLSearchParams(window.location.search).has('store'))
  );

  // Seller onboarding fields
  const [productType, setProductType] = useState<string>(SELLER_PRODUCT_TYPES[0]);
  const [customProductType, setCustomProductType] = useState('');
  const [storeName, setStoreName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [physicalAddress, setPhysicalAddress] = useState('');
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [description, setDescription] = useState('');

  // Open role picker when onboarding hasn't been completed (skip automatically on shared links)
  useEffect(() => {
    if (!authReady) return;
    if (enteredViaSharedLinkRef.current) {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
      setOpen(false);
      return;
    }
    if (myStore) {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
      setOpen(false);
      return;
    }
    const alreadyDone = localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
    if (!alreadyDone) {
      setStep('role');
      setOpen(true);
    }
  }, [authReady, myStore, user]);

  // Trigger role tutorial automatically the first time a newly signed-in / registered user enters (skip on shared links)
  useEffect(() => {
    if (!authReady || !user || enteredViaSharedLinkRef.current) return;
    const derivedRole: 'buyer' | 'seller' | 'developer' = isAdmin
      ? 'developer'
      : myStore
      ? 'seller'
      : 'buyer';
    const seenKey = `${TUTORIAL_SEEN_PREFIX}${user.uid}_${derivedRole}`;
    const alreadySeen = localStorage.getItem(seenKey) === 'true';
    if (!alreadySeen && !open) {
      setTutorialIdx(0);
      setTutorialRole(derivedRole);
    }
  }, [authReady, user, isAdmin, myStore, open, setTutorialRole]);

  useEffect(() => {
    if (tutorialRole) {
      setTutorialIdx(0);
    }
  }, [tutorialRole]);

  useEffect(() => {
    if (user?.email && !contactEmail) {
      setContactEmail(user.email);
    }
  }, [user?.email, contactEmail]);

  const markTutorialSeen = (role: 'buyer' | 'seller' | 'developer') => {
    const uidPart = user?.uid || 'guest';
    localStorage.setItem(`${TUTORIAL_SEEN_PREFIX}${uidPart}_${role}`, 'true');
  };

  const closeTutorial = () => {
    if (tutorialRole) {
      markTutorialSeen(tutorialRole);
    }
    setTutorialRole(null);
  };

  const dismissAsBuyer = () => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    setOpen(false);
    const uidPart = user?.uid || 'guest';
    const seenKey = `${TUTORIAL_SEEN_PREFIX}${uidPart}_buyer`;
    if (localStorage.getItem(seenKey) !== 'true') {
      setTutorialIdx(0);
      setTutorialRole('buyer');
    }
  };

  useRegisterBackHandler(
    Boolean(tutorialRole) && tutorialIdx > 0,
    () => setTutorialIdx((i) => Math.max(0, i - 1)),
    'modal'
  );
  useRegisterBackHandler(
    open && !tutorialRole,
    () => {
      if (step === 'seller_form') {
        setStep('role');
      } else {
        dismissAsBuyer();
      }
    },
    'modal'
  );

  const handleSellerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCategory = productType === 'Otro' ? customProductType.trim() || 'Otro' : productType;
    if (!storeName.trim() || !whatsapp.trim()) return;

    setSubmitting(true);
    try {
      const ok = await createSellerStore({
        name: storeName.trim(),
        description:
          description.trim() ||
          `Perfil comercial especializado en ${chosenCategory.toLowerCase()}.`,
        nicheCategory: chosenCategory,
        whatsapp: whatsapp.trim(),
        sinpePhone: whatsapp.trim(),
        contactEmail: contactEmail.trim(),
        physicalAddress: physicalAddress.trim(),
        deliveryEnabled,
      });

      if (ok) {
        localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
        setOpen(false);
        setActiveView('admin');
        setTutorialIdx(0);
        setTutorialRole('seller');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Render Role Tutorial Modal if active
  if (tutorialRole) {
    const guide = ROLE_TUTORIALS[tutorialRole];
    const totalSteps = guide.steps.length;
    const currentStep = guide.steps[Math.min(tutorialIdx, totalSteps - 1)];
    const isLast = tutorialIdx >= totalSteps - 1;

    return (
      <div
        onClick={closeTutorial}
        className="fixed inset-0 z-[75] bg-black/65 backdrop-blur-xs overflow-y-auto p-4 sm:p-6 flex items-center justify-center"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-4"
        >
          <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <BookOpen className="w-4 h-4" />
              <span>{guide.badge}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-zinc-500">
                {tutorialIdx + 1}/{totalSteps}
              </span>
            </div>
            <button
              type="button"
              onClick={closeTutorial}
              aria-label="Cerrar tutoría"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                {guide.heading}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {guide.intro}
              </p>
            </div>

            {/* Active tutorial step card */}
            <div className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
                {currentStep.icon}
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                  {currentStep.title}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {currentStep.description}
                </p>
              </div>
            </div>

            {/* Step progress indicators */}
            <div className="flex items-center justify-center gap-2">
              {guide.steps.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  aria-label={`Paso ${idx + 1}`}
                  onClick={() => setTutorialIdx(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === tutorialIdx
                      ? 'w-7 bg-teal-700 dark:bg-teal-500'
                      : 'w-2 bg-zinc-300 dark:bg-zinc-700 hover:bg-zinc-400'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={closeTutorial}
                className="px-3 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                Omitir guía
              </button>

              <div className="flex items-center gap-2">
                {tutorialIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setTutorialIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>
                )}

                {!isLast ? (
                  <button
                    type="button"
                    onClick={() => setTutorialIdx((i) => Math.min(totalSteps - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeTutorial}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Entendido, empezar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!open) return null;

  return (
    <div
      onClick={dismissAsBuyer}
      className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-xs overflow-y-auto p-4 sm:p-6 flex items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-4"
      >
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {step === 'seller_form' && (
              <button
                type="button"
                onClick={() => setStep('role')}
                aria-label="Volver"
                className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Bienvenido a Kora Mercado
            </span>
          </div>
          <button
            type="button"
            onClick={dismissAsBuyer}
            aria-label="Cerrar bienvenida"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Ask if Seller */}
        {step === 'role' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="space-y-2 text-center">
              <h2 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
                ¿Eres vendedor?
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Cuéntanos cómo deseas empezar para adaptar tu experiencia desde el primer momento.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setStep('seller_form')}
                className="group p-5 rounded-2xl border-2 border-teal-700/30 hover:border-teal-700 bg-teal-50/40 dark:bg-teal-950/20 text-left space-y-3 transition-all cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-teal-700 text-white flex items-center justify-center">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-display text-base font-bold text-zinc-900 dark:text-white">
                    Sí, soy vendedor
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                    Crea tu perfil, elige qué vendes y conecta tu WhatsApp con tus clientes.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={dismissAsBuyer}
                className="group p-5 rounded-2xl border border-zinc-200 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-500 bg-white dark:bg-zinc-900/60 text-left space-y-3 transition-all cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-display text-base font-bold text-zinc-900 dark:text-white">
                    No, solo quiero comprar
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                    Explora artículos publicados, contacta vendedores y compra fácilmente.
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Seller Profile Creation (Conversational AI by default) */}
        {step === 'seller_form' && sellerSetupMode === 'ai' && (
          <div className="flex flex-col h-[72vh] max-h-[600px]">
            <AiCreatorChat
              flow="store"
              defaultEmail={user?.email || contactEmail}
              submitLabel={user ? 'Crear mi tienda ahora' : 'Conectar con Google y crear tienda'}
              onSwitchToForm={(raw) => {
                const draft = raw as StoreCreatorDraft;
                setStoreName(draft.name || '');
                const knownType = SELLER_PRODUCT_TYPES.find((t) => t === draft.nicheCategory);
                if (knownType) {
                  setProductType(knownType);
                  setCustomProductType('');
                } else if (draft.nicheCategory) {
                  setProductType('Otro');
                  setCustomProductType(draft.nicheCategory);
                }
                setWhatsapp(draft.whatsapp || '');
                setPhysicalAddress(draft.physicalAddress || '');
                setDeliveryEnabled(draft.deliveryEnabled ?? true);
                setDescription(draft.description || '');
                setSellerSetupMode('form');
              }}
              onSaveStore={async (draft) => {
                const ok = await createSellerStore({
                  name: draft.name.trim(),
                  description:
                    draft.description.trim() ||
                    `Perfil comercial especializado en ${(draft.nicheCategory || 'artículos').toLowerCase()}.`,
                  nicheCategory: draft.nicheCategory.trim() || 'Otro',
                  whatsapp: draft.whatsapp.trim(),
                  sinpePhone: (draft.sinpePhone || draft.whatsapp).trim(),
                  sinpeName: (draft.sinpeName || draft.name).trim(),
                  contactEmail: (contactEmail || user?.email || '').trim(),
                  physicalAddress: draft.physicalAddress.trim(),
                  deliveryEnabled: draft.deliveryEnabled,
                  accentColor: draft.accentColor || '#0F766E',
                });
                if (ok) {
                  localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
                  setOpen(false);
                  setActiveView('admin');
                  setTutorialIdx(0);
                  setTutorialRole('seller');
                }
              }}
            />
          </div>
        )}

        {step === 'seller_form' && sellerSetupMode === 'form' && (
          <form onSubmit={handleSellerSubmit} className="p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                  Crea tu perfil de vendedor
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Estos datos aparecerán en tus publicaciones para que tus compradores te contacten directo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSellerSetupMode('ai')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-700/30 text-teal-700 dark:text-teal-400 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/30 shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Asistente IA</span>
              </button>
            </div>

            {/* Product/Service Type */}
            <div className="space-y-2">
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200">
                ¿Qué tipo de productos o servicios deseas vender?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[...SELLER_PRODUCT_TYPES, 'Otro'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setProductType(type)}
                    className={`px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${
                      productType === type
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
              {productType === 'Otro' && (
                <input
                  type="text"
                  required
                  value={customProductType}
                  onChange={(e) => setCustomProductType(e.target.value)}
                  placeholder="Especifica qué vendes (ej. Repuestos, Plantas, Repostería)"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm mt-1"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  Nombre de tu tienda o perfil
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Ej. Tienda Luna / Taller Norte"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    WhatsApp del vendedor
                  </span>
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="Ej. 8888-2026"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-zinc-500" />
                    Correo electrónico
                  </span>
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                    ¿De qué lugar eres?
                  </span>
                </label>
                <input
                  type="text"
                  required
                  value={physicalAddress}
                  onChange={(e) => setPhysicalAddress(e.target.value)}
                  placeholder="Ej. Heredia Centro / Escazú"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            {/* Shipping toggle */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <div>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">¿Ofreces envíos?</p>
                  <p className="text-[11px] text-zinc-500">Indica si realizas entregas o envíos a domicilio</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeliveryEnabled(true)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    deliveryEnabled
                      ? 'bg-teal-700 text-white'
                      : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  Sí
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryEnabled(false)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    !deliveryEnabled
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  No
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-zinc-800 dark:text-zinc-200">
                Descripción breve (opcional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Cuéntale brevemente a tus clientes sobre lo que ofreces..."
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div className="pt-1 flex items-center gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Creando perfil...'
                  : user
                  ? 'Crear mi perfil de vendedor'
                  : 'Conectar con Google y crear perfil'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
