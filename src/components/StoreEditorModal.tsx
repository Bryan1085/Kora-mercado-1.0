import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldAlert, Sparkles, Store as StoreIcon, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SELLER_PRODUCT_TYPES } from '../data/defaults';
import { MAX_LENGTHS, type Store } from '../types';
import { checkProhibitedContent, PROHIBITED_CATEGORIES_NOTICE } from '../utils/moderation';
import { AiCreatorChat, type StoreCreatorDraft } from './AiCreatorChat';

interface StoreEditorModalProps {
  open: boolean;
  store: Store | null;
  onClose: () => void;
  onSaved?: (storeId: string) => void;
}

const ACCENT_PRESETS = [
  '#0F766E',
  '#115E59',
  '#B45309',
  '#0369A1',
  '#4338CA',
  '#9F1239',
  '#18181B',
];

export function StoreEditorModal({ open, store, onClose, onSaved }: StoreEditorModalProps) {
  const { user, createSellerStore, saveStoreSettings, pushToast } = useStore();

  const [name, setName] = useState('');
  const [nicheOption, setNicheOption] = useState<string>(SELLER_PRODUCT_TYPES[0]);
  const [customNiche, setCustomNiche] = useState('');
  const [description, setDescription] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [physicalAddress, setPhysicalAddress] = useState('');
  const [sinpePhone, setSinpePhone] = useState('');
  const [sinpeName, setSinpeName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [accentColor, setAccentColor] = useState('#0F766E');
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [codEnabled, setCodEnabled] = useState(true);
  const [status, setStatus] = useState<'active' | 'paused'>('active');
  const [creationMode, setCreationMode] = useState<'ai' | 'form'>('ai');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (store) {
      setName(store.name || '');
      const knownType = SELLER_PRODUCT_TYPES.find((t) => t === store.nicheCategory);
      if (knownType) {
        setNicheOption(knownType);
        setCustomNiche('');
      } else if (store.nicheCategory) {
        setNicheOption('Otro');
        setCustomNiche(store.nicheCategory);
      } else {
        setNicheOption(SELLER_PRODUCT_TYPES[0]);
        setCustomNiche('');
      }
      setDescription(store.description || '');
      setWhatsapp(store.whatsapp || '');
      setContactEmail(store.contactEmail || user?.email || '');
      setPhysicalAddress(store.physicalAddress || '');
      setSinpePhone(store.sinpePhone || '');
      setSinpeName(store.sinpeName || '');
      setBankAccount(store.bankAccount || '');
      setAccentColor(store.accentColor || '#0F766E');
      setDeliveryEnabled(store.deliveryEnabled ?? true);
      setPickupEnabled(store.pickupEnabled ?? true);
      setCodEnabled(store.codEnabled ?? true);
      setStatus(store.status || 'active');
    } else {
      setName('');
      setNicheOption(SELLER_PRODUCT_TYPES[0]);
      setCustomNiche('');
      setDescription('');
      setWhatsapp('');
      setContactEmail(user?.email || '');
      setPhysicalAddress('');
      setSinpePhone('');
      setSinpeName('');
      setBankAccount('');
      setAccentColor('#0F766E');
      setDeliveryEnabled(true);
      setPickupEnabled(true);
      setCodEnabled(true);
      setStatus('active');
      setCreationMode('ai');
    }
  }, [open, store, user?.email]);

  if (!open) return null;

  const applyAiStoreDraft = (draft: StoreCreatorDraft) => {
    setName(draft.name || '');
    const knownType = SELLER_PRODUCT_TYPES.find((t) => t === draft.nicheCategory);
    if (knownType) {
      setNicheOption(knownType);
      setCustomNiche('');
    } else if (draft.nicheCategory) {
      setNicheOption('Otro');
      setCustomNiche(draft.nicheCategory);
    }
    setDescription(draft.description || '');
    setWhatsapp(draft.whatsapp || '');
    setPhysicalAddress(draft.physicalAddress || '');
    setSinpePhone(draft.sinpePhone || draft.whatsapp || '');
    setSinpeName(draft.sinpeName || draft.name || '');
    setAccentColor(draft.accentColor || '#0F766E');
    setDeliveryEnabled(draft.deliveryEnabled ?? true);
  };

  const resolvedNiche =
    nicheOption === 'Otro'
      ? customNiche.trim() || 'Artículos en general'
      : nicheOption;

  const moderationCheck = checkProhibitedContent([name, description, resolvedNiche]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      pushToast('error', 'El nombre de la tienda debe tener al menos 2 caracteres.');
      return;
    }

    if (!moderationCheck.allowed) {
      pushToast('error', moderationCheck.message || 'Contenido restringido por política de la plataforma.');
      return;
    }

    setSaving(true);
    try {
      if (store) {
        await saveStoreSettings(store.id, {
          name: cleanName,
          nicheCategory: resolvedNiche,
          description: description.trim(),
          whatsapp: whatsapp.trim(),
          contactEmail: contactEmail.trim(),
          physicalAddress: physicalAddress.trim(),
          sinpePhone: (sinpePhone || whatsapp).trim(),
          sinpeName: (sinpeName || cleanName).trim(),
          bankAccount: bankAccount.trim(),
          accentColor,
          deliveryEnabled,
          pickupEnabled,
          codEnabled,
          status,
        });
        onSaved?.(store.id);
        onClose();
      } else {
        const newStoreId = await createSellerStore({
          name: cleanName,
          nicheCategory: resolvedNiche,
          description:
            description.trim() ||
            `Tienda especializada en ${resolvedNiche.toLowerCase()}.`,
          whatsapp: whatsapp.trim(),
          contactEmail: contactEmail.trim(),
          physicalAddress: physicalAddress.trim(),
          deliveryEnabled,
          sinpePhone: (sinpePhone || whatsapp).trim(),
          sinpeName: (sinpeName || cleanName).trim(),
          bankAccount: bankAccount.trim(),
          accentColor,
        });
        if (newStoreId) {
          onSaved?.(newStoreId);
          onClose();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={() => !saving && onClose()}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs p-3 sm:p-4 flex items-center justify-center overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl my-auto max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              {!store && creationMode === 'ai' ? (
                <Sparkles className="w-5 h-5" />
              ) : (
                <StoreIcon className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {store
                  ? 'Editar tienda'
                  : creationMode === 'ai'
                  ? 'Crear tienda con asistente IA'
                  : 'Crear nueva tienda'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {store
                  ? 'Actualiza el nombre, contacto, pagos y estado de tu tienda.'
                  : creationMode === 'ai'
                  ? 'Responde una pregunta a la vez y recibe consejos para tu nicho.'
                  : 'Agrega una tienda nueva a tu perfil para publicar y gestionar sus artículos.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!store && creationMode === 'form' && (
              <button
                type="button"
                onClick={() => setCreationMode('ai')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-700/30 text-teal-700 dark:text-teal-400 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/30 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Asistente IA</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Cerrar ventana"
              disabled={saving}
              onClick={onClose}
              className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!store && creationMode === 'ai' ? (
          <AiCreatorChat
            flow="store"
            defaultEmail={user?.email || ''}
            initialStoreDraft={{
              name,
              nicheCategory: nicheOption === 'Otro' ? customNiche : '',
              description,
              whatsapp,
              physicalAddress,
              sinpePhone,
              sinpeName,
              deliveryEnabled,
              accentColor,
            }}
            onSwitchToForm={(draft) => {
              applyAiStoreDraft(draft as StoreCreatorDraft);
              setCreationMode('form');
            }}
            onSaveStore={async (draft) => {
              const newStoreId = await createSellerStore({
                name: draft.name.trim(),
                nicheCategory: draft.nicheCategory.trim() || 'Artículos en general',
                description:
                  draft.description.trim() ||
                  `Tienda especializada en ${(draft.nicheCategory || 'artículos').toLowerCase()}.`,
                whatsapp: draft.whatsapp.trim(),
                contactEmail: contactEmail.trim() || user?.email || '',
                physicalAddress: draft.physicalAddress.trim(),
                deliveryEnabled: draft.deliveryEnabled,
                sinpePhone: (draft.sinpePhone || draft.whatsapp).trim(),
                sinpeName: (draft.sinpeName || draft.name).trim(),
                bankAccount: bankAccount.trim(),
                accentColor: draft.accentColor || '#0F766E',
              });
              if (newStoreId) {
                onSaved?.(newStoreId);
                onClose();
              }
            }}
          />
        ) : (
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {!moderationCheck.allowed ? (
            <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <p className="leading-relaxed font-medium">{moderationCheck.message}</p>
            </div>
          ) : (
            <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <p className="leading-relaxed">{PROHIBITED_CATEGORIES_NOTICE}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Nombre de la tienda *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={MAX_LENGTHS.storeName}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Perfumes y Hogar CR"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Categoría o giro principal
              </label>
              <select
                value={nicheOption}
                onChange={(e) => setNicheOption(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              >
                {SELLER_PRODUCT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value="Otro">Otro</option>
              </select>
            </div>

            {nicheOption === 'Otro' ? (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Especifica la categoría
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={customNiche}
                  onChange={(e) => setCustomNiche(e.target.value)}
                  placeholder="Ej. Repostería artesanal"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  WhatsApp de pedidos
                </label>
                <input
                  type="tel"
                  maxLength={40}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="8888-0000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            )}

            {nicheOption === 'Otro' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  WhatsApp de pedidos
                </label>
                <input
                  type="tel"
                  maxLength={40}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="8888-0000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Correo de contacto
              </label>
              <input
                type="email"
                maxLength={200}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="tienda@correo.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Ubicación / zona de entregas
              </label>
              <input
                type="text"
                maxLength={MAX_LENGTHS.address}
                value={physicalAddress}
                onChange={(e) => setPhysicalAddress(e.target.value)}
                placeholder="Ej. San José, Escazú"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Descripción corta
              </label>
              <textarea
                rows={2}
                maxLength={MAX_LENGTHS.storeDescription}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Cuéntales a tus clientes qué vendes y cómo haces tus entregas."
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Teléfono SINPE Móvil
              </label>
              <input
                type="tel"
                maxLength={30}
                value={sinpePhone}
                onChange={(e) => setSinpePhone(e.target.value)}
                placeholder="8888-0000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Titular SINPE Móvil
              </label>
              <input
                type="text"
                maxLength={100}
                value={sinpeName}
                onChange={(e) => setSinpeName(e.target.value)}
                placeholder="Nombre del titular"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Cuenta IBAN / transferencia (opcional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                placeholder="CR00 0000 0000 0000 0000 00"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Color distintivo
              </span>
              <div className="flex items-center gap-2">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    onClick={() => setAccentColor(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      accentColor === c ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white scale-110' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {store && (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Estado de la tienda
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'active' | 'paused')}
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-900 dark:text-zinc-100"
                >
                  <option value="active">Activa (visible en la plataforma)</option>
                  <option value="paused">Pausada (solo visible para ti)</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs text-zinc-700 dark:text-zinc-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={deliveryEnabled}
                onChange={(e) => setDeliveryEnabled(e.target.checked)}
                className="rounded border-zinc-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Envíos a domicilio</span>
            </label>
            {store && (
              <>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pickupEnabled}
                    onChange={(e) => setPickupEnabled(e.target.checked)}
                    className="rounded border-zinc-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>Retiro en punto</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={codEnabled}
                    onChange={(e) => setCodEnabled(e.target.checked)}
                    className="rounded border-zinc-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>Pago contra entrega</span>
                </label>
              </>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Guardando...' : store ? 'Guardar cambios' : 'Crear tienda'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
