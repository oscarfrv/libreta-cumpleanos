import { AppError } from './supabaseClient.js';

const MAX_SIDE = 1200;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_INPUT = 30 * 1024 * 1024;

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Reduce una foto antes de subirla. Redibujarla también elimina sus metadatos,
 * incluida la ubicación GPS que guardan los celulares.
 */
export async function compressImage(file) {
  if (file.size > MAX_INPUT) throw new AppError('Esa foto pesa demasiado. Elige una de menos de 30 MB.');

  let bitmap;
  try {
    bitmap = await decode(file);
  } catch {
    throw new AppError('No pudimos leer esa imagen. Prueba con una foto JPG, PNG o WebP.');
  }

  const width = bitmap.naturalWidth || bitmap.width;
  const height = bitmap.naturalHeight || bitmap.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const paint = canvas.getContext('2d');
  paint.fillStyle = '#FFFDFA'; // Fondo para las imágenes con transparencia
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  for (const quality of [0.78, 0.6, 0.45]) {
    // Safari no codifica WebP: entrega otro formato y entonces se usa JPEG.
    let blob = await toBlob(canvas, 'image/webp', quality);
    if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality);
    if (blob && blob.size <= MAX_BYTES) return { blob, extension: blob.type === 'image/webp' ? 'webp' : 'jpg' };
  }
  throw new AppError('No pudimos reducir esa foto. Prueba con otra.');
}

async function decode(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* algunos navegadores no aceptan la opción o el formato */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
