// Genera los PNG de la PWA a partir de public/icons/icon.svg usando Playwright/Chromium.
// Uso: node scripts/generar-iconos.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const dir = join(process.cwd(), "public", "icons");
const svg = readFileSync(join(dir, "icon.svg"), "utf8");

const salidas = [
  { nombre: "icon-192.png", tam: 192, relleno: 0 },
  { nombre: "icon-512.png", tam: 512, relleno: 0 },
  { nombre: "apple-touch-icon.png", tam: 180, relleno: 0 },
  // Maskable: el contenido debe quedar dentro de la "zona segura" (80%).
  { nombre: "icon-maskable-512.png", tam: 512, relleno: 0.12 },
];

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
for (const { nombre, tam, relleno } of salidas) {
  await pagina.setViewportSize({ width: tam, height: tam });
  const pad = Math.round(tam * relleno);
  await pagina.setContent(
    `<html><body style="margin:0;background:#0a0b0d;display:grid;place-items:center;width:${tam}px;height:${tam}px">
      <div style="width:${tam - pad * 2}px;height:${tam - pad * 2}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div>
    </body></html>`,
  );
  await pagina.screenshot({ path: join(dir, nombre), omitBackground: relleno === 0 });
  console.log("✔", nombre);
}
await navegador.close();
