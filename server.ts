import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(express.json({ limit: '40mb' }));

// Allowed upload MIME types -> safe file extension mapping
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/webm': '.weba',
};

// Serve uploaded images/videos/audio safely with path confinement
app.get('/uploads/:filename', (req, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!/^[a-zA-Z0-9_\-]+\.(jpg|png|webp|mp4|webm|mov|mp3|wav|ogg|m4a|aac|weba)$/.test(safeName)) {
    return res.status(400).json({ error: 'Nombre de archivo inválido.' });
  }
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return res.status(403).json({ error: 'Acceso denegado.' });
  }
  if (!fs.existsSync(resolved)) {
    return res.status(404).json({ error: 'Archivo no encontrado.' });
  }
  return res.sendFile(resolved);
});

// Upload endpoint for product images, commercial videos, audio tracks, and payment proofs
app.post('/api/uploads', (req, res) => {
  try {
    const { mimeType, base64Data } = req.body ?? {};
    if (typeof mimeType !== 'string' || typeof base64Data !== 'string') {
      return res.status(400).json({ error: 'Se requiere mimeType y base64Data.' });
    }
    const baseMime = mimeType.split(';')[0].trim().toLowerCase();
    const ext = ALLOWED_MIME_EXT[baseMime];
    if (!ext) {
      return res.status(400).json({
        error: 'Formato de archivo no permitido. Usa JPG, PNG, WEBP, MP4, WEBM, MP3, WAV, M4A, AAC u OGG.',
      });
    }

    const cleanedBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanedBase64, 'base64');
    const maxBytes = baseMime.startsWith('video/')
      ? 25 * 1024 * 1024
      : baseMime.startsWith('audio/')
      ? 12 * 1024 * 1024
      : 8 * 1024 * 1024;
    if (buffer.length === 0 || buffer.length > maxBytes) {
      return res.status(400).json({ error: 'El archivo excede el tamaño máximo permitido.' });
    }

    const filename = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(403).json({ error: 'Ruta de destino inválida.' });
    }

    fs.writeFileSync(targetPath, buffer);
    return res.json({ url: `/uploads/${filename}` });
  } catch (err) {
    console.error('Upload error:', err);
    return res.status(500).json({ error: 'No se pudo guardar el archivo.' });
  }
});

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Buyer AI Sales Assistant (grounded strictly in real catalog data)
app.post('/api/ai/assistant', async (req, res) => {
  try {
    const { message, history = [], catalogSnapshot = [], currency = 'CRC', exchangeRate = 515 } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'El mensaje es obligatorio.' });
    }

    const ai = createGeminiClient();
    const safeCatalog = Array.isArray(catalogSnapshot) ? catalogSnapshot.slice(0, 60) : [];
    const safeHistory = Array.isArray(history) ? history.slice(-8) : [];

    const systemInstruction = [
      'Eres el asistente comercial de Kora Mercado (Costa Rica).',
      'REGLA CRÍTICA DE VERACIDAD: Consulta exclusivamente el catálogo real proporcionado en el contexto JSON.',
      'NUNCA inventes precios, existencias, descuentos, marcas ni características que no aparezcan en el catálogo real.',
      'Si un producto está agotado (stock <= 0), indícalo claramente y sugiere alternativas con stock disponible.',
      `Moneda activa del cliente: ${currency} (tipo de cambio referencia: 1 USD = ₡${exchangeRate}).`,
      'Responde siempre en español natural, directo y útil. Máximo 3 párrafos cortos.',
      'Devuelve JSON válido con: reply (texto), recommendedProductIds (array de IDs exactos del catálogo recomendado, máximo 4), y comparisonSummary (breve comparación si el cliente pidió comparar, o cadena vacía).',
    ].join(' ');

    const contents = [
      ...safeHistory.map((h: { role?: string; text?: string }) => ({
        role: h.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(h.text ?? '').slice(0, 800) }],
      })),
      {
        role: 'user',
        parts: [
          {
            text: `Catálogo actual en tiempo real:\n${JSON.stringify(safeCatalog)}\n\nConsulta del cliente: ${message.trim().slice(0, 1000)}`,
          },
        ],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            recommendedProductIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            comparisonSummary: { type: Type.STRING },
          },
          required: ['reply', 'recommendedProductIds', 'comparisonSummary'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('AI Assistant error:', err);
    const msg = err instanceof Error ? err.message : 'Error al consultar el asistente de ventas.';
    return res.status(500).json({ error: msg });
  }
});

