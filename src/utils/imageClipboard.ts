const DIRECT_UPLOAD_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_DIRECT_BYTES = 7.5 * 1024 * 1024;
const MAX_DIMENSION = 1800;

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string, crossOrigin?: 'anonymous'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = crossOrigin;
    } else {
      img.referrerPolicy = 'no-referrer';
    }
    const timer = setTimeout(() => {
      reject(new Error('Tiempo de espera agotado al cargar la imagen.'));
    }, 8000);
    img.onload = () => {
      clearTimeout(timer);
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        reject(new Error('El archivo no contiene una imagen válida.'));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error('No se pudo cargar la imagen.'));
    };
    img.src = src;
  });
}

function reencodeBlobViaCanvas(blob: Blob): Promise<{ dataUrl: string; mimeType: string; ext: string }> {
  return new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(blob);
    loadImageElement(objUrl)
      .then((img) => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('No se pudo procesar la imagen en el navegador.');
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        resolve({ dataUrl, mimeType: 'image/jpeg', ext: 'jpg' });
      })
      .catch(reject)
      .finally(() => {
        URL.revokeObjectURL(objUrl);
      });
  });
}

async function postUploadDataUrl(
  filename: string,
  mimeType: string,
  base64Data: string
): Promise<string> {
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, mimeType, base64Data }),
  });
  const data = await res.json();
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Error subiendo la imagen al servidor.');
  }
  return String(data.url);
}

export async function uploadImageFileOrBlob(blob: Blob, filename?: string): Promise<string> {
  const normalizedMime = (blob.type || '').split(';')[0].trim().toLowerCase();
  if (DIRECT_UPLOAD_MIMES.has(normalizedMime) && blob.size > 0 && blob.size <= MAX_DIRECT_BYTES) {
    const dataUrl = await readBlobAsDataUrl(blob);
    const safeName =
      filename && filename.trim()
        ? filename.trim()
        : `foto-${Date.now()}.${normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg'}`;
    return postUploadDataUrl(safeName, normalizedMime, dataUrl);
  }

  const converted = await reencodeBlobViaCanvas(blob);
  const safeName = `foto-${Date.now()}.${converted.ext}`;
  return postUploadDataUrl(safeName, converted.mimeType, converted.dataUrl);
}

export async function uploadDataUrlImage(dataUrl: string): Promise<string> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return uploadImageFileOrBlob(blob, `pegado-${Date.now()}.png`);
}

function isLikelyImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/uploads/')) return true;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return true;
}

export async function resolveAndUploadImageUrl(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Enlace de imagen vacío.');
  }
  if (trimmed.startsWith('/uploads/')) {
    return trimmed;
  }
  if (trimmed.startsWith('data:image/')) {
    return uploadDataUrlImage(trimmed);
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error('Pega una imagen válida o un enlace https:// directo.');
  }

  // Try CORS capture first so the image is saved permanently on our uploads server
  try {
    const img = await loadImageElement(trimmed, 'anonymous');
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      return await postUploadDataUrl(`pegado-${Date.now()}.jpg`, 'image/jpeg', dataUrl);
    }
  } catch {
    // CORS prevented canvas capture — fall back to verifying image loads directly
  }

  await loadImageElement(trimmed);
  if (trimmed.length > 500) {
    throw new Error(
      'Este enlace es demasiado largo para guardarse como URL. Usa "Copiar imagen" (en lugar de copiar enlace) o súbela desde tu dispositivo.'
    );
  }
  return trimmed;
}

function extractImageUrlsFromHtml(html: string): string[] {
  if (!html || !html.includes('<img')) return [];
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const imgs = Array.from(doc.querySelectorAll('img'));
    const urls: string[] = [];
    for (const img of imgs) {
      const src = (img.getAttribute('src') || '').trim();
      if (src && isLikelyImageUrl(src) && !urls.includes(src)) {
        urls.push(src);
      }
    }
    return urls.slice(0, 8);
  } catch {
    return [];
  }
}

