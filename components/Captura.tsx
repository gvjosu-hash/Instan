"use client";

import { Camera, Images, ScanSearch, ShieldCheck, Sparkles, Store, Tag } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MAX_FOTOS } from "@/lib/cliente/comprimir";
import { useSelectorFotos } from "./useSelectorFotos";

interface Props {
  onArchivos: (archivos: File[]) => void;
}

const PASOS = [
  { Icono: Camera, texto: "Fotos" },
  { Icono: Store, texto: "Precios en MX" },
  { Icono: Tag, texto: "Valor en MXN" },
];

export default function Captura({ onArchivos }: Props) {
  const [arrastrando, setArrastrando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const recibir = useCallback(
    (archivos: File[]) => {
      const imagenes = archivos.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
      if (imagenes.length === 0) {
        setAviso("Esos archivos no son imágenes. Usa JPG, PNG o WEBP.");
        return;
      }
      setAviso(imagenes.length < archivos.length ? "Algunos archivos no eran imágenes y se ignoraron." : null);
      onArchivos(imagenes);
    },
    [onArchivos],
  );

  const { abrirCamara, abrirGaleria, entradas } = useSelectorFotos(recibir);

  // Pegar imágenes desde el portapapeles (Ctrl+V) en escritorio.
  useEffect(() => {
    const alPegar = (e: ClipboardEvent) => {
      const imgs = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (imgs.length) recibir(imgs);
    };
    window.addEventListener("paste", alPegar);
    return () => window.removeEventListener("paste", alPegar);
  }, [recibir]);

  return (
    <section className="animate-entrada flex flex-1 flex-col gap-5">
      <div className="pt-1">
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-naranja-500/10 px-2.5 py-1 text-[0.7rem] font-semibold tracking-wide text-naranja-400 uppercase ring-1 ring-naranja-500/25">
          <Sparkles className="size-3" /> Valuación con IA
        </p>
        <h1 className="text-[1.9rem] leading-[1.1] font-bold tracking-tight text-titanio-100 sm:text-4xl">
          ¿Cuánto vale <span className="text-naranja-500">esto</span>?
        </h1>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-titanio-300">
          Fotografía tu artículo y te digo cuánto vale hoy en pesos, comparando con Mercado Libre, Amazon MX y más.
        </p>
      </div>

      {/* Visor con marco de escaneo: también es zona para arrastrar fotos en PC */}
      <button
        type="button"
        onClick={abrirCamara}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          recibir(Array.from(e.dataTransfer.files));
        }}
        className={`superficie group relative flex min-h-60 flex-1 flex-col items-center justify-center gap-4 overflow-hidden rounded-[1.75rem] p-6 text-center transition ${
          arrastrando ? "ring-2 ring-naranja-500" : ""
        }`}
      >
        {/* Esquinas del visor */}
        {["top-5 left-5 border-t-2 border-l-2 rounded-tl-2xl", "top-5 right-5 border-t-2 border-r-2 rounded-tr-2xl", "bottom-5 left-5 border-b-2 border-l-2 rounded-bl-2xl", "bottom-5 right-5 border-b-2 border-r-2 rounded-br-2xl"].map((c) => (
          <span key={c} className={`absolute size-9 border-naranja-500/80 ${c}`} />
        ))}
        {/* Línea de escaneo animada */}
        <span className="animate-escaneo absolute inset-x-8 h-px bg-gradient-to-r from-transparent via-naranja-500 to-transparent shadow-[0_0_12px_2px_rgb(255_107_19/0.5)]" />

        <div className="relative grid size-20 place-items-center rounded-full bg-titanio-800/80 ring-1 ring-titanio-600 transition group-active:scale-95">
          <ScanSearch className="size-9 text-naranja-500" strokeWidth={1.6} />
        </div>
        <div className="relative">
          <p className="font-semibold text-titanio-100">
            <span className="sm:hidden">Toca para abrir la cámara</span>
            <span className="hidden sm:inline">Arrastra tus fotos aquí o pégalas con Ctrl + V</span>
          </p>
          <p className="mt-1 text-sm text-titanio-400">Hasta {MAX_FOTOS} fotos: frente, etiqueta, número de serie y detalles.</p>
        </div>
        <div className="relative flex items-center gap-2 text-[0.7rem] text-titanio-400">
          {PASOS.map(({ Icono, texto }, i) => (
            <span key={texto} className="flex items-center gap-2">
              {i > 0 && <span className="h-px w-3 bg-titanio-600" />}
              <span className="flex items-center gap-1 rounded-full bg-titanio-900/80 px-2 py-1 ring-1 ring-titanio-700">
                <Icono className="size-3 text-naranja-400" /> {texto}
              </span>
            </span>
          ))}
        </div>
      </button>

      {aviso && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/30">{aviso}</p>}

      {/* Acciones al alcance del pulgar */}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={abrirCamara} className="boton-primario flex h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl font-semibold transition">
          <Camera className="size-6" strokeWidth={2.2} />
          Tomar foto
        </button>
        <button type="button" onClick={abrirGaleria} className="boton-secundario flex h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl font-semibold text-titanio-100 transition">
          <Images className="size-6 text-naranja-400" />
          Subir de galería
        </button>
      </div>
      <p className="-mt-2 flex items-center justify-center gap-1.5 text-xs text-titanio-500">
        <ShieldCheck className="size-3.5" /> Las fotos se optimizan en tu teléfono antes de enviarse.
      </p>

      {entradas}
    </section>
  );
}
