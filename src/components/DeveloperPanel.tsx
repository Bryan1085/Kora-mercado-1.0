import React, { useEffect, useState } from 'react';
import {
  Code2,
  Coins,
  Lock,
  Megaphone,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ADMIN_EMAIL } from '../firebase';
import type { PlatformConfig } from '../types';
import { AdsManagerSection } from './AdsManagerSection';

type DeveloperTab = 'ads' | 'team' | 'app';

export function DeveloperPanel() {
  const {
    user,
    isAdmin,
    isPrimaryDeveloper,
    signInWithGoogle,
    setActiveView,
    developersList,
    developerInvites,
    addDeveloper,
    removeDeveloper,
    config,
    savePlatformConfig,
    seedStarterCatalog,
  } = useStore();

  const [tab, setTab] = useState<DeveloperTab>('ads');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviting, setInviting] = useState(false);

  const [cfgDraft, setCfgDraft] = useState<PlatformConfig>(config);
  const [cfgTextDraft, setCfgTextDraft] = useState({
    platformCommissionPct: String(config.platformCommissionPct),
    rewardsFundPct: String(config.rewardsFundPct),
    usdExchangeRate: String(config.usdExchangeRate),
    slideIntervalMs: String(config.slideIntervalMs),
  });
  const [savingCfg, setSavingCfg] = useState(false);

  useEffect(() => {
    setCfgDraft(config);
    setCfgTextDraft({
      platformCommissionPct: String(config.platformCommissionPct),
      rewardsFundPct: String(config.rewardsFundPct),
      usdExchangeRate: String(config.usdExchangeRate),
      slideIntervalMs: String(config.slideIntervalMs),
    });
  }, [config]);

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-zinc-900 dark:bg-zinc-800 flex items-center justify-center text-amber-400">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
          Panel Exclusivo de Desarrollador
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Inicia sesión con tu cuenta de Google autorizada para administrar ingresos por publicidad, tarifas y el equipo de desarrolladores.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
        >
          Iniciar sesión con Google
        </button>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
          Acceso exclusivo para desarrolladores
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Tu cuenta (<span className="font-medium">{user.email}</span>) no tiene autorización de desarrollador. Pide al desarrollador principal que invite tu correo desde su panel.
        </p>
        <button
          type="button"
          onClick={() => setActiveView('home')}
          className="px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
        >
          Volver a la tienda
        </button>
      </main>
    );
  }

  const handleInviteDeveloper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    const ok = await addDeveloper({ email: inviteEmail, displayName: inviteName });
    setInviting(false);
    if (ok) {
      setInviteEmail('');
      setInviteName('');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    await savePlatformConfig({
      ...cfgDraft,
      platformCommissionPct: Math.min(50, Math.max(0, Number(cfgTextDraft.platformCommissionPct || 0))),
      rewardsFundPct: Math.min(100, Math.max(0, Number(cfgTextDraft.rewardsFundPct || 0))),
      usdExchangeRate: Math.max(1, Number(cfgTextDraft.usdExchangeRate || 505)),
      slideIntervalMs: Math.min(30000, Math.max(2000, Math.floor(Number(cfgTextDraft.slideIntervalMs || 5500)))),
    });
    setSavingCfg(false);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-20 space-y-6">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-teal-950 text-white flex flex-wrap items-center justify-between gap-4 border border-zinc-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Code2 className="w-4 h-4" />
            <span>{isPrimaryDeveloper ? 'Desarrollador Principal' : 'Desarrollador Autorizado'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-zinc-300 font-normal">{user.email}</span>
          </div>
          <h1 className="font-display text-2xl font-bold">Panel de Desarrollador</h1>
          <p className="text-xs text-zinc-300">
            Control privado de ganancias por publicidad, aprobación de pagos, equipo de desarrolladores y ajustes globales.
          </p>
        </div>

        <button
          type="button"
          onClick={seedStarterCatalog}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Limpiar datos de prueba</span>
        </button>
      </div>

      {/* Tabs */}
      <nav className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setTab('ads')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            tab === 'ads'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Publicidad y Ganancias</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('team')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            tab === 'team'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Desarrolladores ({Math.max(1, developersList.length)})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('app')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            tab === 'app'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Configuración de la App</span>
        </button>
      </nav>

      {/* TAB 1: ADS & REVENUE */}
      {tab === 'ads' && <AdsManagerSection developerMode />}

      {/* TAB 2: DEVELOPERS ACCESS TEAM */}
      {tab === 'team' && (
        <section className="space-y-6">
          <form
            onSubmit={handleInviteDeveloper}
            className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-4 text-xs"
          >
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-teal-600" />
                <span>Agregar otro desarrollador</span>
              </h2>
              <p className="text-zinc-500 dark:text-zinc-400">
                Autoriza el correo de Google de otro desarrollador o socio para que pueda entrar a este panel privado, moderar anuncios y gestionar la app.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block font-semibold mb-1">Correo de Google del desarrollador *</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="desarrollador@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Nombre o etiqueta (opcional)</label>
                <input
                  type="text"
                  maxLength={100}
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Ej. Socio Técnico"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={inviting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{inviting ? 'Autorizando...' : 'Autorizar desarrollador'}</span>
              </button>
            </div>
          </form>

          {/* Active Developers */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <span>Desarrolladores activos con acceso</span>
            </h3>

            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {/* Ensure primary owner is always displayed clearly */}
              {!developersList.some((d) => d.email.toLowerCase() === ADMIN_EMAIL) && (
                <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Desarrollador Principal
                    </p>
                    <p className="text-xs text-zinc-500">{ADMIN_EMAIL}</p>
                  </div>
                  <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                    Propietario principal
                  </span>
                </div>
              )}

              {developersList.map((dev) => {
                const isMain = dev.email.toLowerCase() === ADMIN_EMAIL || dev.role === 'primary';
                const isSelf = dev.uid === user.uid;
                return (
                  <div key={dev.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {dev.displayName} {isSelf ? '(Tú)' : ''}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {dev.email} · {isMain ? 'Propietario principal' : 'Desarrollador autorizado'}
                      </p>
                    </div>
                    {!isMain && !isSelf && (
                      <button
                        type="button"
                        onClick={() => removeDeveloper({ kind: 'admin', id: dev.uid, email: dev.email })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Revocar acceso</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pending Invitations */}
          {developerInvites.length > 0 && (
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-3">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Invitaciones autorizadas por correo
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                En cuanto la persona inicie sesión con Google usando ese correo, recibirá acceso automático al Panel de Desarrollador.
              </p>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {developerInvites.map((inv) => {
                  const alreadyActive = developersList.some(
                    (d) => d.email.toLowerCase() === inv.email.toLowerCase()
                  );
                  return (
                    <div key={inv.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {inv.displayName}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {inv.email} · {alreadyActive ? 'Activo ✓' : 'Pendiente de primer inicio de sesión'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDeveloper({ kind: 'invite', id: inv.id, email: inv.email })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-rose-600 text-xs font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar invitación</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: APP SETTINGS */}
      {tab === 'app' && (
        <form
          onSubmit={handleSaveConfig}
          className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 space-y-5 text-xs"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Coins className="w-5 h-5 text-teal-600" />
              <span>Parámetros globales de Kora Mercado</span>
            </h2>
            <p className="text-zinc-500 dark:text-zinc-400">
              Ajusta comisiones, tipo de cambio, fondo de recompensas y rotación de portada.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold mb-1">Comisión plataforma (%)</label>
              <input
                type="text"
                inputMode="decimal"
                value={cfgTextDraft.platformCommissionPct}
                onChange={(e) =>
                  setCfgTextDraft((prev) => ({
                    ...prev,
                    platformCommissionPct: e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'),
                  }))
                }
                placeholder="Ej. 5"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Fondo recompensas (%)</label>
              <input
                type="text"
                inputMode="decimal"
                value={cfgTextDraft.rewardsFundPct}
                onChange={(e) =>
                  setCfgTextDraft((prev) => ({
                    ...prev,
                    rewardsFundPct: e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'),
                  }))
                }
                placeholder="Ej. 3"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Tipo de cambio (₡ / $1)</label>
              <input
                type="text"
                inputMode="decimal"
                value={cfgTextDraft.usdExchangeRate}
                onChange={(e) =>
                  setCfgTextDraft((prev) => ({
                    ...prev,
                    usdExchangeRate: e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'),
                  }))
                }
                placeholder="Ej. 505"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm font-price"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Velocidad carrusel (ms)</label>
              <input
                type="text"
                inputMode="numeric"
                value={cfgTextDraft.slideIntervalMs}
                onChange={(e) =>
                  setCfgTextDraft((prev) => ({
                    ...prev,
                    slideIntervalMs: e.target.value.replace(/\D/g, ''),
                  }))
                }
                placeholder="Ej. 5500"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCfg}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold cursor-pointer"
            >
              {savingCfg ? 'Guardando...' : 'Guardar configuración global'}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
