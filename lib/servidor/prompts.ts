import "server-only";
import type { Evidencia, Identificacion } from "@/lib/tipos";

/* ───────────────────────────── Paso A: identificación ───────────────────── */

export const ESQUEMA_IDENTIFICACION = {
  type: "object",
  properties: {
    marca: { type: "string", description: "Marca visible o inferida con alta certeza. 'Genérico' si no tiene marca, 'Desconocida' si no se distingue." },
    modelo_exacto: { type: "string", description: "Modelo, línea, versión, capacidad o material más específico que se pueda determinar." },
    categoria: { type: "string", description: "Categoría del artículo (ej. Smartphone, Herramienta eléctrica, Joyería de oro, Consola de videojuegos)." },
    estado_fisico_aparente: { type: "string", enum: ["nuevo", "buen estado", "desgastado"] },
    detalles_estado: { type: "string", description: "Qué se observa en la foto que justifica el estado: rayones, empaque, golpes, óxido, etc. Máximo 2 frases." },
    descripcion: {
      type: "string",
      description:
        "Descripción detallada en español de lo que se ve: tipo de artículo, marca, línea, color, materiales, voltaje/capacidad, accesorios incluidos o faltantes (batería, cargador, caja) y señas de uso. 3 a 5 frases.",
    },
    query_busqueda_optimizada: { type: "string", description: "Consulta corta (3 a 8 palabras) en español para buscar el precio en tiendas de México. Sin la palabra 'precio'." },
    es_identificable: { type: "boolean", description: "false si la foto no muestra un artículo físico valuable o es demasiado borrosa." },
  },
  required: [
    "marca",
    "modelo_exacto",
    "categoria",
    "estado_fisico_aparente",
    "detalles_estado",
    "descripcion",
    "query_busqueda_optimizada",
    "es_identificable",
  ],
  additionalProperties: false,
} as const;

export function promptIdentificacion(nota: string, numFotos = 1): string {
  return [
    "Eres un valuador experto de artículos de segunda mano en México (casas de empeño, Mercado Libre, Facebook Marketplace).",
    numFotos > 1
      ? `Recibes ${numFotos} fotografías del MISMO artículo desde distintos ángulos (frente, etiqueta, número de serie, detalles o daños). Combina la información de todas para identificarlo con la mayor precisión posible.`
      : "Analiza la fotografía y extrae la identificación del artículo principal.",
    "Reglas:",
    "- Lee logotipos, etiquetas, números de modelo, sellos de quilataje y textos impresos si son visibles.",
    "- No inventes un modelo exacto que no puedas sustentar con lo que se ve; si dudas, describe la línea o familia del producto.",
    "- Evalúa el estado físico SOLO con lo que se ve en las imágenes; si alguna foto muestra daños, tenlos en cuenta.",
    "- La query de búsqueda debe ser la que un comprador mexicano escribiría en Mercado Libre para encontrar exactamente ese artículo.",
    nota
      ? `- El usuario agregó esta nota, que tiene prioridad sobre lo que infieras (capacidad, accesorios, material): "${nota}". Inclúyela en la query si cambia el precio.`
      : "- El usuario no agregó notas.",
    "Responde únicamente con el JSON solicitado.",
  ].join("\n");
}

/* ───────────────────────────── Paso B: búsqueda nativa ──────────────────── */

