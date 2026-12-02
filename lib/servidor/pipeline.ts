import "server-only";
import type {
  Evidencia,
  Fuente,
  Identificacion,
  PasoPipeline,
  RespuestaValuacion,
  Valuacion,
} from "@/lib/tipos";
import { crearProveedorAnthropic } from "./anthropic";
import { obtenerConfig } from "./config";
import { ErrorValuacion } from "./errores";
import { crearProveedorGemini } from "./gemini";
import type { BorradorValuacion } from "./json";
import { construirConsultas } from "./prompts";
import type { ImagenEntrada, ProveedorIA } from "./proveedor";
import { buscarConTavily } from "./tavily";

export interface EntradaValuacion {
  imagen: ImagenEntrada;
  nota: string;
  alProgresar?: (paso: PasoPipeline, detalle?: string) => void;
}

function dominioDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Redondea a montos "humanos": decenas bajo $1,000, cincuentas bajo $10,000, centenas arriba. */
function redondear(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  const paso = n < 1000 ? 10 : n < 10000 ? 50 : 100;
  return Math.round(n / paso) * paso;
}

/**
 * Convierte el borrador del modelo en la valuación final y aplica las reglas
 * anti-alucinación: las fuentes sólo pueden ser resultados reales devueltos
 * por el buscador (se referencian por índice y la URL se toma de la evidencia).
 */
export function sanearValuacion(b: BorradorValuacion, evidencia: Evidencia, ident: Identificacion): Valuacion {
  const fuentes: Fuente[] = [];
  const usadas = new Set<number>();
  for (const f of b.fuentes) {
    const idx = f.indice - 1;
    const real = evidencia.resultados[idx];
    if (!real || usadas.has(idx)) continue;
    usadas.add(idx);
    fuentes.push({
      titulo: (f.titulo || real.titulo).slice(0, 140),
      precio_encontrado: f.precio_encontrado > 0 ? Math.round(f.precio_encontrado) : null,
      url: real.url,
      dominio: dominioDe(real.url),
    });
    if (fuentes.length === 4) break;
  }

  let confianza = b.nivel_confianza;
  // Sin fuentes verificables no puede haber confianza alta.
  if (fuentes.length === 0) {
    confianza = "Bajo";
    for (const r of evidencia.resultados.slice(0, 4)) {
      fuentes.push({ titulo: r.titulo.slice(0, 140), precio_encontrado: null, url: r.url, dominio: dominioDe(r.url) });
    }
  } else if (fuentes.filter((f) => f.precio_encontrado).length < 2 && confianza === "Alto") {
    confianza = "Medio";
  }

  const valores = [b.valor_minimo, b.valor_promedio, b.valor_maximo].map((v) => (v > 0 ? v : 0)).sort((x, y) => x - y);
  let [minimo, promedio, maximo] = valores.map(redondear);
  if (promedio === 0 && maximo > 0) promedio = redondear((minimo + maximo) / 2);
  if (minimo === 0 && promedio > 0) minimo = redondear(promedio * 0.8);
  if (maximo === 0 && promedio > 0) maximo = redondear(promedio * 1.2);
  if (maximo === 0) confianza = "Bajo";

  const nombre = b.nombre_articulo.trim() || [ident.marca, ident.modelo_exacto].filter(Boolean).join(" ") || "Artículo";

  return {
    nombre_articulo: nombre,
    precio_nuevo_referencia: b.precio_nuevo_referencia > 0 ? redondear(b.precio_nuevo_referencia) : null,
    valor_estimado_usado: { minimo, promedio, maximo },
    nivel_confianza: confianza,
    fuentes,
    justificacion: b.justificacion.trim(),
    moneda: "MXN",
  };
}

export async function ejecutarValuacion({ imagen, nota, alProgresar }: EntradaValuacion): Promise<RespuestaValuacion> {
  const inicio = Date.now();
  const config = obtenerConfig();

  const proveedor: ProveedorIA =
    config.vision === "gemini"
      ? crearProveedorGemini(config.geminiKey!, config.modelo)
      : crearProveedorAnthropic(config.anthropicKey!, config.modelo);

  // Paso A — identificación visual
  alProgresar?.("identificacion");
  const ident = await proveedor.identificar(imagen, nota);
  if (!ident.es_identificable) {
    throw new ErrorValuacion(
      "No logré identificar un artículo valuable en la foto. Intenta con mejor luz, más cerca, o agrega una nota con la marca y modelo.",
      422,
    );
  }

  // Paso B — búsqueda de precios en vivo
  const consultas = construirConsultas(ident);
  alProgresar?.("busqueda", `${ident.marca} ${ident.modelo_exacto}`.trim());
  const evidencia =
    config.busqueda === "tavily"
      ? await buscarConTavily(config.tavilyKey!, consultas)
      : await proveedor.buscar(ident, consultas, nota);

  if (evidencia.resultados.length === 0) {
    throw new ErrorValuacion(
      `No encontré publicaciones en internet para "${ident.query_busqueda_optimizada}". Agrega una nota con la marca o modelo exacto e intenta de nuevo.`,
      422,
    );
  }

  // Paso C — cálculo de valuación
  alProgresar?.("valuacion", `${evidencia.resultados.length} resultados reales`);
  const borrador = await proveedor.valuar(ident, evidencia, nota);
  const valuacion = sanearValuacion(borrador, evidencia, ident);

  return {
    identificacion: ident,
    valuacion,
    meta: {
      proveedor_vision: config.vision,
      modelo: config.modelo,
      proveedor_busqueda: config.busqueda,
      consultas: evidencia.consultas,
      resultados_analizados: evidencia.resultados.length,
      duracion_ms: Date.now() - inicio,
      fecha: new Date().toISOString(),
    },
  };
}
