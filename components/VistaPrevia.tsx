"use client";

import { ArrowLeft, Sparkles, StickyNote, X } from "lucide-react";
import { bytes } from "@/lib/cliente/formato";
import type { ImagenComprimida } from "@/lib/cliente/comprimir";

const SUGERENCIAS = ["No incluye cargador", "Es de 128 GB", "14 kilates", "Con caja original", "Pantalla estrellada", "Funciona al 100%"];

interface Props {
  imagen: ImagenComprimida;
  nota: string;
  onNota: (nota: string) => void;
  onAnalizar: () => void;
  onCambiar: () => void;
}

export default function VistaPrevia({ imagen, nota, onNota, onAnalizar, onCambiar }: Props) {
  const agregar = (s: string) => onNota(nota ? (nota.includes(s) ? nota : `${nota}, ${s.toLowerCase()}`) : s);

  return (
    <section className="flex flex-1 flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="superficie relative overflow-hidden rounded-3xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imagen.dataUrl} alt="Vista previa del artículo" className="max-h-[52dvh] w-full object-contain bg-titanio-900 lg:max-h-[70dvh]" />
        <button
          type="button"
          onClick={onCambiar}
          aria-label="Descartar foto"
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-titanio-950/80 text-titanio-100 ring-1 ring-titanio-600 backdrop-blur"
        >
          <X className="size-5" />
        </button>
        <span className="absolute bottom-3 left-3 rounded-full bg-titanio-950/80 px-2.5 py-1 font-mono text-[0.7rem] text-titanio-300 ring-1 ring-titanio-700 backdrop-blur">
          {imagen.ancho}×{imagen.alto} · {bytes(imagen.bytesOriginal)} → {bytes(imagen.bytesFinal)}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="flex items-center gap-2 text-sm font-medium text-titanio-200">
            <StickyNote className="size-4 text-naranja-500" /> Nota rápida <span className="text-titanio-400">(opcional)</span>
          </span>
          <textarea
            value={nota}
            onChange={(e) => onNota(e.target.value.slice(0, 300))}
            rows={2}
            placeholder="Ej. no incluye cargador, es de 128GB, 14 kilates…"
            className="w-full resize-none rounded-2xl border border-titanio-600 bg-titanio-900 px-4 py-3 text-base text-titanio-100 placeholder:text-titanio-500 focus:border-naranja-500 focus:outline-none"
          />
        </label>
        <div className="-mx-1 flex flex-wrap gap-2">
          {SUGERENCIAS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => agregar(s)}
              className="rounded-full border border-titanio-600 bg-titanio-850 px-3 py-1.5 text-xs text-titanio-300 hover:border-naranja-500/60 hover:text-titanio-100"
            >
              + {s}
            </button>
          ))}
        </div>

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <button
            type="button"
            onClick={onAnalizar}
            className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-naranja-500 text-lg font-semibold text-titanio-950 shadow-lg shadow-naranja-500/20 transition active:scale-[0.98] hover:bg-naranja-400"
          >
            <Sparkles className="size-6" /> Analizar y valuar
          </button>
          <button
            type="button"
            onClick={onCambiar}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-titanio-600 text-titanio-200 hover:bg-titanio-850"
          >
            <ArrowLeft className="size-4" /> Cambiar foto
          </button>
        </div>
      </div>
    </section>
  );
}
