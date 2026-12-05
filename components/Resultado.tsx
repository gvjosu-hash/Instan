"use client";

import {
  BadgeCheck,
  Camera,
  Check,
  ClipboardCopy,
  ExternalLink,
  Gauge,
  Info,
  Search,
  Share2,
  Sparkles,
  Tag,
} from "lucide-react";
import { useState } from "react";
import { fecha, mxn, resumenTexto } from "@/lib/cliente/formato";
import type { NivelConfianza, RespuestaValuacion } from "@/lib/tipos";

const ESTILO_CONFIANZA: Record<NivelConfianza, string> = {
  Alto: "bg-precio-fuerte/15 text-precio ring-precio-fuerte/40",
  Medio: "bg-amber-400/10 text-amber-300 ring-amber-400/30",
  Bajo: "bg-red-500/10 text-red-300 ring-red-500/30",
};

const ESTILO_ESTADO: Record<string, string> = {
  nuevo: "text-precio",
  "buen estado": "text-titanio-100",
  desgastado: "text-amber-300",
};

interface Props {
  respuesta: RespuestaValuacion;
  miniaturas: string[];
  nota: string;
  onNueva: () => void;
}

/** Barra visual del rango: mínimo y máximo en los extremos, promedio marcado y precio nuevo como referencia. */
function BarraRango({ minimo, promedio, maximo, nuevo }: { minimo: number; promedio: number; maximo: number; nuevo: number | null }) {
  const tope = Math.max(maximo, nuevo ?? 0) * 1.05 || 1;
  const pct = (n: number) => `${Math.min(100, Math.max(0, (n / tope) * 100))}%`;
  return (
    <div className="mt-5">
      <div className="relative h-2.5 rounded-full bg-titanio-800">
        <div
          className="absolute inset-y-0 rounded-full bg-gradient-to-r from-precio-fuerte/70 to-precio"
          style={{ left: pct(minimo), width: `calc(${pct(maximo)} - ${pct(minimo)})` }}
        />
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-4 ring-precio/40"
          style={{ left: pct(promedio) }}
          title="Promedio"
        />
        {nuevo && nuevo > 0 && (
          <span className="absolute -top-1 h-4.5 w-0.5 -translate-x-1/2 rounded bg-naranja-400" style={{ left: pct(nuevo) }} title="Nuevo" />
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.7rem] text-titanio-400">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-4 rounded-full bg-precio" /> Rango usado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-white ring-2 ring-precio/40" /> Promedio
        </span>
        {nuevo && nuevo > 0 ? (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-0.5 rounded bg-naranja-400" /> Precio nuevo
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default function Resultado({ respuesta, miniaturas, nota, onNueva }: Props) {
  const miniatura = miniaturas[0] ?? "";
  const { valuacion: v, identificacion: i, meta } = respuesta;
  const [copiado, setCopiado] = useState(false);
  const sinValor = v.valor_estimado_usado.maximo === 0;
  const esEstimacion = meta.modo === "estimacion_modelo";

  const copiar = async () => {
    const texto = resumenTexto(respuesta, nota);
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      // Respaldo para contextos no seguros (http en red local)
      const area = document.createElement("textarea");
      area.value = texto;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2200);
  };

  const compartir = async () => {
    const texto = resumenTexto(respuesta, nota);
    if (navigator.share) {
      await navigator.share({ title: v.nombre_articulo, text: texto }).catch(() => undefined);
    } else {
      await copiar();
    }
  };

  const busquedaML = `https://listado.mercadolibre.com.mx/${encodeURIComponent(
    i.query_busqueda_optimizada.trim().replace(/\s+/g, "-"),
  )}`;

  return (
    <section className="flex flex-col gap-4 pb-2 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-6">
      <div className="flex flex-col gap-4">
        {/* Tarjeta principal */}
        <article className="tarjeta-precio animate-entrada overflow-hidden rounded-[1.75rem]">
          <div className="flex gap-4 p-4 pb-0">
            <div className="relative shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={miniatura} alt="" className="size-20 rounded-2xl object-cover ring-1 ring-titanio-600" />
              {miniaturas.length > 1 && (
                <span className="absolute -right-1.5 -bottom-1.5 rounded-full bg-titanio-950 px-1.5 py-0.5 text-[0.65rem] font-bold text-titanio-100 ring-1 ring-titanio-600">
                  {miniaturas.length} fotos
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium tracking-wider text-naranja-500 uppercase">{i.categoria}</p>
              <h2 className="mt-0.5 text-lg leading-snug font-semibold text-titanio-100">{v.nombre_articulo}</h2>
              <span
                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${ESTILO_CONFIANZA[v.nivel_confianza]}`}
              >
                <Gauge className="size-3.5" /> Confianza {v.nivel_confianza.toLowerCase()}
              </span>
            </div>
          </div>

          <div className="p-5 pt-5">
            {esEstimacion && (
              <p className="mb-3 flex items-start gap-2 rounded-xl bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-amber-200 ring-1 ring-amber-400/30">
                <Sparkles className="mt-0.5 size-3.5 shrink-0" />
                Estimación de la IA a partir de la descripción {miniaturas.length > 1 ? "de las fotos" : "de la foto"}, sin precios en vivo. Verifica con los enlaces de búsqueda.
              </p>
            )}
            <p className="text-sm text-titanio-400">Valor estimado usado</p>
            {sinValor ? (
              <p className="mt-1 text-2xl font-semibold text-titanio-200">Sin datos suficientes</p>
            ) : (
              <>
                <p className="texto-degradado mt-1 text-[2.3rem] leading-none font-extrabold tracking-tight sm:text-5xl">
                  {mxn(v.valor_estimado_usado.minimo)}
                  <span className="mx-1.5 text-titanio-500 [-webkit-text-fill-color:currentColor]">–</span>
                  {mxn(v.valor_estimado_usado.maximo)}
                </p>
                <BarraRango
                  minimo={v.valor_estimado_usado.minimo}
                  promedio={v.valor_estimado_usado.promedio}
                  maximo={v.valor_estimado_usado.maximo}
                  nuevo={v.precio_nuevo_referencia}
                />
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-titanio-900/80 p-3 ring-1 ring-titanio-700">
                    <p className="flex items-center gap-1.5 text-xs text-titanio-400">
                      <span className="size-2 rounded-full bg-white ring-2 ring-precio/40" /> Promedio de mercado
                    </p>
                    <p className="text-xl font-semibold text-titanio-100">{mxn(v.valor_estimado_usado.promedio)}</p>
                  </div>
                  <div className="rounded-2xl bg-titanio-900/80 p-3 ring-1 ring-titanio-700">
                    <p className="flex items-center gap-1 text-xs text-titanio-400">
                      <Tag className="size-3 text-naranja-400" /> Nuevo (referencia)
                    </p>
                    <p className="text-xl font-semibold text-titanio-200">{mxn(v.precio_nuevo_referencia)}</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </article>

        {/* Desglose del estado detectado */}
        <article className="superficie animate-entrada rounded-[1.75rem] p-5 [animation-delay:80ms]">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-titanio-200">
            <BadgeCheck className="size-4 text-naranja-500" /> Lo que detecté {miniaturas.length > 1 ? `en ${miniaturas.length} fotos` : "en la foto"}
          </h3>
          {miniaturas.length > 1 && (
            <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 [scrollbar-width:none]">
              {miniaturas.map((m, n) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={n} src={m} alt={`Foto ${n + 1}`} className="size-14 shrink-0 rounded-xl object-cover ring-1 ring-titanio-600" />
              ))}
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-titanio-400">Marca</dt>
              <dd className="font-medium text-titanio-100">{i.marca || "—"}</dd>
            </div>
            <div>
              <dt className="text-titanio-400">Modelo</dt>
              <dd className="font-medium text-titanio-100">{i.modelo_exacto || "—"}</dd>
            </div>
            <div>
              <dt className="text-titanio-400">Estado físico</dt>
              <dd className={`font-medium first-letter:uppercase ${ESTILO_ESTADO[i.estado_fisico_aparente] ?? ""}`}>{i.estado_fisico_aparente}</dd>
            </div>
            <div>
              <dt className="text-titanio-400">Categoría</dt>
              <dd className="font-medium text-titanio-100">{i.categoria}</dd>
            </div>
            {i.detalles_estado && <p className="col-span-2 text-titanio-300">{i.detalles_estado}</p>}
            {i.descripcion && (
              <div className="col-span-2">
                <dt className="text-titanio-400">Descripción</dt>
                <dd className="mt-0.5 leading-relaxed text-titanio-200">{i.descripcion}</dd>
              </div>
            )}
            {nota && (
              <p className="col-span-2 rounded-xl bg-titanio-900 px-3 py-2 text-titanio-300 ring-1 ring-titanio-700">
                <span className="text-titanio-400">Tu nota:</span> {nota}
              </p>
            )}
          </dl>
          {v.justificacion && (
            <p className="mt-4 flex gap-2 border-t border-titanio-700 pt-4 text-sm leading-relaxed text-titanio-300">
              <Info className="mt-0.5 size-4 shrink-0 text-titanio-400" />
              {v.justificacion}
            </p>
          )}
        </article>
      </div>

      <div className="flex flex-col gap-4">
        {/* Comparables */}
        <article className="superficie animate-entrada rounded-[1.75rem] p-5 [animation-delay:160ms]">
          <h3 className="mb-1 text-sm font-semibold text-titanio-200">
            {esEstimacion ? "Verifica el precio en estas tiendas" : "Comparables encontrados en internet"}
          </h3>
          <p className="mb-3 text-xs text-titanio-400">
            {esEstimacion ? "Búsquedas listas con el artículo detectado." : "Toca para verificar el precio en la publicación original."}
          </p>
          {v.fuentes.length === 0 ? (
            <p className="text-sm text-titanio-400">No hubo fuentes verificables.</p>
          ) : (
            <ul className="divide-y divide-titanio-700">
              {v.fuentes.map((f) => (
                <li key={f.url}>
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="group flex items-center gap-3 py-3 active:opacity-70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm text-titanio-100 group-hover:text-naranja-400">{f.titulo}</p>
                      <p className="mt-0.5 truncate text-xs text-titanio-400">{f.dominio}</p>
                    </div>
                    <span className={`shrink-0 text-right text-sm font-semibold ${f.precio_encontrado ? "text-precio" : "text-titanio-500"}`}>
                      {f.precio_encontrado ? mxn(f.precio_encontrado) : esEstimacion ? "buscar" : "ver precio"}
                    </span>
                    <ExternalLink className="size-4 shrink-0 text-titanio-500 group-hover:text-naranja-400" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {!esEstimacion && (
          <a
            href={busquedaML}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-titanio-600 py-2.5 text-sm text-titanio-200 hover:bg-titanio-800"
          >
            <Search className="size-4" /> Buscar más en Mercado Libre
          </a>
          )}
        </article>

        {/* Acciones */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={copiar}
            className="boton-secundario flex h-14 items-center justify-center gap-2 rounded-2xl font-medium text-titanio-100 transition"
          >
            {copiado ? <Check className="size-5 text-precio" /> : <ClipboardCopy className="size-5" />}
            {copiado ? "¡Copiado!" : "Copiar resumen"}
          </button>
          <button
            type="button"
            onClick={compartir}
            className="boton-secundario flex h-14 items-center justify-center gap-2 rounded-2xl font-medium text-titanio-100 transition"
          >
            <Share2 className="size-5" /> Compartir
          </button>
        </div>
        <button
          type="button"
          onClick={onNueva}
          className="boton-primario flex h-16 w-full items-center justify-center gap-3 rounded-2xl text-lg font-bold transition"
        >
          <Camera className="size-6" /> Valuar otro artículo
        </button>

        <p className="text-center text-[0.7rem] leading-relaxed text-titanio-500">
          {fecha(meta.fecha)} · {(meta.duracion_ms / 1000).toFixed(1)} s · {meta.proveedor_vision === "gemini" ? "Gemini" : "Claude"} ·{" "}
          {esEstimacion
            ? "estimación sin búsqueda en vivo"
            : `${meta.resultados_analizados} resultados de ${
                meta.proveedor_busqueda === "tavily" ? "Tavily" : meta.proveedor_busqueda === "google-search-grounding" ? "Google Search" : "Claude Web Search"
              }`}
          <br />
          Estimación orientativa basada en publicaciones públicas; el precio final depende de la negociación.
        </p>
      </div>
    </section>
  );
}
