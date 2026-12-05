"use client";

import { AlertTriangle, History, Loader2, ScanSearch, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Analizando from "@/components/Analizando";
import AvisoConfig from "@/components/AvisoConfig";
import BotonInstalar from "@/components/BotonInstalar";
import Captura from "@/components/Captura";
import Historial from "@/components/Historial";
import Resultado from "@/components/Resultado";
import VistaPrevia from "@/components/VistaPrevia";
import { consultarEstado, solicitarValuacion } from "@/lib/cliente/api";
import { MAX_FOTOS, comprimirImagen, type ImagenComprimida } from "@/lib/cliente/comprimir";
import {
  borrarHistorial,
  eliminarDeHistorial,
  guardarEnHistorial,
  listarHistorial,
  usaSupabase,
  type RegistroHistorial,
} from "@/lib/cliente/historial";
import type { EstadoServicio, PasoPipeline, RespuestaValuacion } from "@/lib/tipos";

type Vista = "valuar" | "historial";

type Etapa =
  | { tipo: "captura" }
  | { tipo: "vista_previa" }
  | { tipo: "analizando"; paso: PasoPipeline; detalle?: string }
  | { tipo: "resultado"; respuesta: RespuestaValuacion; miniaturas: string[]; nota: string };

export default function Inicio() {
  const [vista, setVista] = useState<Vista>("valuar");
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "captura" });
  const [imagenes, setImagenes] = useState<ImagenComprimida[]>([]);
  const [procesando, setProcesando] = useState(false);
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoServicio | null>(null);
  const [historial, setHistorial] = useState<RegistroHistorial[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    consultarEstado().then(setEstado);
    listarHistorial()
      .then(setHistorial)
      .finally(() => setCargandoHistorial(false));
  }, []);

  // Desplaza arriba al cambiar de pantalla (útil en móvil).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [etapa.tipo, vista]);

  const reiniciar = useCallback(() => {
    abortRef.current?.abort();
    setImagenes([]);
    setNota("");
    setError(null);
    setEtapa({ tipo: "captura" });
  }, []);

  /** Comprime y agrega fotos (desde cámara, galería, arrastrar o pegar) respetando el máximo. */
  const agregarArchivos = useCallback(
    async (archivos: File[]) => {
      setError(null);
      const espacio = MAX_FOTOS - imagenes.length;
      if (espacio <= 0) {
        setError(`Máximo ${MAX_FOTOS} fotos por valuación.`);
        return;
      }
      const lote = archivos.slice(0, espacio);
      setEtapa({ tipo: "vista_previa" });
      setProcesando(true);
      const nuevas: ImagenComprimida[] = [];
      const fallidas: string[] = [];
      for (const archivo of lote) {
        try {
          nuevas.push(await comprimirImagen(archivo));
        } catch {
          fallidas.push(archivo.name || "foto");
        }
      }
      setProcesando(false);
      setImagenes((prev) => {
        const total = [...prev, ...nuevas].slice(0, MAX_FOTOS);
        if (total.length === 0) setEtapa({ tipo: "captura" });
        return total;
      });
      const avisos: string[] = [];
      if (archivos.length > espacio) avisos.push(`Sólo se agregaron ${espacio} foto(s): el máximo es ${MAX_FOTOS}.`);
      if (fallidas.length) avisos.push(`No se pudo leer: ${fallidas.join(", ")}. Usa JPG, PNG o WEBP.`);
      if (avisos.length) setError(avisos.join(" "));
    },
    [imagenes.length],
  );

  const quitarImagen = useCallback((id: string) => {
    setImagenes((prev) => {
      const resto = prev.filter((i) => i.id !== id);
      if (resto.length === 0) setEtapa({ tipo: "captura" });
      return resto;
    });
  }, []);

  const analizar = useCallback(async () => {
    if (imagenes.length === 0) return;
    setError(null);
    const controlador = new AbortController();
    abortRef.current = controlador;
    const notaFinal = nota.trim();
    const miniaturas = imagenes.map((i) => i.miniatura);
    setEtapa({ tipo: "analizando", paso: "identificacion" });
    try {
      const respuesta = await solicitarValuacion(
        imagenes.map((i) => i.dataUrl),
        notaFinal,
        (paso, detalle) => setEtapa({ tipo: "analizando", paso, detalle }),
        controlador.signal,
      );
      setEtapa({ tipo: "resultado", respuesta, miniaturas, nota: notaFinal });
      const registro = await guardarEnHistorial({ miniatura: miniaturas[0], miniaturas, nota: notaFinal, respuesta });
      setHistorial((h) => [registro, ...h.filter((r) => r.id !== registro.id)]);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError((e as Error).message);
      setEtapa({ tipo: "vista_previa" });
    }
  }, [imagenes, nota]);

  const abrirRegistro = (r: RegistroHistorial) => {
    setEtapa({ tipo: "resultado", respuesta: r.respuesta, miniaturas: r.miniaturas?.length ? r.miniaturas : [r.miniatura], nota: r.nota });
    setVista("valuar");
  };

  const pestana = (id: Vista, etiqueta: string, Icono: typeof History) => {
    const activa = vista === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => setVista(id)}
        aria-current={activa ? "page" : undefined}
        className={`relative flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition sm:flex-none sm:px-4 ${
          activa ? "bg-naranja-500/15 text-naranja-400" : "text-titanio-400 hover:text-titanio-200"
        }`}
      >
        <Icono className="size-5 sm:size-4" />
        {etiqueta}
        {id === "historial" && historial.length > 0 && (
          <span className="rounded-full bg-titanio-700 px-1.5 text-[0.65rem] text-titanio-200">{historial.length}</span>
        )}
      </button>
    );
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="pt-seguro sticky top-0 z-20 border-b border-white/5 bg-titanio-950/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={() => {
              setVista("valuar");
              reiniciar();
            }}
            className="flex items-center gap-2.5"
          >
            <span className="boton-primario grid size-9 place-items-center rounded-xl">
              <ScanSearch className="size-5" strokeWidth={2.4} />
            </span>
            <span className="text-[1.05rem] font-bold tracking-tight">
              Valuador<span className="font-medium text-titanio-400"> Instan</span>
            </span>
          </button>
          <nav className="vidrio hidden items-center gap-1 rounded-full p-1 sm:flex">
            {pestana("valuar", "Valuar", ScanSearch)}
            {pestana("historial", "Historial", History)}
          </nav>
          <BotonInstalar />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 pt-4 pb-32 sm:pb-10">
        {estado && <AvisoConfig estado={estado} />}

        {error && (
          <div role="alert" className="animate-entrada flex gap-3 rounded-2xl bg-red-500/10 p-4 text-sm text-red-200 ring-1 ring-red-500/30">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <p className="flex-1">{error}</p>
            <button type="button" onClick={() => setError(null)} aria-label="Cerrar aviso" className="-m-1 p-1 text-red-300/70">
              <X className="size-4" />
            </button>
          </div>
        )}

        {vista === "historial" ? (
          <Historial
            registros={historial}
            cargando={cargandoHistorial}
            nube={usaSupabase()}
            onAbrir={abrirRegistro}
            onEliminar={async (id) => {
              await eliminarDeHistorial(id);
              setHistorial((h) => h.filter((r) => r.id !== id));
            }}
            onVaciar={async () => {
              await borrarHistorial();
              setHistorial([]);
            }}
          />
        ) : etapa.tipo === "vista_previa" && imagenes.length === 0 && procesando ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-titanio-300">
            <Loader2 className="size-8 animate-spin text-naranja-500" />
            Optimizando fotos…
          </div>
        ) : etapa.tipo === "vista_previa" && imagenes.length > 0 ? (
          <VistaPrevia
            imagenes={imagenes}
            procesando={procesando}
            nota={nota}
            onNota={setNota}
            onAgregar={agregarArchivos}
            onQuitar={quitarImagen}
            onAnalizar={analizar}
            onDescartar={reiniciar}
          />
        ) : etapa.tipo === "analizando" ? (
          <Analizando
            miniaturas={imagenes.map((i) => i.miniatura)}
            paso={etapa.paso}
            detalle={etapa.detalle}
            onCancelar={() => {
              abortRef.current?.abort();
              setEtapa({ tipo: "vista_previa" });
            }}
          />
        ) : etapa.tipo === "resultado" ? (
          <Resultado respuesta={etapa.respuesta} miniaturas={etapa.miniaturas} nota={etapa.nota} onNueva={reiniciar} />
        ) : (
          <Captura onArchivos={agregarArchivos} />
        )}
      </main>

      {/* Barra inferior flotante para uso con una mano (móvil) */}
      <nav className="pb-seguro fixed inset-x-0 bottom-0 z-20 px-4 sm:hidden">
        <div className="vidrio-fuerte mx-auto flex max-w-sm gap-1 rounded-full p-1.5 shadow-2xl shadow-black/60">
          {pestana("valuar", "Valuar", ScanSearch)}
          {pestana("historial", "Historial", History)}
        </div>
      </nav>
    </div>
  );
}
