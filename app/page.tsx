"use client";

import { AlertTriangle, History, Loader2, ScanSearch } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Analizando from "@/components/Analizando";
import AvisoConfig from "@/components/AvisoConfig";
import BotonInstalar from "@/components/BotonInstalar";
import Captura from "@/components/Captura";
import Historial from "@/components/Historial";
import Resultado from "@/components/Resultado";
import VistaPrevia from "@/components/VistaPrevia";
import { consultarEstado, solicitarValuacion } from "@/lib/cliente/api";
import { comprimirImagen, type ImagenComprimida } from "@/lib/cliente/comprimir";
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
  | { tipo: "comprimiendo" }
  | { tipo: "vista_previa" }
  | { tipo: "analizando"; paso: PasoPipeline; detalle?: string }
  | { tipo: "resultado"; respuesta: RespuestaValuacion; miniatura: string; nota: string };

export default function Inicio() {
  const [vista, setVista] = useState<Vista>("valuar");
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "captura" });
  const [imagen, setImagen] = useState<ImagenComprimida | null>(null);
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
    setImagen(null);
    setNota("");
    setError(null);
    setEtapa({ tipo: "captura" });
  }, []);

  const alRecibirArchivo = useCallback(async (archivo: File) => {
    setError(null);
    setEtapa({ tipo: "comprimiendo" });
    try {
      const comprimida = await comprimirImagen(archivo);
      setImagen(comprimida);
      setEtapa({ tipo: "vista_previa" });
    } catch (e) {
      setError((e as Error).message || "No se pudo leer la imagen.");
      setEtapa({ tipo: "captura" });
    }
  }, []);

  const analizar = useCallback(async () => {
    if (!imagen) return;
    setError(null);
    const controlador = new AbortController();
    abortRef.current = controlador;
    const notaFinal = nota.trim();
    setEtapa({ tipo: "analizando", paso: "identificacion" });
    try {
      const respuesta = await solicitarValuacion(
        imagen.dataUrl,
        notaFinal,
        (paso, detalle) => setEtapa({ tipo: "analizando", paso, detalle }),
        controlador.signal,
      );
      setEtapa({ tipo: "resultado", respuesta, miniatura: imagen.miniatura, nota: notaFinal });
      const registro = await guardarEnHistorial({ miniatura: imagen.miniatura, nota: notaFinal, respuesta });
      setHistorial((h) => [registro, ...h.filter((r) => r.id !== registro.id)]);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError((e as Error).message);
      setEtapa({ tipo: "vista_previa" });
    }
  }, [imagen, nota]);

  const abrirRegistro = (r: RegistroHistorial) => {
    setEtapa({ tipo: "resultado", respuesta: r.respuesta, miniatura: r.miniatura, nota: r.nota });
    setVista("valuar");
  };

  const pestana = (id: Vista, etiqueta: string, Icono: typeof History) => (
    <button
      key={id}
      type="button"
      onClick={() => setVista(id)}
      aria-current={vista === id ? "page" : undefined}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium sm:flex-none sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-sm ${
        vista === id ? "text-naranja-500 sm:bg-titanio-800" : "text-titanio-400 hover:text-titanio-200"
      }`}
    >
      <Icono className="size-6 sm:size-4" />
      {etiqueta}
      {id === "historial" && historial.length > 0 && (
        <span className="hidden rounded-full bg-titanio-700 px-1.5 text-[0.65rem] text-titanio-200 sm:inline">{historial.length}</span>
      )}
    </button>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="pt-seguro sticky top-0 z-20 border-b border-titanio-800 bg-titanio-950/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <button type="button" onClick={() => { setVista("valuar"); reiniciar(); }} className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-naranja-500 text-titanio-950">
              <ScanSearch className="size-5" strokeWidth={2.4} />
            </span>
            <span className="text-[1.05rem] font-semibold tracking-tight">
              Valuador<span className="text-titanio-400">·Instan</span>
            </span>
          </button>
          <nav className="hidden items-center gap-1 sm:flex">
            {pestana("valuar", "Valuar", ScanSearch)}
            {pestana("historial", "Historial", History)}
          </nav>
          <BotonInstalar />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 pt-4 pb-28 sm:pb-10">
        {estado && <AvisoConfig estado={estado} />}

        {error && (
          <div role="alert" className="flex gap-3 rounded-2xl bg-red-500/10 p-4 text-sm text-red-200 ring-1 ring-red-500/30">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <p>{error}</p>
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
        ) : etapa.tipo === "captura" ? (
          <Captura onArchivo={alRecibirArchivo} />
        ) : etapa.tipo === "comprimiendo" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-titanio-300">
            <Loader2 className="size-8 animate-spin text-naranja-500" />
            Optimizando imagen…
          </div>
        ) : etapa.tipo === "vista_previa" && imagen ? (
          <VistaPrevia imagen={imagen} nota={nota} onNota={setNota} onAnalizar={analizar} onCambiar={reiniciar} />
        ) : etapa.tipo === "analizando" && imagen ? (
          <Analizando miniatura={imagen.miniatura} paso={etapa.paso} detalle={etapa.detalle} onCancelar={() => { abortRef.current?.abort(); setEtapa({ tipo: "vista_previa" }); }} />
        ) : etapa.tipo === "resultado" ? (
          <Resultado respuesta={etapa.respuesta} miniatura={etapa.miniatura} nota={etapa.nota} onNueva={reiniciar} />
        ) : (
          <Captura onArchivo={alRecibirArchivo} />
        )}
      </main>

      {/* Barra inferior para uso con una mano (móvil) */}
      <nav className="pb-seguro fixed inset-x-0 bottom-0 z-20 flex border-t border-titanio-800 bg-titanio-950/95 px-6 pt-1 backdrop-blur sm:hidden">
        {pestana("valuar", "Valuar", ScanSearch)}
        {pestana("historial", "Historial", History)}
      </nav>
    </div>
  );
}
