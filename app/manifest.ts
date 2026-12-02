import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Valuador Instan — ¿Cuánto vale?",
    short_name: "Valuador",
    description: "Fotografía un artículo y estima su valor comercial en MXN con precios reales de internet.",
    lang: "es-MX",
    start_url: "/?origen=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0b0d",
    theme_color: "#0a0b0d",
    categories: ["shopping", "finance", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Nueva valuación", short_name: "Valuar", url: "/?origen=atajo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
