import type { EventoValuacion } from "@/lib/tipos";
import { ErrorValuacion } from "@/lib/servidor/errores";
import { ejecutarValuacion } from "@/lib/servidor/pipeline";
import type { ImagenEntrada } from "@/lib/servidor/proveedor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MIME_PERMITIDOS = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES_BASE64 = 8 * 1024 * 1024; // ~6 MB de imagen
const MAX_NOTA = 300;

function errorJSON(mensaje: string, codigo: number) {
  return Response.json({ error: mensaje }, { status: codigo });
}

/**
 * POST /api/valuar
 * Body JSON: { imagen: "data:image/jpeg;base64,...", nota?: string }
 * Respuesta: stream NDJSON de EventoValuacion (progreso → resultado | error).
 */
export async function POST(req: Request) {
  let cuerpo: { imagen?: unknown; nota?: unknown };
  try {
    cuerpo = await req.json();
  } catch {
    return errorJSON("El cuerpo de la solicitud debe ser JSON.", 400);
  }

  if (typeof cuerpo.imagen !== "string") return errorJSON("Falta la imagen.", 400);
  const coincidencia = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(cuerpo.imagen);
  if (!coincidencia) return errorJSON("La imagen debe enviarse como data URL en base64.", 400);
  const [, mime, base64Crudo] = coincidencia;
  if (!MIME_PERMITIDOS.has(mime)) return errorJSON("Formato no soportado. Usa JPG, PNG o WEBP.", 415);
  const base64 = base64Crudo.replace(/\s/g, "");
  if (base64.length > MAX_BYTES_BASE64) return errorJSON("La imagen es demasiado grande (máx. 6 MB).", 413);

  const nota = typeof cuerpo.nota === "string" ? cuerpo.nota.trim().slice(0, MAX_NOTA) : "";
  const imagen: ImagenEntrada = { base64, mimeType: mime as ImagenEntrada["mimeType"] };

  const codificador = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controlador) {
      const enviar = (e: EventoValuacion) => controlador.enqueue(codificador.encode(JSON.stringify(e) + "\n"));
      try {
        const datos = await ejecutarValuacion({
          imagen,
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
