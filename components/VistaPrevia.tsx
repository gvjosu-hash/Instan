"use client";

import { Camera, Images, Loader2, Sparkles, StickyNote, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { bytes } from "@/lib/cliente/formato";
import { MAX_FOTOS, type ImagenComprimida } from "@/lib/cliente/comprimir";
import { useSelectorFotos } from "./useSelectorFotos";

const SUGERENCIAS_NOTA = ["No incluye cargador", "Sin batería", "Es de 128 GB", "14 kilates", "Con caja original", "Funciona al 100%"];
const SUGERENCIAS_FOTO = ["Etiqueta o modelo", "Número de serie", "Detalles o daños", "Accesorios"];

interface Props {
  imagenes: ImagenComprimida[];
  procesando: boolean;
  nota: string;
  onNota: (nota: string) => void;
  onAgregar: (archivos: File[]) => void;
  onQuitar: (id: string) => void;
  onAnalizar: () => void;
  onDescartar: () => void;
}

export default function VistaPrevia({ imagenes, procesando, nota, onNota, onAgregar, onQuitar, onAnalizar, onDescartar }: Props) {
  const [activa, setActiva] = useState(imagenes[0]?.id);
  const { abrirCamara, abrirGaleria, entradas } = useSelectorFotos(onAgregar);

  // Al agregar fotos, muestra la más reciente; si se quita la activa, vuelve a la primera.
  const ultimoId = imagenes[imagenes.length - 1]?.id;
  useEffect(() => setActiva(ultimoId), [ultimoId]);
  const actual = imagenes.find((i) => i.id === activa) ?? imagenes[0];

  const lleno = imagenes.length >= MAX_FOTOS;
  const totalBytes = imagenes.reduce((t, i) => t + i.bytesFinal, 0);
  const agregarNota = (s: string) => onNota(nota ? (nota.toLowerCase().includes(s.toLowerCase()) ? nota : `${nota}, ${s.toLowerCase()}`) : s);

  if (!actual) return null;

  return (
    <section className="animate-entrada flex flex-1 flex-col gap-4 lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-8">
      <div className="flex flex-col gap-3">
        {/* Foto principal */}
        <div className="superficie relative overflow-hidden rounded-[1.75rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={actual.dataUrl} alt="Vista previa del artículo" className="max-h-[46dvh] w-full bg-titanio-900 object-contain lg:max-h-[62dvh]" />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
            <span className="vidrio rounded-full px-3 py-1 text-xs font-semibold text-titanio-100">
              Foto {imagenes.findIndex((i) => i.id === actual.id) + 1} de {imagenes.length}
            </span>
            <button
              type="button"
              onClick={() => onQuitar(actual.id)}
              aria-label="Quitar esta foto"
              className="vidrio grid size-10 place-items-center rounded-full text-titanio-100 active:scale-95"
            >
              {imagenes.length > 1 ? <Trash2 className="size-4.5" /> : <X className="size-5" />}
            </button>
          </div>
          <span className="vidrio absolute bottom-3 left-3 rounded-full px-2.5 py-1 font-mono text-[0.68rem] text-titanio-300">
            {actual.ancho}×{actual.alto} · {bytes(actual.bytesOriginal)} → {bytes(actual.bytesFinal)}
          </span>
        </div>

        {/* Tira de miniaturas + agregar */}
        <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {imagenes.map((img, n) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiva(img.id)}
              className={`relative size-[4.5rem] shrink-0 overflow-hidden rounded-2xl ring-2 transition ${
                img.id === actual.id ? "ring-naranja-500" : "ring-titanio-700 opacity-75"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.miniatura} alt={`Foto ${n + 1}`} className="size-full object-cover" />
              <span className="absolute bottom-1 left-1 grid size-5 place-items-center rounded-full bg-titanio-950/80 text-[0.65rem] font-bold">{n + 1}</span>
            </button>
          ))}
          {procesando && (
            <div className="grid size-[4.5rem] shrink-0 place-items-center rounded-2xl bg-titanio-850 ring-1 ring-titanio-700">
              <Loader2 className="size-5 animate-spin text-naranja-500" />
            </div>
          )}
          {!lleno && !procesando && (
            <>
              <button
                type="button"
                onClick={abrirCamara}
                className="flex size-[4.5rem] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-naranja-500/50 bg-naranja-500/5 text-[0.65rem] font-semibold text-naranja-400 active:scale-95"
              >
                <Camera className="size-5" /> Cámara
              </button>
              <button
                type="button"
                onClick={abrirGaleria}
                className="flex size-[4.5rem] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-titanio-600 text-[0.65rem] font-semibold text-titanio-300 active:scale-95"
              >
                <Images className="size-5" /> Galería
              </button>
            </>
          )}
        </div>

        <p className="text-xs leading-relaxed text-titanio-400">
          {lleno ? (
            <>Llegaste al máximo de {MAX_FOTOS} fotos.</>
          ) : (
            <>
              <span className="font-semibold text-titanio-200">
                {imagenes.length}/{MAX_FOTOS} fotos.
              </span>{" "}
              Más ángulos = valuación más precisa. Sugeridas: {SUGERENCIAS_FOTO.join(" · ")}.
            </>
          )}{" "}
          <span className="text-titanio-500">Total {bytes(totalBytes)}.</span>
        </p>
      </div>

      <div className="flex flex-1 flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-titanio-200">
            <StickyNote className="size-4 text-naranja-500" /> Nota rápida <span className="font-normal text-titanio-400">(opcional)</span>
          </span>
          <textarea
            value={nota}
            onChange={(e) => onNota(e.target.value.slice(0, 300))}
            rows={2}
            placeholder="Ej. no incluye cargador, es de 128GB, 14 kilates…"
            className="w-full resize-none rounded-2xl border border-titanio-600 bg-titanio-900/80 px-4 py-3 text-base text-titanio-100 placeholder:text-titanio-500 focus:border-naranja-500 focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {SUGERENCIAS_NOTA.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => agregarNota(s)}
              className="rounded-full border border-titanio-700 bg-titanio-850 px-3 py-1.5 text-xs text-titanio-300 transition hover:border-naranja-500/60 hover:text-titanio-100 active:scale-95"
            >
              + {s}
            </button>
          ))}
        </div>

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <button
            type="button"
            onClick={onAnalizar}
            disabled={procesando}
            className="boton-primario animate-pulso-suave flex h-16 w-full items-center justify-center gap-3 rounded-2xl text-lg font-bold transition disabled:opacity-60"
          >
            <Sparkles className="size-6" />
            {imagenes.length > 1 ? `Valuar con ${imagenes.length} fotos` : "Analizar y valuar"}
          </button>
          <button
            type="button"
            onClick={onDescartar}
            className="h-11 w-full rounded-2xl text-sm text-titanio-400 transition hover:text-titanio-200"
          >
            Descartar y empezar de nuevo
          </button>
        </div>
      </div>

      {entradas}
    </section>
  );
}
