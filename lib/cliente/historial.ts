"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { RespuestaValuacion } from "@/lib/tipos";

export interface RegistroHistorial {
  id: string;
  fecha: string;
  /** Miniatura principal (primera foto). */
  miniatura: string;
  /** Todas las miniaturas cuando la valuación usó varias fotos. */
  miniaturas?: string[];
  nota: string;
  respuesta: RespuestaValuacion;
}

const CLAVE = "valuador:historial:v1";
const CLAVE_DISPOSITIVO = "valuador:dispositivo";
const MAX_REGISTROS = 60;
const TABLA = "valuaciones";

/* ─────────────────────────── localStorage ─────────────────────────── */

function leerLocal(): RegistroHistorial[] {
  if (typeof window === "undefined") return [];
  try {
    const crudo = localStorage.getItem(CLAVE);
    const datos = crudo ? (JSON.parse(crudo) as RegistroHistorial[]) : [];
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}

function escribirLocal(registros: RegistroHistorial[]) {
  let lista = registros.slice(0, MAX_REGISTROS);
  // Si se llena la cuota (≈5 MB), descartamos los más antiguos hasta que quepa.
  while (lista.length > 0) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(lista));
      return;
    } catch {
      lista = lista.slice(0, Math.floor(lista.length * 0.75));
    }
  }
  localStorage.removeItem(CLAVE);
}

/* ─────────────────────────── Supabase (opcional) ─────────────────────────── */

let supabase: SupabaseClient | null | undefined;

function obtenerSupabase(): SupabaseClient | null {
  if (supabase !== undefined) return supabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  supabase = url && llave ? createClient(url, llave, { auth: { persistSession: false } }) : null;
  return supabase;
}

export const usaSupabase = () => obtenerSupabase() !== null;

function idDispositivo(): string {
  let id = localStorage.getItem(CLAVE_DISPOSITIVO);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(CLAVE_DISPOSITIVO, id);
  }
  return id;
}

interface FilaSupabase {
  id: string;
  dispositivo_id: string;
  creado_en: string;
  nombre: string;
  minimo: number;
  promedio: number;
  maximo: number;
  miniatura: string;
  nota: string;
  datos: RespuestaValuacion;
}

const aRegistro = (f: FilaSupabase): RegistroHistorial => ({
  id: f.id,
  fecha: f.creado_en,
  miniatura: f.miniatura,
  nota: f.nota ?? "",
  respuesta: f.datos,
});

/* ─────────────────────────── API pública ─────────────────────────── */

export async function listarHistorial(): Promise<RegistroHistorial[]> {
  const local = leerLocal();
  const sb = obtenerSupabase();
  if (!sb) return local;
  const { data, error } = await sb
    .from(TABLA)
    .select("*")
    .eq("dispositivo_id", idDispositivo())
    .order("creado_en", { ascending: false })
    .limit(MAX_REGISTROS);
  if (error || !data) {
    console.warn("[historial] Supabase no disponible, usando localStorage:", error?.message);
    return local;
  }
  const remotos = (data as FilaSupabase[]).map(aRegistro);
  escribirLocal(remotos);
  return remotos;
}

export async function guardarEnHistorial(r: Omit<RegistroHistorial, "id" | "fecha">): Promise<RegistroHistorial> {
  const registro: RegistroHistorial = { ...r, id: crypto.randomUUID(), fecha: new Date().toISOString() };
  escribirLocal([registro, ...leerLocal()]);

  const sb = obtenerSupabase();
  if (sb) {
    const v = registro.respuesta.valuacion;
    const fila: FilaSupabase = {
      id: registro.id,
      dispositivo_id: idDispositivo(),
      creado_en: registro.fecha,
      nombre: v.nombre_articulo,
      minimo: v.valor_estimado_usado.minimo,
      promedio: v.valor_estimado_usado.promedio,
      maximo: v.valor_estimado_usado.maximo,
      miniatura: registro.miniatura,
      nota: registro.nota,
      datos: registro.respuesta,
    };
    const { error } = await sb.from(TABLA).insert(fila);
    if (error) console.warn("[historial] No se pudo guardar en Supabase:", error.message);
  }
  return registro;
}

export async function eliminarDeHistorial(id: string): Promise<void> {
  escribirLocal(leerLocal().filter((r) => r.id !== id));
  const sb = obtenerSupabase();
  if (sb) {
    const { error } = await sb.from(TABLA).delete().eq("id", id).eq("dispositivo_id", idDispositivo());
    if (error) console.warn("[historial] No se pudo eliminar en Supabase:", error.message);
  }
}

export async function borrarHistorial(): Promise<void> {
  localStorage.removeItem(CLAVE);
  const sb = obtenerSupabase();
  if (sb) {
    const { error } = await sb.from(TABLA).delete().eq("dispositivo_id", idDispositivo());
    if (error) console.warn("[historial] No se pudo vaciar en Supabase:", error.message);
  }
}
