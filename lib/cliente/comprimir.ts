/** Compresión de imágenes en el navegador con Canvas API. */

export const TIPOS_ACEPTADOS = ["image/jpeg", "image/png", "image/webp"];

/** Máximo de fotos por valuación (debe coincidir con el servidor). */
export const MAX_FOTOS = 5;

export interface ImagenComprimida {
  id: string;
  /** data URL JPEG lista para enviar a /api/valuar */
  dataUrl: string;
  /** miniatura pequeña para el historial */
  miniatura: string;
  ancho: number;
  alto: number;
  bytesOriginal: number;
  bytesFinal: number;
}

async function cargar(archivo: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      // Respeta la orientación EXIF de las fotos tomadas con el celular.
      return await createImageBitmap(archivo, { imageOrientation: "from-image" });
    } catch {
      /* algunos navegadores no soportan la opción: usamos <img> */
    }
  }
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dibujar(fuente: CanvasImageSource, ancho: number, alto: number, calidad: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no soporta Canvas.");
  // Fondo blanco para PNG/WEBP con transparencia (JPEG no tiene canal alfa).
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, ancho, alto);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fuente, 0, 0, ancho, alto);
  return canvas.toDataURL("image/jpeg", calidad);
}

function escalar(w: number, h: number, maxAncho: number, maxAlto: number) {
  const f = Math.min(1, maxAncho / w, maxAlto / h);
  return { ancho: Math.max(1, Math.round(w * f)), alto: Math.max(1, Math.round(h * f)) };
}

const bytesDeDataUrl = (d: string) => Math.round(((d.length - d.indexOf(",") - 1) * 3) / 4);

/** Tamaño máximo deseado por foto: así 5 fotos caben en una sola solicitud. */
const OBJETIVO_BYTES = 650 * 1024;

/**
 * Reduce la imagen a un máximo de 1024 px de ancho (y 1600 px de alto para
 * fotos verticales) en JPEG calidad 0.8, y genera una miniatura de 200 px.
 * Si la foto aún pesa demasiado (mucho detalle), baja la calidad gradualmente.
 */
export async function comprimirImagen(
  archivo: File,
  { maxAncho = 1024, maxAlto = 1600, calidad = 0.8 } = {},
): Promise<ImagenComprimida> {
  if (archivo.type && !TIPOS_ACEPTADOS.includes(archivo.type) && !archivo.type.startsWith("image/")) {
    throw new Error("Formato no soportado. Usa JPG, PNG o WEBP.");
  }
  const fuente = await cargar(archivo);
  const w = "naturalWidth" in fuente ? fuente.naturalWidth : fuente.width;
  const h = "naturalHeight" in fuente ? fuente.naturalHeight : fuente.height;

  const { ancho, alto } = escalar(w, h, maxAncho, maxAlto);
  let q = calidad;
  let dataUrl = dibujar(fuente, ancho, alto, q);
  while (bytesDeDataUrl(dataUrl) > OBJETIVO_BYTES && q > 0.55) {
    q = Math.round((q - 0.1) * 100) / 100;
    dataUrl = dibujar(fuente, ancho, alto, q);
  }
  const mini = escalar(w, h, 200, 200);
  const miniatura = dibujar(fuente, mini.ancho, mini.alto, 0.6);
  if ("close" in fuente) fuente.close();

  return { id: crypto.randomUUID(), dataUrl, miniatura, ancho, alto, bytesOriginal: archivo.size, bytesFinal: bytesDeDataUrl(dataUrl) };
}
