import "server-only";
import { z } from "zod";
import { ErrorValuacion } from "./errores";

/** Extrae el primer objeto JSON de un texto (tolera ```json ... ``` y texto alrededor). */
export function extraerJSON(texto: string): unknown {
  const limpio = texto.replace(/```(?:json)?/gi, "").trim();
  try {
    return JSON.parse(limpio);
  } catch {
    const inicio = limpio.indexOf("{");
    const fin = limpio.lastIndexOf("}");
    if (inicio >= 0 && fin > inicio) {
      try {
        return JSON.parse(limpio.slice(inicio, fin + 1));
      } catch {
        /* cae al error de abajo */
      }
    }
    throw new ErrorValuacion("El modelo devolvió una respuesta que no es JSON válido. Intenta de nuevo.", 502);
  }
}

const numero = z.coerce.number().catch(0);
const texto = z.coerce.string().catch("");

export const IdentificacionZ = z.object({
  marca: texto,
  modelo_exacto: texto,
  categoria: texto,
  estado_fisico_aparente: z.enum(["nuevo", "buen estado", "desgastado"]).catch("buen estado"),
  detalles_estado: texto,
  descripcion: texto,
  query_busqueda_optimizada: texto,
  es_identificable: z.coerce.boolean().catch(true),
});

export const BorradorValuacionZ = z.object({
  nombre_articulo: texto,
  precio_nuevo_referencia: numero,
  valor_minimo: numero,
  valor_promedio: numero,
  valor_maximo: numero,
  nivel_confianza: z.enum(["Alto", "Medio", "Bajo"]).catch("Bajo"),
  justificacion: texto,
  fuentes: z
    .array(
      z.object({
        indice: z.coerce.number().int(),
        titulo: texto,
        precio_encontrado: numero,
      }),
    )
    .catch([]),
});

export type BorradorValuacion = z.infer<typeof BorradorValuacionZ>;

export function validar<T>(esquema: z.ZodType<T>, datos: unknown, etiqueta: string): T {
  const r = esquema.safeParse(datos);
  if (!r.success) {
    throw new ErrorValuacion(`La respuesta del modelo (${etiqueta}) no tiene el formato esperado.`, 502);
  }
  return r.data;
}
