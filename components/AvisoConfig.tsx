"use client";

import { KeyRound } from "lucide-react";
import type { EstadoServicio } from "@/lib/tipos";

export default function AvisoConfig({ estado }: { estado: EstadoServicio }) {
  if (estado.listo) return null;
  return (
    <div className="flex gap-3 rounded-2xl bg-amber-400/10 p-4 text-sm text-amber-200 ring-1 ring-amber-400/30">
      <KeyRound className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-medium">Falta configurar el servidor</p>
        <p className="mt-0.5 text-amber-200/80">
          Falta {estado.faltantes.join(", ")}. En tu PC, dentro de la carpeta del proyecto, ejecuta{" "}
          <code className="rounded bg-black/30 px-1 font-mono">npm run configurar</code> y luego reinicia{" "}
          <code className="rounded bg-black/30 px-1 font-mono">npm run dev:red</code>.
        </p>
      </div>
    </div>
  );
}
