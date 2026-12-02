/** Tipos compartidos entre cliente y servidor. */

export type EstadoFisico = "nuevo" | "buen estado" | "desgastado";
export type NivelConfianza = "Alto" | "Medio" | "Bajo";

/** Resultado del Paso A (identificación visual). */
export interface Identificacion {
  marca: string;
  modelo_exacto: string;
  categoria: string;
  estado_fisico_aparente: EstadoFisico;
  detalles_estado: string;
  /** Descripción detallada de lo que se ve en la foto (material, color, accesorios, señas de uso). */
  descripcion: string;
  query_busqueda_optimizada: string;
  es_identificable: boolean;
}

/** Un resultado real obtenido de internet en el Paso B. */
export interface ResultadoWeb {
  titulo: string;
  url: string;
  contenido: string;
}

export interface Evidencia {
  resultados: ResultadoWeb[];
  /** Resumen redactado por el buscador nativo (Gemini/Claude), si aplica. */
  resumen?: string;
  consultas: string[];
}

export interface Fuente {
  titulo: string;
  precio_encontrado: number | null;
  url: string;
  dominio: string;
}

/** Resultado del Paso C (JSON estricto que ve el usuario). */
export interface Valuacion {
  nombre_articulo: string;
  precio_nuevo_referencia: number | null;
  valor_estimado_usado: {
    minimo: number;
    promedio: number;
    maximo: number;
  };
  nivel_confianza: NivelConfianza;
  fuentes: Fuente[];
  justificacion: string;
  moneda: "MXN";
}

export type ProveedorVision = "gemini" | "anthropic";
export type ProveedorBusqueda = "tavily" | "google-search-grounding" | "claude-web-search";

/** busqueda_en_vivo: precios reales de internet. estimacion_modelo: respaldo sin búsqueda. */
export type ModoValuacion = "busqueda_en_vivo" | "estimacion_modelo";

export interface MetaValuacion {
  proveedor_vision: ProveedorVision;
  modelo: string;
  proveedor_busqueda: ProveedorBusqueda;
  modo: ModoValuacion;
  /** Motivo por el que no se pudo usar la búsqueda en vivo (sólo en estimacion_modelo). */
  aviso?: string;
  consultas: string[];
  resultados_analizados: number;
  duracion_ms: number;
  fecha: string;
}

export interface RespuestaValuacion {
  identificacion: Identificacion;
  valuacion: Valuacion;
  meta: MetaValuacion;
}

export type PasoPipeline = "identificacion" | "busqueda" | "valuacion";

/** Eventos NDJSON que emite POST /api/valuar. */
export type EventoValuacion =
  | { tipo: "progreso"; paso: PasoPipeline; detalle?: string }
  | { tipo: "resultado"; datos: RespuestaValuacion }
  | { tipo: "error"; mensaje: string; codigo: number };

export interface EstadoServicio {
  listo: boolean;
  vision: ProveedorVision | null;
  modelo: string | null;
  busqueda: ProveedorBusqueda | null;
  faltantes: string[];
}
