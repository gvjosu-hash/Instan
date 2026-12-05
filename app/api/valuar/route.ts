import type { EventoValuacion } from "@/lib/tipos";
import { ErrorValuacion } from "@/lib/servidor/errores";
import { ejecutarValuacion } from "@/lib/servidor/pipeline";
import type { ImagenEntrada } from "@/lib/servidor/proveedor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MIME_PERMITIDOS = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FOTOS = 5;
const MAX_BYTES_FOTO = 3 * 1024 * 1024; // base64 por foto
const MAX_BYTES_TOTAL = 4 * 1024 * 1024; // bajo el límite de 4.5 MB de Vercel
const MAX_NOTA = 300;

function errorJSON(mensaje: string, codigo: number) {
  return Response.json({ error: mensaje }, { status: codigo });
}

function decodificar(dataUrl: unknown): ImagenEntrada | string {
  if (typeof dataUrl !== "string") return "Imagen inválida.";
  const m = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!m) return "Cada imagen debe enviarse como data URL en base64.";
  if (!MIME_PERMITIDOS.has(m[1])) return "Formato no soportado. Usa JPG, PNG o WEBP.";
  const base64 = m[2].replace(/\s/g, "");
  if (base64.length > MAX_BYTES_FOTO) return "Una de las imágenes es demasiado grande.";
  return { base64, mimeType: m[1] as ImagenEntrada["mimeType"] };
}

/**
 * POST /api/valuar
 * Body JSON: { imagenes: ["data:image/jpeg;base64,...", ...] (1 a 5), nota?: string }
 *            (también acepta { imagen: "data:..." } por compatibilidad)
 * Respuesta: stream NDJSON de EventoValuacion (progreso → resultado | error).
 */
export async function POST(req: Request) {
  let cuerpo: { imagen?: unknown; imagenes?: unknown; nota?: unknown };
  try {
    cuerpo = await req.json();
  } catch {
    return errorJSON("El cuerpo de la solicitud debe ser JSON.", 400);
  }

  const crudas = Array.isArray(cuerpo.imagenes) ? cuerpo.imagenes : cuerpo.imagen !== undefined ? [cuerpo.imagen] : [];
  if (crudas.length === 0) return errorJSON("Falta al menos una imagen.", 400);
  if (crudas.length > MAX_FOTOS) return errorJSON(`Máximo ${MAX_FOTOS} fotos por valuación.`, 400);

  const imagenes: ImagenEntrada[] = [];
  for (const c of crudas) {
    const r = decodificar(c);
    if (typeof r === "string") return errorJSON(r, r.startsWith("Formato") ? 415 : r.includes("grande") ? 413 : 400);
    imagenes.push(r);
  }
  if (imagenes.reduce((t, i) => t + i.base64.length, 0) > MAX_BYTES_TOTAL) {
    return errorJSON("Las fotos juntas pesan demasiado. Quita alguna e intenta de nuevo.", 413);
  }

  const nota = typeof cuerpo.nota === "string" ? cuerpo.nota.trim().slice(0, MAX_NOTA) : "";

  const codificador = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controlador) {
      const enviar = (e: EventoValuacion) => controlador.enqueue(codificador.encode(JSON.stringify(e) + "\n"));
      try {
        const datos = await ejecutarValuacion({
          imagenes,
          nota,
          alProgresar: (paso, detalle) => enviar({ tipo: "progreso", paso, detalle }),
        });
        enviar({ tipo: "resultado", datos });
      } catch (e) {
        const err =
          e instanceof ErrorValuacion ? e : new ErrorValuacion("Ocurrió un error inesperado al valuar el artículo.", 500);
        if (!(e instanceof ErrorValuacion)) console.error("[api/valuar]", e);
        enviar({ tipo: "error", mensaje: err.message, codigo: err.codigo });
      } finally {
        controlador.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
