import "server-only";
import type { Evidencia, Identificacion } from "@/lib/tipos";
import type { BorradorValuacion } from "./json";

export interface ImagenEntrada {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}

export interface ProveedorIA {
  /** Paso A: identificación visual. */
  /** Paso A: identificación visual a partir de una o varias fotos del mismo artículo. */
  identificar(imagenes: ImagenEntrada[], nota: string): Promise<Identificacion>;
  /** Paso B (nativo): búsqueda en vivo con la herramienta de búsqueda del proveedor. */
  buscar(ident: Identificacion, consultas: string[], nota: string): Promise<Evidencia>;
  /** Paso C: cálculo de la valuación a partir de la evidencia real. */
  valuar(ident: Identificacion, evidencia: Evidencia, nota: string): Promise<BorradorValuacion>;
  /** Paso C de respaldo: estimación con el conocimiento del modelo cuando no hay búsqueda en vivo. */
  estimar(ident: Identificacion, nota: string): Promise<BorradorValuacion>;
}
