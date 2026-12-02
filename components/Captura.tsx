"use client";

import { Camera, ImageUp, ScanSearch, ShieldCheck, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { TIPOS_ACEPTADOS } from "@/lib/cliente/comprimir";

interface Props {
  onArchivo: (archivo: File) => void;
  deshabilitado?: boolean;
}

export default function Captura({ onArchivo, deshabilitado }: Props) {
  const camaraRef = useRef<HTMLInputElement>(null);
  const galeriaRef = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const recibir = useCallback(
    (archivos: FileList | File[] | null | undefined) => {
      const archivo = archivos ? Array.from(archivos)[0] : undefined;
      if (!archivo) return;
      if (!archivo.type.startsWith("image/")) {
        setAviso("Ese archivo no es una imagen. Usa JPG, PNG o WEBP.");
        return;
      }
      setAviso(null);
      onArchivo(archivo);
    },
    [onArchivo],
  );

  // Pegar imagen desde el portapapeles (Ctrl+V) en escritorio.
  useEffect(() => {
    const alPegar = (e: ClipboardEvent) => {
      const imgs = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (imgs.length) recibir(imgs);
    };
    window.addEventListener("paste", alPegar);
    return () => window.removeEventListener("paste", alPegar);
  }, [recibir]);

  return (
    <section className="flex flex-1 flex-col gap-5">
      <div className="pt-2">
        <h1 className="text-[1.65rem] leading-tight font-semibold tracking-tight text-titanio-100 sm:text-3xl">
          ¿Cuánto vale <span className="text-naranja-500">esto</span>?
        </h1>
        <p className="mt-1.5 text-[0.95rem] text-titanio-300">
          Toma una foto del artículo y te digo su valor actual en pesos con precios reales de Mercado Libre, Amazon MX y más.
        </p>
      </div>

      {/* Zona de arrastre (escritorio) + botón principal */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          recibir(e.dataTransfer.files);
        }}
        className={`superficie relative flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed p-6 text-center transition-colors min-h-64 ${
          arrastrando ? "border-naranja-500 bg-naranja-500/5" : "border-titanio-600"
        }`}
      >
        <div className="grid size-20 place-items-center rounded-full bg-titanio-800 ring-1 ring-titanio-600">
          <ScanSearch className="size-9 text-naranja-500" strokeWidth={1.6} />
        </div>
        <div>
          <p className="font-medium text-titanio-100">
            <span className="sm:hidden">Apunta la cámara al artículo</span>
            <span className="hidden sm:inline">Arrastra una imagen aquí o pégala con Ctrl + V</span>
          </p>
          <p className="mt-1 text-sm text-titanio-400">Buena luz, fondo liso y la etiqueta o logotipo visibles.</p>
        </div>
        <button
          type="button"
          onClick={() => galeriaRef.current?.click()}
          disabled={deshabilitado}
          className="hidden items-center gap-2 rounded-xl border border-titanio-600 bg-titanio-800 px-4 py-2.5 text-sm font-medium text-titanio-100 hover:border-titanio-500 hover:bg-titanio-700 sm:inline-flex"
        >
          <Upload className="size-4" /> Elegir archivo
        </button>
      </div>

      {aviso && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/30">{aviso}</p>}

      {/* Acciones al alcance del pulgar */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => camaraRef.current?.click()}
          disabled={deshabilitado}
          className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-naranja-500 text-lg font-semibold text-titanio-950 shadow-lg shadow-naranja-500/20 transition active:scale-[0.98] hover:bg-naranja-400 disabled:opacity-50"
        >
          <Camera className="size-6" strokeWidth={2.2} />
          Tomar foto / Subir imagen
        </button>
        <button
          type="button"
          onClick={() => galeriaRef.current?.click()}
          disabled={deshabilitado}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-titanio-600 bg-titanio-850 text-[0.95rem] font-medium text-titanio-200 transition active:scale-[0.98] hover:bg-titanio-800 disabled:opacity-50"
        >
          <ImageUp className="size-5" />
          Elegir de la galería o archivos
        </button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-titanio-400">
          <ShieldCheck className="size-3.5" /> La foto se comprime en tu dispositivo antes de enviarse.
        </p>
      </div>

      {/* Cámara trasera directa en Android; en PC abre el selector de archivos */}
      <input
        ref={camaraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          recibir(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={galeriaRef}
        type="file"
        accept={TIPOS_ACEPTADOS.join(",")}
        className="hidden"
        onChange={(e) => {
          recibir(e.target.files);
          e.target.value = "";
        }}
      />
    </section>
  );
}
