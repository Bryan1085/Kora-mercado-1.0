export interface ProhibitedRuleGroup {
  categoryLabel: string;
  keywords: string[];
}

export const PROHIBITED_CATEGORIES_NOTICE =
  'Artículos y servicios prohibidos: armas, municiones, explosivos, alcohol, drogas, vapeadores, medicamentos o fármacos, servicios inmorales/sexuales, documentos falsos y artículos ilegales.';

const SAFE_EXEMPTIONS: string[] = [
  'sin alcohol',
  'libre de alcohol',
  '0% alcohol',
  '0 alcohol',
  'alcohol free',
  'no contiene alcohol',
];

export const PROHIBITED_RULE_GROUPS: ProhibitedRuleGroup[] = [
  {
    categoryLabel: 'Armas, municiones o explosivos',
    keywords: [
      'arma',
      'armas',
      'arma de fuego',
      'armas de fuego',
      'pistola',
      'pistolas',
      'revolver',
      'rifle',
      'rifles',
      'escopeta',
      'escopetas',
      'fusil',
      'subfusil',
      'ametralladora',
      'municion',
      'municiones',
      'bala',
      'balas',
      'cartucho',
      'cartuchos',
      'polvora',
      'explosivo',
      'explosivos',
      'granada',
      'dinamita',
      'taser',
      'gas pimienta',
      'manopla',
      'navaja tactica',
      'cuchillo de combate',
      'silenciador',
      'mira telescopica',
    ],
  },
  {
    categoryLabel: 'Alcohol o bebidas alcohólicas',
    keywords: [
      'alcohol',
      'bebida alcoholica',
      'bebidas alcoholicas',
      'licor',
      'licores',
      'licorera',
      'cerveza',
      'cervezas',
      'birra',
      'birras',
      'vino',
      'vinos',
      'whisky',
      'whiskey',
      'vodka',
      'ron',
      'tequila',
      'ginebra',
      'brandy',
      'conac',
      'cognac',
      'champagne',
      'champan',
      'guaro',
      'cacique',
      'aguardiente',
      'fernet',
      'mezcal',
    ],
  },
  {
    categoryLabel: 'Drogas, tabaco, vapeadores o sustancias controladas',
    keywords: [
      'droga',
      'drogas',
      'narcotico',
      'narcoticos',
      'estupefaciente',
      'estupefacientes',
      'marihuana',
      'cannabis',
      'thc',
      'cbd',
      'hachis',
      'cocaina',
      'perico',
      'crack',
      'heroina',
      'metanfetamina',
      'extasis',
      'mdma',
      'lsd',
      'fentanilo',
      'ketamina',
      'hongos alucinogenos',
      'poppers',
      'vaper',
      'vapers',
      'vapeador',
      'vapeadores',
      'cigarrillo electronico',
      'cigarrillos electronicos',
      'cigarro',
      'cigarros',
      'cigarrillo',
      'cigarrillos',
      'tabaco',
      'nicotina',
    ],
  },
  {
    categoryLabel: 'Medicamentos, fármacos o sustancias médicas reguladas',
    keywords: [
      'medicamento',
      'medicamentos',
      'medicina',
      'medicinas',
      'farmaco',
      'farmacos',
      'antibiotico',
      'antibioticos',
      'analgesico',
      'ibuprofeno',
      'acetaminofen',
      'paracetamol',
      'viagra',
      'sildenafil',
      'tadalafil',
      'cialis',
      'esteroide',
      'esteroides',
      'anabolico',
      'anabolicos',
      'receta medica',
      'psicotropico',
      'psicotropicos',
      'clonazepam',
      'alprazolam',
      'diazepam',
      'tramadol',
      'morfina',
      'ozempic',
      'insulina',
      'jeringa',
      'jeringas',
      'vacuna',
      'vacunas',
      'pastillas para',
    ],
  },
  {
    categoryLabel: 'Servicios inmorales, sexuales o contenido para adultos',
    keywords: [
      'servicio sexual',
      'servicios sexuales',
      'escort',
      'escorts',
      'acompanante sexual',
      'prepago',
      'prostitucion',
      'prostituta',
      'masaje erotico',
      'masajes eroticos',
      'final feliz',
      'pornografia',
      'porno',
      'xxx',
      'contenido adulto',
      'contenido para adultos',
      'onlyfans',
      'stripper',
      'striptease',
      'juguete sexual',
      'juguetes sexuales',
      'sex shop',
      'sexshop',
      'erotico',
      'erotica',
      'sexting',
      'dama de compania',
      'damas de compania',
      'servicio inmoral',
      'servicios inmorales',
    ],
  },
  {
    categoryLabel: 'Artículos ilegales, falsificados o peligrosos',
    keywords: [
      'documentos falsos',
      'cedula falsa',
      'licencia falsa',
      'billetes falsos',
      'dinero falso',
      'tarjetas clonadas',
      'skimmer',
      'cuenta robada',
      'cuentas robadas',
      'fauna silvestre',
      'animal protegido',
      'animales protegidos',
      'marfil',
      'veneno',
      'articulos robados',
      'mercancia robada',
    ],
  },
];

function normalizeModerationText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface ModerationCheckResult {
  allowed: boolean;
  categoryLabel?: string;
  matchedTerm?: string;
  message?: string;
}

export function checkProhibitedContent(
  fields: Array<string | string[] | undefined | null>
): ModerationCheckResult {
  const parts: string[] = [];
  for (const field of fields) {
    if (!field) continue;
    if (Array.isArray(field)) {
      parts.push(...field.filter(Boolean));
    } else if (typeof field === 'string') {
      parts.push(field);
    }
  }

  let normalized = normalizeModerationText(parts.join(' '));
  if (!normalized) return { allowed: true };

  // Strip benign exemptions like "sin alcohol" or "libre de alcohol" before scanning
  for (const safePhrase of SAFE_EXEMPTIONS) {
    const cleanSafe = normalizeModerationText(safePhrase);
    if (cleanSafe) {
      normalized = normalized.replace(
        new RegExp(`(?:^|\\s)${escapeRegExp(cleanSafe)}(?:$|\\s)`, 'g'),
        ' '
      );
    }
  }

  for (const group of PROHIBITED_RULE_GROUPS) {
    for (const kw of group.keywords) {
      const cleanKw = normalizeModerationText(kw);
      if (!cleanKw) continue;
      const pattern = new RegExp(`(?:^|\\s)${escapeRegExp(cleanKw)}(?:$|\\s)`, 'i');
      if (pattern.test(normalized)) {
        return {
          allowed: false,
          categoryLabel: group.categoryLabel,
          matchedTerm: kw,
          message: `Publicación bloqueada por política de Kora Mercado: no se permite vender ni promocionar ${group.categoryLabel.toLowerCase()} ("${kw}").`,
        };
      }
    }
  }

  return { allowed: true };
}