// Seller AI Assistant (copywriting, tags, promo proposals, analytics interpretation)
app.post('/api/ai/seller-copy', async (req, res) => {
  try {
    const { mode, payload } = req.body ?? {};
    const ai = createGeminiClient();

    if (mode === 'product_copy') {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Genera ficha comercial profesional en español de Costa Rica para este producto: ${JSON.stringify(payload ?? {})}`,
        config: {
          systemInstruction:
            'Eres un redactor comercial experto para tiendas online de Costa Rica. No inventes especificaciones técnicas no mencionadas; enfócate en claridad, beneficios reales y SEO local.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: { type: Type.STRING },
              shortDescription: { type: Type.STRING },
              description: { type: Type.STRING },
              suggestedCategory: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['suggestedTitle', 'shortDescription', 'description', 'suggestedCategory', 'tags'],
          },
        },
      });
      return res.json(JSON.parse((response.text ?? '{}').trim()));
    }

    if (mode === 'analytics_promo') {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analiza estas métricas y productos reales de la tienda y sugiere promociones concretas: ${JSON.stringify(payload ?? {})}`,
        config: {
          systemInstruction:
            'Eres un asesor de crecimiento comercial. Basa tus recomendaciones estrictamente en los números reales recibidos; si aún no hay ventas, sugiere acciones prácticas de lanzamiento.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              promoIdeas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    couponSuggestion: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  },
                  required: ['title', 'couponSuggestion', 'rationale'],
                },
              },
            },
            required: ['summary', 'promoIdeas'],
          },
        },
      });
      return res.json(JSON.parse((response.text ?? '{}').trim()));
    }

    return res.status(400).json({ error: 'Modo de asistente no soportado.' });
  } catch (err: unknown) {
    console.error('Seller AI error:', err);
    const msg = err instanceof Error ? err.message : 'Error en asistente de vendedor.';
    return res.status(500).json({ error: msg });
  }
});

// Product Photography Studio AI Critique
app.post('/api/ai/photo-analyze', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', productName = '' } = req.body ?? {};
    if (typeof imageBase64 !== 'string' || !imageBase64) {
      return res.status(400).json({ error: 'Se requiere una imagen para analizar.' });
    }
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const ai = createGeminiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: String(mimeType),
              data: cleanBase64,
            },
          },
          {
            text: `Analiza esta fotografía comercial del producto "${String(productName).slice(0, 120)}". Sugiere ajustes exactos de brillo (-30 a +30), contraste (-30 a +30), saturación (-30 a +30), calidez (-20 a +20) y recomendaciones prácticas para mejorar su presentación en catálogo manteniendo el producto 100% fiel y reconocible.`,
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            feedback: { type: Type.STRING },
            recommendedBrightness: { type: Type.INTEGER },
            recommendedContrast: { type: Type.INTEGER },
            recommendedSaturation: { type: Type.INTEGER },
            recommendedWarmth: { type: Type.INTEGER },
            suggestedBackdrop: { type: Type.STRING },
          },
          required: [
            'feedback',
            'recommendedBrightness',
            'recommendedContrast',
            'recommendedSaturation',
            'recommendedWarmth',
            'suggestedBackdrop',
          ],
        },
      },
    });
    return res.json(JSON.parse((response.text ?? '{}').trim()));
  } catch (err: unknown) {
    console.error('Photo analyze error:', err);
    const msg = err instanceof Error ? err.message : 'Error al analizar la fotografía.';
    return res.status(500).json({ error: msg });
  }
});

