"use client";

import { ChevronRight, Cloud, History, Trash2 } from "lucide-react";
import { fecha, mxn } from "@/lib/cliente/formato";
import type { RegistroHistorial } from "@/lib/cliente/historial";

interface Props {
  registros: RegistroHistorial[];
  cargando: boolean;
  nube: boolean;
  onAbrir: (r: RegistroHistorial) => void;
  onEliminar: (id: string) => void;
  onVaciar: () => void;
}

export default function Historial({ registros, cargando, nube, onAbrir, onEliminar, onVaciar }: Props) {
  return (
    <section className="animate-entrada flex flex-1 flex-col gap-4">
      <div className="flex items-end justify-between pt-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Historial</h1>
          <p className="flex items-center gap-1.5 text-sm text-titanio-400">
            {nube ? <Cloud className="size-3.5" /> : null}
            {registros.length} valuacion{registros.length === 1 ? "" : "es"} · {nube ? "sincronizado con Supabase" : "guardado en este dispositivo"}
          </p>
        </div>
        {registros.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (confirm("¿Borrar todo el historial?")) onVaciar();
            }}
            className="rounded-xl px-3 py-2 text-sm text-red-300 hover:bg-red-500/10"
          >
            Vaciar
          </button>
        )}
      </div>

      {cargando ? (
        <ul className="space-y-3">
          {[0, 1, 2].map((n) => (
            <li key={n} className="superficie h-24 animate-pulse rounded-2xl" />
          ))}
        </ul>
      ) : registros.length === 0 ? (
        <div className="superficie flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl p-8 text-center">
          <History className="size-10 text-titanio-500" />
          <p className="text-titanio-300">Aún no has valuado artículos.</p>
          <p className="text-sm text-titanio-500">Tus valuaciones aparecerán aquí con su foto, rango de precio y enlaces.</p>
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {registros.map((r) => {
            const v = r.respuesta.valuacion;
            return (
              <li key={r.id} className="superficie flex items-center gap-3 rounded-2xl p-3">
                <button type="button" onClick={() => onAbrir(r)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <div className="relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.miniatura} alt="" className="size-16 rounded-xl object-cover ring-1 ring-titanio-600" />
                    {(r.miniaturas?.length ?? 1) > 1 && (
                      <span className="absolute -right-1 -bottom-1 rounded-full bg-titanio-950 px-1.5 text-[0.6rem] font-bold text-titanio-200 ring-1 ring-titanio-600">
                        ×{r.miniaturas!.length}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-titanio-100">{v.nombre_articulo}</p>
                    <p className="text-sm font-semibold text-precio">
                      {v.valor_estimado_usado.maximo > 0
                        ? `${mxn(v.valor_estimado_usado.minimo)} – ${mxn(v.valor_estimado_usado.maximo)}`
                        : "Sin datos suficientes"}
                    </p>
                    <p className="truncate text-xs text-titanio-500">
                      {fecha(r.fecha)} · {v.fuentes.length} fuentes · confianza {v.nivel_confianza.toLowerCase()}
                    </p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-titanio-500" />
                </button>
                <button
                  type="button"
                  aria-label={`Eliminar ${v.nombre_articulo}`}
                  onClick={() => onEliminar(r.id)}
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-titanio-400 hover:bg-red-500/10 hover:text-red-300"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
