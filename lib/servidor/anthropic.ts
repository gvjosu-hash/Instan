import "server-only";
import Anthropic from "@anthropic-ai/sdk";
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

type Mensaje = Anthropic.Beta.Messages.BetaMessage;

/** Reintenta automáticamente con otro modelo si el principal declina la solicitud. */
const OPCIONES_FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
  fallbacks: "default" as const,
};

function traducirError(e: unknown): never {
  if (e instanceof ErrorValuacion) throw e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
    throw new ErrorValuacion("Anthropic rechazó la llave. Verifica ANTHROPIC_API_KEY.", 502);
  if (e instanceof Anthropic.NotFoundError)
    throw new ErrorValuacion("El modelo configurado en ANTHROPIC_MODEL no existe o no está disponible para tu cuenta.", 502);
  if (e instanceof Anthropic.RateLimitError)
    throw new ErrorValuacion("Claude: límite de uso alcanzado. Espera un momento e intenta de nuevo.", 429);
  if (e instanceof Anthropic.BadRequestError)
    throw new ErrorValuacion(`Claude rechazó la solicitud: ${e.message}`, 502);
  if (e instanceof Anthropic.APIConnectionError)
    throw new ErrorValuacion("No se pudo conectar con Anthropic. Revisa tu conexión a internet.", 502);
  if (e instanceof Anthropic.APIError) throw new ErrorValuacion(`Anthropic respondió con error ${e.status}.`, 502);
  throw new ErrorValuacion(`Error inesperado con Claude: ${(e as Error)?.message ?? "desconocido"}`, 502);
}

function verificarParada(m: Mensaje) {
  if (m.stop_reason === "refusal") {
    throw new ErrorValuacion("Claude declinó analizar esta solicitud. Intenta con otra foto.", 422);
  }
}

function textoFinal(m: Mensaje): string {
  return m.content
    .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

export function crearProveedorAnthropic(apiKey: string, modelo: string): ProveedorIA {
  const client = new Anthropic({ apiKey, maxRetries: 2 });

  return {
    async identificar(imagenes: ImagenEntrada[], nota: string): Promise<Identificacion> {
      try {
        const m = await client.beta.messages.create({
          model: modelo,
          max_tokens: 4000,
          ...OPCIONES_FALLBACK,
          output_config: {
            effort: "low",
            format: { type: "json_schema", schema: ESQUEMA_IDENTIFICACION as unknown as Record<string, unknown> },
          },
          messages: [
            {
              role: "user",
              content: [
                ...imagenes.map((img) => ({
                  type: "image" as const,
                  source: { type: "base64" as const, media_type: img.mimeType, data: img.base64 },
                })),
                { type: "text", text: promptIdentificacion(nota, imagenes.length) },
              ],
            },
          ],
        });
        verificarParada(m);
        return validar(IdentificacionZ, extraerJSON(textoFinal(m)), "identificación");
      } catch (e) {
        traducirError(e);
      }
    },

    async buscar(ident: Identificacion, consultas: string[], nota: string): Promise<Evidencia> {
      try {
        const mensajes: Anthropic.Beta.Messages.BetaMessageParam[] = [
          { role: "user", content: promptBusqueda(ident, consultas, nota) },
        ];
        const resultados = new Map<string, ResultadoWeb>();
        const extractos = new Map<string, string[]>();
        const consultasReales: string[] = [];
        let resumen = "";

        // Un turno largo con herramientas del servidor puede pausarse (pause_turn); lo reanudamos.
        for (let vuelta = 0; vuelta < 4; vuelta++) {
          const m = await client.beta.messages.create({
            model: modelo,
            max_tokens: 16000,
            ...OPCIONES_FALLBACK,
            output_config: { effort: "medium" },
            tools: [
              {
                type: "web_search_20260209",
                name: "web_search",
                max_uses: 6,
                user_location: { type: "approximate", country: "MX", timezone: "America/Mexico_City" },
              },
            ],
            messages: mensajes,
          });
          verificarParada(m);

          for (const bloque of m.content) {
            if (bloque.type === "server_tool_use" && bloque.name === "web_search") {
              const q = (bloque.input as { query?: string })?.query;
              if (q) consultasReales.push(q);
            }
            if (bloque.type === "web_search_tool_result" && Array.isArray(bloque.content)) {
              for (const r of bloque.content) {
                if (!resultados.has(r.url)) {
                  resultados.set(r.url, {
                    titulo: r.title,
                    url: r.url,
                    contenido: r.page_age ? `Publicado/actualizado: ${r.page_age}.` : "",
                  });
                }
              }
            }
            if (bloque.type === "text") {
              resumen += bloque.text;
              for (const cita of bloque.citations ?? []) {
                if (cita.type === "web_search_result_location") {
                  const lista = extractos.get(cita.url) ?? [];
                  if (!lista.includes(cita.cited_text)) lista.push(cita.cited_text);
                  extractos.set(cita.url, lista);
                }
              }
            }
          }

          if (m.stop_reason !== "pause_turn") break;
          mensajes.push({ role: "assistant", content: m.content as Anthropic.Beta.Messages.BetaContentBlockParam[] });
        }

        for (const [url, citas] of extractos) {
          const r = resultados.get(url);
          if (r) r.contenido = `${r.contenido} ${citas.join(" … ")}`.trim().slice(0, 900);
        }

        return {
          resultados: [...resultados.values()],
          resumen: resumen.trim() || undefined,
          consultas: consultasReales.length ? consultasReales : consultas,
        };
      } catch (e) {
        traducirError(e);
      }
    },

    async valuar(ident, evidencia, nota) {
      try {
        const m = await client.beta.messages.create({
          model: modelo,
          max_tokens: 8000,
          ...OPCIONES_FALLBACK,
          output_config: {
            effort: "medium",
            format: { type: "json_schema", schema: ESQUEMA_VALUACION as unknown as Record<string, unknown> },
          },
          messages: [{ role: "user", content: promptValuacion(ident, evidencia, nota) }],
        });
        verificarParada(m);
        return validar(BorradorValuacionZ, extraerJSON(textoFinal(m)), "valuación");
      } catch (e) {
        traducirError(e);
      }
    },

    async estimar(ident, nota) {
      try {
        const m = await client.beta.messages.create({
          model: modelo,
          max_tokens: 8000,
          ...OPCIONES_FALLBACK,
          output_config: {
            effort: "medium",
            format: { type: "json_schema", schema: ESQUEMA_VALUACION as unknown as Record<string, unknown> },
          },
          messages: [{ role: "user", content: promptEstimacion(ident, nota) }],
        });
        verificarParada(m);
        return validar(BorradorValuacionZ, extraerJSON(textoFinal(m)), "estimación");
      } catch (e) {
        traducirError(e);
      }
    },
  };
}
