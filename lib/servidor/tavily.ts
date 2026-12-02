import "server-only";
import type { Evidencia, ResultadoWeb } from "@/lib/tipos";
import { ErrorValuacion } from "./errores";

const URL_TAVILY = "https://api.tavily.com/search";

/** Marketplaces y tiendas relevantes para el mercado mexicano. */
const DOMINIOS_MX = [
  "mercadolibre.com.mx",
  "articulo.mercadolibre.com.mx",
  "amazon.com.mx",
  "facebook.com",
  "liverpool.com.mx",
  "walmart.com.mx",
  "coppel.com",
  "elektra.mx",
  "sears.com.mx",
  "bestbuy.com.mx",
  "segundamano.mx",
  "montepiedad.com.mx",
  "prendamex.com",
  "donde.com.mx",
  "back-market.mx",
];

interface RespuestaTavily {
  query: string;
  results: { title: string; url: string; content: string; score: number }[];
}

async function buscarUna(apiKey: string, query: string, extra: Record<string, unknown>): Promise<RespuestaTavily> {
  const r = await fetch(URL_TAVILY, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      query,
      topic: "general",
      search_depth: "advanced",
      max_results: 8,
      include_answer: false,
      include_images: false,
      ...extra,
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (r.status === 401 || r.status === 403) throw new ErrorValuacion("Tavily rechazó la llave. Verifica TAVILY_API_KEY.", 502);
  if (r.status === 429 || r.status === 432) throw new ErrorValuacion("Tavily: límite de uso alcanzado.", 429);
  if (!r.ok) throw new ErrorValuacion(`Tavily respondió con error ${r.status}.`, 502);
  return (await r.json()) as RespuestaTavily;
}

export async function buscarConTavily(apiKey: string, consultas: string[]): Promise<Evidencia> {
  const [general, marketplaces, usados] = consultas;
  const peticiones = [
    buscarUna(apiKey, general, { country: "mexico" }),
    buscarUna(apiKey, marketplaces ?? general, { include_domains: DOMINIOS_MX }),
    buscarUna(apiKey, usados ?? general, { country: "mexico" }),
  ];

  const respuestas = await Promise.allSettled(peticiones);
  const exitosas = respuestas.filter((r): r is PromiseFulfilledResult<RespuestaTavily> => r.status === "fulfilled");
  if (exitosas.length === 0) {
    const primero = respuestas[0];
    if (primero.status === "rejected" && primero.reason instanceof ErrorValuacion) throw primero.reason;
    throw new ErrorValuacion("No se pudo consultar Tavily.", 502);
  }

  const vistos = new Set<string>();
  const resultados: ResultadoWeb[] = [];
  const todos = exitosas.flatMap((r) => r.value.results).sort((a, b) => b.score - a.score);
  for (const item of todos) {
    const clave = item.url.split("#")[0].replace(/\/$/, "");
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    resultados.push({ titulo: item.title, url: item.url, contenido: item.content.replace(/\s+/g, " ").slice(0, 900) });
    if (resultados.length >= 15) break;
  }

  return { resultados, consultas };
}