export function promptBusqueda(ident: Identificacion, consultas: string[], nota: string): string {
  return [
    `Busca en internet precios ACTUALES en México (en pesos mexicanos, MXN) del siguiente artículo:`,
    `- Artículo: ${ident.marca} ${ident.modelo_exacto} (${ident.categoria})`,
    `- Estado observado: ${ident.estado_fisico_aparente}. ${ident.detalles_estado}`,
    nota ? `- Nota del usuario: ${nota}` : "",
    "",
    "Haz varias búsquedas, por ejemplo:",
    ...consultas.map((c) => `  • ${c}`),
    "",
    "Prioriza: Mercado Libre México (mercadolibre.com.mx), Amazon México (amazon.com.mx), Facebook Marketplace,",
    "Liverpool, Walmart, Coppel, Elektra, casas de empeño (Nacional Monte de Piedad, First Cash/Prendamex, Dondé) y sitios de segunda mano.",
    "",
    "Después de buscar, redacta una lista con CADA publicación o página que encontraste en formato:",
    "  [tienda] título de la publicación — precio en MXN — condición (nuevo/usado/reacondicionado) — URL",
    "Reglas estrictas:",
    "- Reporta sólo precios que realmente aparezcan en los resultados. Nunca inventes precios ni URLs.",
    "- Si un precio está en dólares, indícalo como USD.",
    "- Si no encuentras el modelo exacto, reporta el más cercano y dilo explícitamente.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

/* ───────────────────────────── Paso C: valuación ─────────────────────────── */

export const ESQUEMA_VALUACION = {
  type: "object",
  properties: {
    nombre_articulo: { type: "string", description: "Título claro del producto, ej. 'iPhone 13 128 GB Azul'." },
    precio_nuevo_referencia: { type: "number", description: "Precio promedio NUEVO en MXN según las fuentes. 0 si no hay datos de precio nuevo o no aplica." },
    valor_minimo: { type: "number", description: "Valor mínimo realista en MXN de este artículo USADO en el estado observado (ej. lo que ofrecería una casa de empeño o venta rápida)." },
    valor_promedio: { type: "number", description: "Valor de mercado promedio en MXN en el estado observado." },
    valor_maximo: { type: "number", description: "Valor máximo realista en MXN en el estado observado (venta paciente entre particulares)." },
    nivel_confianza: { type: "string", enum: ["Alto", "Medio", "Bajo"] },
    justificacion: { type: "string", description: "2 a 4 frases en español explicando de dónde salen los números y cómo influye el estado físico." },
    fuentes: {
      type: "array",
      description: "Hasta 4 resultados de la lista proporcionada que sustentan la valuación, del más relevante al menos.",
      items: {
        type: "object",
        properties: {
          indice: { type: "integer", description: "Número [n] del resultado en la lista proporcionada." },
          titulo: { type: "string", description: "Título corto de la publicación." },
          precio_encontrado: { type: "number", description: "Precio en MXN que aparece en ese resultado. 0 si el resultado no muestra un precio." },
        },
        required: ["indice", "titulo", "precio_encontrado"],
        additionalProperties: false,
      },
    },
  },
  required: [
    "nombre_articulo",
    "precio_nuevo_referencia",
    "valor_minimo",
    "valor_promedio",
    "valor_maximo",
    "nivel_confianza",
    "justificacion",
    "fuentes",
  ],
  additionalProperties: false,
} as const;

export function promptValuacion(ident: Identificacion, evidencia: Evidencia, nota: string): string {
  const lista = evidencia.resultados
    .map((r, i) => `[${i + 1}] ${r.titulo}\nURL: ${r.url}\nContenido: ${r.contenido || "(sin extracto)"}`)
    .join("\n\n");

  const hoy = new Date().toLocaleDateString("es-MX", { year: "numeric", month: "long", day: "numeric" });

  return [
    `Fecha de hoy: ${hoy}. Eres un valuador profesional del mercado mexicano de segunda mano.`,
    "",
    "ARTÍCULO IDENTIFICADO EN LA FOTO:",
    `- Marca: ${ident.marca}`,
    `- Modelo: ${ident.modelo_exacto}`,
    `- Categoría: ${ident.categoria}`,
    `- Estado físico aparente: ${ident.estado_fisico_aparente} (${ident.detalles_estado})`,
    nota ? `- Nota del usuario (prioritaria): ${nota}` : "- Sin nota del usuario.",
    "",
    evidencia.resumen ? `RESUMEN DEL INVESTIGADOR WEB:\n${evidencia.resumen}\n` : "",
    "RESULTADOS REALES DE INTERNET (numerados):",
    lista,
    "",
    "INSTRUCCIONES:",
    "1. Usa EXCLUSIVAMENTE los precios presentes en los resultados y en el resumen. Está prohibido inventar cifras.",
    "2. Convierte a MXN si algún precio está en USD (usa ~18 MXN por USD y menciónalo en la justificación).",
    "3. Descarta accesorios, refacciones, fundas o modelos distintos que no correspondan al artículo.",
    "4. Ajusta por estado: 'nuevo' ≈ 85–100% del precio nuevo; 'buen estado' ≈ 55–80%; 'desgastado' ≈ 30–55%,",
    "   pero da prioridad a los precios reales de artículos usados si existen en los resultados.",
    "5. Para joyería/metales, considera el valor del material (gramos × precio por gramo) si los resultados lo permiten.",
    "6. Debe cumplirse valor_minimo ≤ valor_promedio ≤ valor_maximo.",
    "7. nivel_confianza: 'Alto' si hay ≥3 precios del modelo exacto; 'Medio' si hay precios de modelos muy parecidos o pocos datos;",
    "   'Bajo' si la evidencia es escasa o indirecta. Si no hay ningún precio utilizable, pon los valores en 0 y confianza 'Bajo'.",
    "8. En 'fuentes' referencia los resultados por su número [n]. Nunca escribas URLs; sólo el índice.",
    "Responde únicamente con el JSON solicitado.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

/* ─────────────── Paso C de respaldo: estimación sin búsqueda en vivo ─────────────── */

export function promptEstimacion(ident: Identificacion, nota: string): string {
  const hoy = new Date().toLocaleDateString("es-MX", { year: "numeric", month: "long", day: "numeric" });
  return [
    `Fecha de hoy: ${hoy}. Eres un valuador profesional del mercado mexicano de segunda mano`,
    "(Mercado Libre, Facebook Marketplace, casas de empeño como Nacional Monte de Piedad, First Cash, Dondé).",
    "",
    "No hay acceso a búsqueda en internet en este momento. Estima el valor usando tu conocimiento",
    "de precios de venta en México para este tipo de artículo.",
    "",
    "DESCRIPCIÓN DEL ARTÍCULO (generada a partir de la foto):",
    `- Marca: ${ident.marca}`,
    `- Modelo: ${ident.modelo_exacto}`,
    `- Categoría: ${ident.categoria}`,
    `- Estado físico aparente: ${ident.estado_fisico_aparente} (${ident.detalles_estado})`,
    `- Descripción: ${ident.descripcion}`,
    nota ? `- Nota del usuario (prioritaria): ${nota}` : "- Sin nota del usuario.",
    "",
    "INSTRUCCIONES:",
    "1. Estima el precio NUEVO típico en tiendas mexicanas (Home Depot, Amazon MX, Liverpool, Walmart, Coppel, etc.) en MXN.",
    "2. Estima el rango de venta USADO en el estado observado: 'nuevo' ≈ 85–100% del nuevo; 'buen estado' ≈ 55–80%;",
    "   'desgastado' ≈ 30–55%. Descuenta accesorios faltantes que se noten en la foto (ej. herramienta sin batería ni cargador).",
    "3. Debe cumplirse valor_minimo ≤ valor_promedio ≤ valor_maximo. Usa cifras realistas, no infladas.",
    "4. nivel_confianza: 'Medio' si conoces bien el modelo y su precio en México; 'Bajo' en cualquier otro caso. Nunca 'Alto'.",
    "5. 'fuentes' debe ser un arreglo vacío [] (no hay resultados de internet que citar). No escribas URLs.",
    "6. En 'justificacion' explica en 2 a 4 frases cómo llegaste a las cifras y aclara que es una estimación sin precios en vivo.",
    "Responde únicamente con el JSON solicitado.",
  ].join("\n");
}

/** Genera las consultas de búsqueda a partir de la identificación. */
export function construirConsultas(ident: Identificacion): string[] {
  const base = ident.query_busqueda_optimizada.trim() || `${ident.marca} ${ident.modelo_exacto}`.trim();
  const usado = ident.estado_fisico_aparente === "nuevo" ? "" : " usado";
  return [`${base} precio México`, `${base}${usado} Mercado Libre`, `${base}${usado} segunda mano precio`];
}
