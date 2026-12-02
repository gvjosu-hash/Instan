import type { RespuestaValuacion } from "@/lib/tipos";

const fmtMXN = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

export const mxn = (n: number | null | undefined) => (n && n > 0 ? fmtMXN.format(n) : "—");

export const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** Texto plano para el botón "Copiar resumen". */
export function resumenTexto(r: RespuestaValuacion, nota?: string): string {
  const v = r.valuacion;
  const i = r.identificacion;
  const lineas = [
    `📦 ${v.nombre_articulo}`,
    `Marca/Modelo: ${i.marca} · ${i.modelo_exacto}`,
    `Categoría: ${i.categoria}`,
    `Estado aparente: ${i.estado_fisico_aparente}${i.detalles_estado ? ` (${i.detalles_estado})` : ""}`,
    nota ? `Nota: ${nota}` : "",
    "",
    `💰 Valor estimado (usado): ${mxn(v.valor_estimado_usado.minimo)} – ${mxn(v.valor_estimado_usado.maximo)}`,
    `   Promedio: ${mxn(v.valor_estimado_usado.promedio)}`,
    v.precio_nuevo_referencia ? `🏷️ Precio nuevo de referencia: ${mxn(v.precio_nuevo_referencia)}` : "",
    `Confianza: ${v.nivel_confianza}`,
    r.meta.modo === "estimacion_modelo" ? "⚠️ Estimación de IA sin precios en vivo." : "",
    i.descripcion ? `\nDescripción: ${i.descripcion}` : "",
    "",
    v.justificacion,
    "",
    r.meta.modo === "estimacion_modelo" ? "Verificar en:" : "Fuentes:",
    ...v.fuentes.map((f, n) => `${n + 1}. ${f.titulo}${f.precio_encontrado ? ` — ${mxn(f.precio_encontrado)}` : ""}\n   ${f.url}`),
    "",
    `Valuado el ${fecha(r.meta.fecha)} · Estimación orientativa basada en publicaciones en internet.`,
  ];
  return lineas.filter((l, idx, arr) => !(l === "" && arr[idx - 1] === "")).join("\n").trim();
}
