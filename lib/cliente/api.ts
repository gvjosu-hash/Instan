"use client";

import type { EstadoServicio, EventoValuacion, PasoPipeline, RespuestaValuacion } from "@/lib/tipos";

/** Llama a /api/valuar y procesa el stream NDJSON de progreso. */
export async function solicitarValuacion(
  imagenes: string[],
  nota: string,
  alProgresar: (paso: PasoPipeline, detalle?: string) => void,
  signal?: AbortSignal,
): Promise<RespuestaValuacion> {
  let r: Response;
  try {
    r = await fetch("/api/valuar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imagenes, nota }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("Sin conexión con el servidor. Revisa tu red e intenta de nuevo.");
  }

  if (!r.ok || !r.body) {
    const cuerpo = await r.json().catch(() => null);
    throw new Error(cuerpo?.error ?? `El servidor respondió con error ${r.status}.`);
  }

  const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await lector.read();
    if (value) buffer += value;
    let salto: number;
    while ((salto = buffer.indexOf("\n")) >= 0) {
      const linea = buffer.slice(0, salto).trim();
      buffer = buffer.slice(salto + 1);
      if (!linea) continue;
      const evento = JSON.parse(linea) as EventoValuacion;
      if (evento.tipo === "progreso") alProgresar(evento.paso, evento.detalle);
      else if (evento.tipo === "resultado") return evento.datos;
      else if (evento.tipo === "error") throw new Error(evento.mensaje);
    }
    if (done) break;
  }
  throw new Error("La conexión se cerró antes de recibir el resultado.");
}

export async function consultarEstado(): Promise<EstadoServicio | null> {
  try {
    const r = await fetch("/api/estado", { cache: "no-store" });
    return r.ok ? ((await r.json()) as EstadoServicio) : null;
  } catch {
    return null;
  }
}