// Conversational AI Store & Product Builder (step-by-step Q&A + niche improvement tips)
app.post('/api/ai/creator-chat', async (req, res) => {
  try {
    const {
      flow = 'store',
      history = [],
      userMessage = '',
      draft = {},
      storeContext = null,
      uploadedImagesCount = 0,
    } = req.body ?? {};

    if (flow !== 'store' && flow !== 'product') {
      return res.status(400).json({ error: 'Flujo de creación inválido.' });
    }
    if (typeof userMessage !== 'string' || !userMessage.trim()) {
      return res.status(400).json({ error: 'El mensaje es obligatorio.' });
    }

    const ai = createGeminiClient();
    const safeHistory = Array.isArray(history) ? history.slice(-14) : [];

    const policyRule =
      'POLÍTICA ESTRICTA DE ARTÍCULOS PROHIBIDOS: En Kora Mercado está prohibido vender armas, municiones, explosivos, drogas, estupefacientes, tabaco/vapes, alcohol/licores, medicamentos con receta o fármacos controlados, servicios sexuales/inmorales o productos robados/ilegales. Si el usuario intenta crear una tienda o producto de estas categorías, pon blockedByPolicy=true, readyToSave=false, explícale amablemente que no está permitido y sugiere alternativas legales.';

    const storeInstruction = [
      'Eres el asesor comercial conversacional de Kora Mercado en Costa Rica, ayudando a un emprendedor a CREAR SU TIENDA paso a paso mediante una conversación amigable.',
      policyRule,
      'REGLA DE ORO DE CONVERSACIÓN: Haz UNA SOLA PREGUNTA a la vez. Espera la respuesta del usuario antes de hacer la siguiente. Nunca hagas listas de 3 o 4 preguntas juntas.',
      'En cada turno: (1) responde con calidez a lo que acaba de decir, (2) aporta en "nicheTip" una recomendación práctica y concreta para mejorar su nicho en Costa Rica (por ejemplo: cómo diferenciarse, qué combos o formatos funcionan mejor, cómo generar confianza o atraer clientes), y (3) haz la siguiente pregunta pendiente.',
      'Orden natural de preguntas (salta las que ya estén respondidas en draft):',
      '1) Giro o nicho principal: qué productos o servicios quiere vender (nicheCategory). Si ya lo mencionó, pasa directo al siguiente paso.',
      '2) Nombre de la tienda (name): si aún no tiene nombre, proponle 3 nombres creativos y memorables en quickReplies basados en su nicho.',
      '3) Ubicación y entregas: en qué zona o provincia está y si ofrece envíos a domicilio (physicalAddress, deliveryEnabled).',
      '4) Contacto y pagos: número de WhatsApp / SINPE Móvil y nombre del titular (whatsapp, sinpePhone, sinpeName).',
      '5) Cierre: redacta automáticamente una descripción comercial atractiva (description) y elige un color hexadecimal adecuado para su marca en accentColor (solo entre: #0F766E, #115E59, #B45309, #0369A1, #4338CA, #9F1239, #18181B).',
      'Cuando tengas al menos name, nicheCategory, whatsapp y description listos (o el usuario confirme que ya quiere crearla), pon readyToSave=true, progressPercent=100, felicítalo brevemente y dile que puede pulsar "Crear tienda ahora".',
      'Devuelve SIEMPRE todas las claves del esquema JSON: usa "" para textos aún desconocidos y -1 para price/salePrice/stock en este flujo.',
    ].join(' ');

    const productInstruction = [
      'Eres el asesor comercial conversacional de Kora Mercado en Costa Rica, ayudando a un vendedor a PUBLICAR UN PRODUCTO O SERVICIO paso a paso mediante conversación.',
      policyRule,
      'REGLA DE ORO DE CONVERSACIÓN: Haz UNA SOLA PREGUNTA a la vez. Nunca acumules varias preguntas en el mismo mensaje.',
      'En cada turno: (1) confirma lo que entendiste, (2) brinda en "nicheTip" un consejo específico para vender mejor ese tipo de producto en su nicho (por ejemplo: qué destacar en la ficha, idea de oferta o combo, fotografía, o cómo responder dudas frecuentes), y (3) haz la siguiente pregunta que falta.',
      `Contexto de la tienda: ${JSON.stringify(storeContext ?? {})}. Fotos subidas actualmente por el usuario: ${Number(uploadedImagesCount) || 0}.`,
      'Orden natural de preguntas (salta los datos ya presentes en draft):',
      '1) Qué artículo o servicio quiere publicar y si es nuevo, usado o servicio (name, condition debe ser exactamente "nuevo", "usado" o "servicio", y category).',
      '2) Características principales, talla/presentación/beneficios o marca (brand, shortDescription y redacción comercial persuasiva en description).',
      '3) Precio en colones (price en número entero/decimal sin símbolos), si tiene precio de oferta opcional (salePrice, o 0 si no aplica) y cuántas unidades o cupos tiene disponibles (stock).',
      '4) Foto real: si uploadedImagesCount === 0, pon requestPhotoUpload=true y pídele amablemente que toque el botón de subir foto aquí mismo en el chat para que la publicación se vea profesional.',
      'Cuando tengas name, condition, category, description, price >= 0 y stock >= 0, pon readyToSave=true (si aún falta foto, recuérdale subirla pero deja el resumen listo; si ya tiene foto, progressPercent=100).',
      'Devuelve SIEMPRE todas las claves del esquema JSON: usa "" para textos aún desconocidos y -1 para números aún no proporcionados por el usuario.',
    ].join(' ');

    const contents = [
      ...safeHistory.map((h: { role?: string; text?: string }) => ({
        role: h.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(h.text ?? '').slice(0, 1000) }],
      })),
      {
        role: 'user',
        parts: [
          {
            text: `Estado actual del borrador:\n${JSON.stringify(draft)}\n\nMensaje del vendedor:\n${userMessage.trim().slice(0, 1200)}`,
          },
        ],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: flow === 'store' ? storeInstruction : productInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            nicheTip: { type: Type.STRING },
            quickReplies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            updatedDraft: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                nicheCategory: { type: Type.STRING },
                description: { type: Type.STRING },
                whatsapp: { type: Type.STRING },
                physicalAddress: { type: Type.STRING },
                sinpePhone: { type: Type.STRING },
                sinpeName: { type: Type.STRING },
                deliveryEnabled: { type: Type.BOOLEAN },
                accentColor: { type: Type.STRING },
                condition: { type: Type.STRING },
                category: { type: Type.STRING },
                brand: { type: Type.STRING },
                shortDescription: { type: Type.STRING },
                price: { type: Type.NUMBER },
                salePrice: { type: Type.NUMBER },
                stock: { type: Type.NUMBER },
              },
              required: [
                'name',
                'nicheCategory',
                'description',
                'whatsapp',
                'physicalAddress',
                'sinpePhone',
                'sinpeName',
                'deliveryEnabled',
                'accentColor',
                'condition',
                'category',
                'brand',
                'shortDescription',
                'price',
                'salePrice',
                'stock',
              ],
            },
            currentStepLabel: { type: Type.STRING },
            progressPercent: { type: Type.INTEGER },
            requestPhotoUpload: { type: Type.BOOLEAN },
            readyToSave: { type: Type.BOOLEAN },
            blockedByPolicy: { type: Type.BOOLEAN },
          },
          required: [
            'reply',
            'nicheTip',
            'quickReplies',
            'updatedDraft',
            'currentStepLabel',
            'progressPercent',
            'requestPhotoUpload',
            'readyToSave',
            'blockedByPolicy',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('Creator chat AI error:', err);
    const msg = err instanceof Error ? err.message : 'No se pudo procesar la conversación con la IA.';
    return res.status(500).json({ error: msg });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kora Mercado server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
