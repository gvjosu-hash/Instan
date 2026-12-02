import type { Metadata, Viewport } from "next";
import RegistroSW from "@/components/RegistroSW";
import "./globals.css";

export const metadata: Metadata = {
  title: "Valuador Instan · ¿Cuánto vale?",
  description: "Toma una foto de cualquier artículo y obtén su valor comercial estimado en pesos mexicanos con precios reales de internet.",
  applicationName: "Valuador Instan",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Valuador", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0b0d",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body className="font-sans antialiased">
        {children}
        <RegistroSW />
      </body>
    </html>
  );
}
