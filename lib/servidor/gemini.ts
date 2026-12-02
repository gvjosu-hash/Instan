import "server-only";
import { ApiError, GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import type { Evidencia, Identificacion, ResultadoWeb } from "@/lib/tipos";
import { ErrorValuacion } from "./errores";
import { BorradorValuacionZ, IdentificacionZ, extraerJSON, validar } from "./json";
import {
  ESQUEMA_IDENTIFICACION,
  ESQUEMA_VALUACION,
  promptBusqueda,
  promptIdentificacion,
  promptValuacion,
} from "./prompts";
import type { ImagenEntrada, ProveedorIA } from "./proveedor";

function traducirError(e: unknown): never {
  if (e instanceof ErrorValuacion) throw e;
  if (e instanceof ApiError) {
    if (e.status === 429) throw new ErrorValuacion("Gemini: límite de uso alcanzado. Espera un momento e intenta de nuevo.", 429);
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

export function crearProveedorGemini(apiKey: string, modelo: string): ProveedorIA {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async identificar(imagen: ImagenEntrada, nota: string): Promise<Identificacion> {
      try {
        const r = await ai.models.generateContent({
          model: modelo,
          contents: [
            {
              role: "user",
              parts: [{ inlineData: { mimeType: imagen.mimeType, data: imagen.base64 } }, { text: promptIdentificacion(nota) }],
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
        const r = await ai.models.generateContent({
          model: modelo,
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
        traducirError(e);
      }
    },

    async valuar(ident, evidencia, nota) {
      try {
        const r = await ai.models.generateContent({
          model: modelo,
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
  };
}
