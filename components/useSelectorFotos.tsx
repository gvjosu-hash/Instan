"use client";

import { useRef } from "react";

/**
 * Entradas de archivo ocultas para Cámara (foto directa con la cámara trasera)
 * y Galería (varias fotos del dispositivo a la vez).
 */
export function useSelectorFotos(onArchivos: (archivos: File[]) => void) {
  const camaraRef = useRef<HTMLInputElement>(null);
  const galeriaRef = useRef<HTMLInputElement>(null);

  const recibir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = ""; // permite volver a elegir la misma foto
    if (archivos.length) onArchivos(archivos);
  };

  const entradas = (
    <>
      <input ref={camaraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={recibir} />
      {/* Sin "capture": Android muestra Galería / Archivos / Cámara y permite elegir varias */}
      <input ref={galeriaRef} type="file" accept="image/*" multiple className="hidden" onChange={recibir} />
    </>
  );

  return {
    abrirCamara: () => camaraRef.current?.click(),
    abrirGaleria: () => galeriaRef.current?.click(),
    entradas,
  };
}
