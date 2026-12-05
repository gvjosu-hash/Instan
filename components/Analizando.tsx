"use client";

import { Calculator, Check, Eye, Globe, Loader2 } from "lucide-react";
import type { PasoPipeline } from "@/lib/tipos";

const PASOS: { id: PasoPipeline; titulo: string; texto: string; Icono: typeof Eye }[] = [
  { id: "identificacion", titulo: "Identificando el artículo", texto: "Marca, modelo y estado físico", Icono: Eye },
  { id: "busqueda", titulo: "Buscando precios en vivo", texto: "Mercado Libre, Amazon MX, Marketplace…", Icono: Globe },
  { id: "valuacion", titulo: "Calculando la valuación", texto: "Rango ajustado al estado observado", Icono: Calculator },
];

interface Props {
  miniaturas: string[];
  paso: PasoPipeline;
  detalle?: string;
  onCancelar: () => void;
}

export default function Analizando({ miniaturas, paso, detalle, onCancelar }: Props) {
  const actual = PASOS.findIndex((p) => p.id === paso);

  return (
    <section className="animate-entrada flex flex-1 flex-col items-center justify-center gap-8 py-6" aria-live="polite">
      {/* Fotos apiladas con escaneo */}
      <div className="relative h-40 w-40">
        {miniaturas.slice(0, 3).reverse().map((m, i, arr) => {
          const nivel = arr.length - 1 - i; // 0 = frente
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={m.slice(-24) + i}
              src={m}
              alt=""
              style={{ transform: `rotate(${nivel === 0 ? 0 : nivel === 1 ? -7 : 7}deg) translateY(${nivel * -4}px)` }}
              className={`absolute inset-0 size-full rounded-3xl object-cover ring-1 ring-titanio-600 ${nivel === 0 ? "opacity-90" : "opacity-40"}`}
            />
          );
        })}
        <div className="absolute inset-0 overflow-hidden rounded-3xl">
          <span className="animate-escaneo absolute inset-x-0 h-0.5 bg-naranja-500 shadow-[0_0_16px_3px_rgb(255_107_19/0.6)]" />
        </div>
        {miniaturas.length > 1 && (
          <span className="absolute -right-2 -bottom-2 grid size-9 place-items-center rounded-full bg-naranja-500 text-sm font-bold text-titanio-950 ring-4 ring-titanio-950">
            {miniaturas.length}
          </span>
        )}
      </div>

      <ol className="w-full max-w-sm space-y-3">
        {PASOS.map(({ id, titulo, texto, Icono }, i) => {
          const hecho = i < actual;
          const activo = i === actual;
          return (
            <li
              key={id}
              className={`superficie flex items-center gap-4 rounded-2xl px-4 py-3.5 transition-opacity ${
                activo ? "ring-1 ring-naranja-500/50" : hecho ? "" : "opacity-45"
              }`}
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-full ${
                  hecho ? "bg-precio-fuerte/15 text-precio" : activo ? "bg-naranja-500/15 text-naranja-500" : "bg-titanio-800 text-titanio-400"
                }`}
              >
                {hecho ? <Check className="size-5" /> : activo ? <Loader2 className="size-5 animate-spin" /> : <Icono className="size-5" />}
              </span>
              <div className="min-w-0">
                <p className="font-medium text-titanio-100">{titulo}</p>
                <p className="truncate text-sm text-titanio-400">{activo && detalle ? detalle : texto}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <button type="button" onClick={onCancelar} className="text-sm text-titanio-400 underline-offset-4 hover:text-titanio-200 hover:underline">
        Cancelar
      </button>
    </section>
  );
}
