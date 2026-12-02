"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Muestra "Instalar" cuando el navegador ofrece instalar la PWA. */
export default function BotonInstalar() {
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);

  useEffect(() => {
    const alOfrecer = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacion);
    };
    const alInstalar = () => setEvento(null);
    window.addEventListener("beforeinstallprompt", alOfrecer);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alOfrecer);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  if (!evento) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        await evento.prompt();
        await evento.userChoice;
        setEvento(null);
      }}
      className="flex items-center gap-1.5 rounded-full border border-titanio-600 bg-titanio-850 px-3 py-1.5 text-xs font-medium text-titanio-200 hover:border-naranja-500/60"
    >
      <Download className="size-3.5" /> Instalar app
    </button>
  );
}
