"use client";

import { useEffect } from "react";

/** Registra el service worker (sólo en producción para no interferir con HMR). */
export default function RegistroSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((e) => console.warn("SW no registrado:", e));
  }, []);
  return null;
}