export function extractClipboardImageFiles(data: DataTransfer | null): File[] {
  if (!data) return [];
  const files: File[] = [];
  const seen = new Set<string>();

  if (data.items) {
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) {
          const key = `${f.name}:${f.size}:${f.type}`;
          if (!seen.has(key)) {
            seen.add(key);
            files.push(f);
          }
        }
      }
    }
  }

  if (files.length === 0 && data.files) {
    for (let i = 0; i < data.files.length; i++) {
      const f = data.files[i];
      if (f && f.type.startsWith('image/')) {
        files.push(f);
      }
    }
  }

  return files.slice(0, 8);
}

export async function extractImagesFromClipboardData(
  data: DataTransfer | null
): Promise<{ urls: string[]; errors: string[]; hadImageContent: boolean }> {
  if (!data) return { urls: [], errors: [], hadImageContent: false };

  const files = extractClipboardImageFiles(data);
  if (files.length > 0) {
    const urls: string[] = [];
    const errors: string[] = [];
    for (const file of files) {
      try {
        const uploaded = await uploadImageFileOrBlob(file, file.name);
        urls.push(uploaded);
      } catch (err: unknown) {
        errors.push(err instanceof Error ? err.message : 'No se pudo pegar la imagen.');
      }
    }
    return { urls, errors, hadImageContent: true };
  }

  const html = data.getData('text/html');
  const htmlUrls = extractImageUrlsFromHtml(html);
  const plainText = (data.getData('text/plain') || '').trim();
  const candidates = [...htmlUrls];
  if (plainText && isLikelyImageUrl(plainText) && !candidates.includes(plainText)) {
    candidates.push(plainText);
  }

  if (candidates.length === 0) {
    return { urls: [], errors: [], hadImageContent: false };
  }

  const urls: string[] = [];
  const errors: string[] = [];
  for (const candidate of candidates.slice(0, 4)) {
    try {
      const resolved = await resolveAndUploadImageUrl(candidate);
      urls.push(resolved);
    } catch (err: unknown) {
      errors.push(err instanceof Error ? err.message : 'No se pudo cargar la imagen pegada.');
    }
  }
  return { urls, errors, hadImageContent: true };
}

export async function readImagesFromSystemClipboard(): Promise<{
  urls: string[];
  needsManualPaste?: boolean;
  error?: string;
}> {
  const urls: string[] = [];

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.read === 'function') {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType =
          item.types.find((t) => DIRECT_UPLOAD_MIMES.has(t)) ||
          item.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const uploaded = await uploadImageFileOrBlob(blob);
          urls.push(uploaded);
          continue;
        }

        if (item.types.includes('text/html')) {
          const htmlBlob = await item.getType('text/html');
          const htmlText = await htmlBlob.text();
          const htmlUrls = extractImageUrlsFromHtml(htmlText);
          for (const candidate of htmlUrls.slice(0, 4)) {
            try {
              urls.push(await resolveAndUploadImageUrl(candidate));
            } catch {
              // ignore single candidate failure if others succeed
            }
          }
          if (urls.length > 0) continue;
        }

        if (item.types.includes('text/plain')) {
          const textBlob = await item.getType('text/plain');
          const plainText = (await textBlob.text()).trim();
          if (plainText && isLikelyImageUrl(plainText)) {
            urls.push(await resolveAndUploadImageUrl(plainText));
          }
        }
      }

      if (urls.length > 0) {
        return { urls };
      }
      return {
        urls: [],
        error: 'No encontramos ninguna foto en tu portapapeles. Copia una imagen primero y vuelve a intentarlo.',
      };
    } catch (err: unknown) {
      // Permission denied or browser restriction on clipboard.read()
      if (err instanceof Error && !/NotAllowedError|SecurityError|denied/i.test(err.name + ' ' + err.message)) {
        // Still try text fallback below before returning manual paste hint
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text && isLikelyImageUrl(text)) {
        const resolved = await resolveAndUploadImageUrl(text);
        return { urls: [resolved] };
      }
    } catch {
      // Fall through to manual paste guidance
    }
  }

  return { urls: [], needsManualPaste: true };
}
