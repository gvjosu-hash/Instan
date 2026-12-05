import "server-only";
import { ApiError, GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import type { Evidencia, Identificacion, ResultadoWeb } from "@/lib/tipos";
import { ErrorValuacion } from "./errores";
import { BorradorValuacionZ, IdentificacionZ, extraerJSON, validar } from "./json";
import {
  ESQUEMA_IDENTIFICACION,
  ESQUEMA_VALUACION,
  promptBusqueda,
  promptEstimacion,
  promptIdentificacion,
  promptValuacion,
} from "./prompts";
import type { ImagenEntrada, ProveedorIA } from "./proveedor";

function traducirError(e: unknown): never {
  if (e instanceof ErrorValuacion) throw e;
  if (e instanceof ApiError) {
    if (e.status === 429) throw new ErrorValuacion("Gemini: límite de uso alcanzado. Espera un momento e intenta de nuevo.", 429);
    if (e.status === 503 || e.status === 500 || e.status === 504)
      throw new ErrorValuacion("Gemini está saturado en este momento. Intenta de nuevo en unos segundos.", 503);
    if (e.status === 404)
      throw new ErrorValuacion("El modelo de Gemini configurado no está disponible para tu llave. Cambia GEMINI_MODEL (ej. gemini-3.5-flash).", 502);
    if (e.status === 400 || e.status === 403)
      throw new ErrorValuacion(`Gemini rechazó la solicitud (${e.status}). Verifica GEMINI_API_KEY y GEMINI_MODEL.`, 502);
    throw new ErrorValuacion(`Gemini respondió con error ${e.status}.`, 502);
  }
  throw new ErrorValuacion(`No se pudo contactar a Gemini: ${(e as Error)?.message ?? "error desconocido"}`, 502);
}

function textoDe(r: GenerateContentResponse): string {
  const motivo = r.candidates?.[0]?.finishReason;
  if (motivo === "SAFETY" || motivo === "PROHIBITED_CONTENT") {
    throw new ErrorValuacion("Gemini bloqueó el análisis de esta imagen por sus políticas de seguridad.", 422);
  }
  const t = r.text;
  if (!t) throw new ErrorValuacion("Gemini no devolvió contenido.", 502);
  return t;
}

/**
 * Modelos de respaldo, en orden, si el configurado no existe para la llave (404)
 * o está saturado (503). Se pueden cambiar con GEMINI_FALLBACK_MODELS.
 */
const RESPALDOS_POR_DEFECTO = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const esTemporal = (e: unknown) => e instanceof ApiError && [429, 500, 503, 504].includes(e.status);

export function crearProveedorGemini(apiKey: string, modeloConfigurado: string): ProveedorIA {
  const ai = new GoogleGenAI({ apiKey });
  const respaldos = (process.env.GEMINI_FALLBACK_MODELS?.split(",") ?? RESPALDOS_POR_DEFECTO).map((m) => m.trim()).filter(Boolean);
  // Lista sin duplicados; el primer modelo que responda se conserva para los siguientes pasos.
  let cadena = [...new Set([modeloConfigurado, ...respaldos])];

  async function generar(params: Omit<Parameters<typeof ai.models.generateContent>[0], "model">) {
    // Se reporta el error más significativo: un 404 de un respaldo no debe ocultar un 429/503 real.
    let ultimoError: unknown;
    const registrar = (e: unknown) => {
      if (!(ultimoError instanceof ApiError) || ultimoError.status === 404) ultimoError = e;
    };
    for (const modelo of cadena) {
      for (let intento = 0; intento < 2; intento++) {
        try {
          const r = await ai.models.generateContent({ ...params, model: modelo });
          if (modelo !== cadena[0]) {
            console.warn(`[gemini] Usando "${modelo}" en lugar de "${cadena[0]}".`);
            cadena = cadena.slice(cadena.indexOf(modelo));
          }
          return r;
        } catch (e) {
          registrar(e);
          if (e instanceof ApiError && e.status === 404) break; // modelo no disponible: siguiente
          if (!esTemporal(e)) throw e; // error real (llave, petición): no tiene caso reintentar
          if (intento === 0) await esperar(1000);
        }
      }
    }
    throw ultimoError;
  }

  return {
    async identificar(imagenes: ImagenEntrada[], nota: string): Promise<Identificacion> {
      try {
        const r = await generar({
          contents: [
            {
              role: "user",
              parts: [
                ...imagenes.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.base64 } })),
                { text: promptIdentificacion(nota, imagenes.length) },
              ],
            },
          ],
          config: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseJsonSchema: ESQUEMA_IDENTIFICACION,
          },
        });
        return validar(IdentificacionZ, extraerJSON(textoDe(r)), "identificación");
      } catch (e) {
        traducirError(e);
      }
    },

    async buscar(ident: Identificacion, consultas: string[], nota: string): Promise<Evidencia> {
      try {
        const r = await generar({
          contents: promptBusqueda(ident, consultas, nota),
          config: { temperature: 0.1, tools: [{ googleSearch: {} }] },
        });

        const meta = r.candidates?.[0]?.groundingMetadata;
        const chunks = meta?.groundingChunks ?? [];
        const extractos = new Map<number, string[]>();
        for (const soporte of meta?.groundingSupports ?? []) {
          const segmento = soporte.segment?.text?.trim();
          if (!segmento) continue;
          for (const idx of soporte.groundingChunkIndices ?? []) {
            const lista = extractos.get(idx) ?? [];
            if (!lista.includes(segmento)) lista.push(segmento);
            extractos.set(idx, lista);
          }
        }

        const resultados: ResultadoWeb[] = [];
        const vistos = new Set<string>();
        chunks.forEach((c, i) => {
          const url = c.web?.uri;
          if (!url || vistos.has(url)) return;
          vistos.add(url);
          resultados.push({
            titulo: c.web?.title ?? c.web?.domain ?? "Resultado de Google",
            url,
            contenido: (extractos.get(i) ?? []).join(" … ").slice(0, 900),
          });
        });

        const consultasReales = meta?.webSearchQueries?.length ? meta.webSearchQueries : consultas;
        return { resultados, resumen: r.text ?? undefined, consultas: consultasReales };
      } catch (e) {
        if (e instanceof ApiError && e.status === 429) {
          throw new ErrorValuacion(
            "Tu llave de Gemini no tiene cuota para Google Search (común en el plan gratuito). Agrega TAVILY_API_KEY en .env.local (Tavily tiene plan gratuito) o activa la facturación en Google AI Studio.",
            429,
          );
        }
        traducirError(e);
      }
    },

    async valuar(ident, evidencia, nota) {
      try {
        const r = await generar({
          contents: promptValuacion(ident, evidencia, nota),
          config: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseJsonSchema: ESQUEMA_VALUACION,
          },
        });
        return validar(BorradorValuacionZ, extraerJSON(textoDe(r)), "valuación");
      } catch (e) {
        traducirError(e);
      }
    },

    async estimar(ident, nota) {
      try {
        const r = await generar({
          contents: promptEstimacion(ident, nota),
          config: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseJsonSchema: ESQUEMA_VALUACION,
          },
        });
        return validar(BorradorValuacionZ, extraerJSON(textoDe(r)), "estimación");
      } catch (e) {
        traducirError(e);
      }
    },
  };
}
