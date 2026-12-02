import "server-only";
import type { EstadoServicio, ProveedorBusqueda, ProveedorVision } from "@/lib/tipos";
import { ErrorValuacion } from "./errores";

export interface Config {
  vision: ProveedorVision;
  modelo: string;
  busqueda: ProveedorBusqueda;
  geminiKey?: string;
  anthropicKey?: string;
  tavilyKey?: string;
}

const limpio = (v: string | undefined | null) => (v && v.trim() ? v.trim() : undefined);

export function leerConfig(): { config: Config | null; estado: EstadoServicio } {
  const geminiKey = limpio(process.env.GEMINI_API_KEY);
  const anthropicKey = limpio(process.env.ANTHROPIC_API_KEY);
  const tavilyKey = limpio(process.env.TAVILY_API_KEY);
  const preferida = limpio(process.env.VISION_PROVIDER)?.toLowerCase();
  const busquedaPreferida = limpio(process.env.SEARCH_PROVIDER)?.toLowerCase();

  let vision: ProveedorVision | null = null;
  if (preferida === "anthropic" && anthropicKey) vision = "anthropic";
  else if (preferida === "gemini" && geminiKey) vision = "gemini";
  else if (geminiKey) vision = "gemini";
  else if (anthropicKey) vision = "anthropic";

  const faltantes: string[] = [];
  if (!vision) faltantes.push("GEMINI_API_KEY o ANTHROPIC_API_KEY");

  const modelo =
    vision === "gemini"
      ? limpio(process.env.GEMINI_MODEL) ?? "gemini-3.5-flash"
      : vision === "anthropic"
        ? limpio(process.env.ANTHROPIC_MODEL) ?? "claude-opus-5-5"
        : null;

  const nativa: ProveedorBusqueda | null =
    vision === "gemini" ? "google-search-grounding" : vision === "anthropic" ? "claude-web-search" : null;
  const busqueda: ProveedorBusqueda | null = busquedaPreferida === "nativa" ? nativa : tavilyKey ? "tavily" : nativa;

  const estado: EstadoServicio = { listo: Boolean(vision && busqueda), vision, modelo, busqueda, faltantes };
  if (!vision || !busqueda || !modelo) return { config: null, estado };

  return { config: { vision, modelo, busqueda, geminiKey, anthropicKey, tavilyKey }, estado };
}

export function obtenerConfig(): Config {
  const { config, estado } = leerConfig();
  if (!config) {
    throw new ErrorValuacion(
      `Falta la llave de la IA (${estado.faltantes.join(", ")}). En tu PC ejecuta \"npm run configurar\" dentro de la carpeta del proyecto y luego reinicia el servidor.`,
      503,
    );
  }
  return config;
}
