import type { CurrencyCode } from '../types';

export function formatPrice(
  amountCrc: number,
  currency: CurrencyCode = 'CRC',
  exchangeRate = 515
): string {
  const safeVal = Number.isFinite(amountCrc) ? amountCrc : 0;
  if (currency === 'USD') {
    const usd = safeVal / Math.max(exchangeRate, 1);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(usd);
  }
  return `₡${new Intl.NumberFormat('es-CR', {
    maximumFractionDigits: 0,
  }).format(Math.round(safeVal))}`;
}

export function formatDateCR(val: unknown): string {
  if (!val) return 'Reciente';
  let date: Date;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    date = (val as { toDate: () => Date }).toDate();
  } else if (val instanceof Date) {
    date = val;
  } else if (typeof val === 'string' || typeof val === 'number') {
    date = new Date(val);
  } else {
    return 'Reciente';
  }
  if (Number.isNaN(date.getTime())) return 'Reciente';
  return new Intl.DateTimeFormat('es-CR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function safeUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}${trimmed}`;
    }
    return trimmed;
  }
  return '';
}

export function buildWhatsAppUrl(phone: string | undefined | null, text?: string): string {
  if (!phone || typeof phone !== 'string') return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '';
  const normalized = digits.length === 8 ? `506${digits}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

export function normalizeSearchText(input: string | undefined | null): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function sanitizeId(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || `item-${Date.now()}`;
}

export function parseCsvProducts(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });
    return row;
  });
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  pago_pendiente: 'Pago pendiente',
  pago_confirmado: 'Pago confirmado',
  en_preparacion: 'En preparación',
  listo_para_enviar: 'Listo para enviar',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
  devuelto: 'Devuelto',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  sinpe: 'SINPE Móvil',
  transfer: 'Transferencia Bancaria',
  card: 'Tarjeta / Pasarela',
  cod: 'Pago Contra Entrega',
};

export const PRODUCT_CONDITION_LABELS: Record<string, string> = {
  nuevo: 'Nuevo',
  usado: 'Usado',
  servicio: 'Servicio',
};

export const LOYALTY_TIER_INFO: Record<string, { label: string; minPoints: number; bonusPct: number; perk: string }> = {
  nuevo: { label: 'Cliente Nuevo', minPoints: 0, bonusPct: 0, perk: 'Descuento de bienvenida y billetera activa' },
  frecuente: { label: 'Cliente Frecuente', minPoints: 300, bonusPct: 5, perk: '+5% extra en créditos por compra' },
  premium: { label: 'Cliente Premium', minPoints: 1000, bonusPct: 10, perk: '+10% extra en créditos y prioridad de envío' },
  vip: { label: 'Cliente VIP', minPoints: 2500, bonusPct: 15, perk: '+15% extra en créditos y acceso anticipado' },
};
