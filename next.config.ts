import type { NextConfig } from "next";

/**
 * Orígenes permitidos para abrir el servidor de desarrollo desde otro
 * dispositivo de la red local (p. ej. tu celular Android en el mismo Wi-Fi).
 * Next.js bloquea por defecto los recursos de desarrollo pedidos desde una IP
 * distinta a localhost. Puedes añadir orígenes extra en DEV_ORIGINS separados
 * por comas (ej. "192.168.1.70,mi-pc.local").
 */
const origenesExtra = (process.env.DEV_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local", ...origenesExtra],
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
