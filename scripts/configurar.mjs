#!/usr/bin/env node
/**
 * Asistente de configuración: crea o actualiza .env.local en la raíz del proyecto.
 *
 *   npm run configurar
 *   npm run configurar -- --gemini=TU_LLAVE --tavily=TU_LLAVE_TAVILY   (sin preguntas)
 *
 * - Prueba la llave de Gemini y elige un modelo que responda con tu cuenta.
 * - Revisa si la llave tiene cuota para Google Search (búsqueda en vivo).
 * - Prueba la llave de Tavily si la proporcionas.
 * - Conserva cualquier otra variable que ya tengas en .env.local.
 * Sólo usa módulos de Node (no requiere dependencias).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVO = join(RAIZ, ".env.local");
const API = "https://generativelanguage.googleapis.com/v1beta";
const CANDIDATOS = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.1-flash-lite"];

const verde = (t) => `\x1b[32m${t}\x1b[0m`;
const amarillo = (t) => `\x1b[33m${t}\x1b[0m`;
const rojo = (t) => `\x1b[31m${t}\x1b[0m`;
const gris = (t) => `\x1b[90m${t}\x1b[0m`;

function argumento(nombre) {
  const a = process.argv.find((x) => x.startsWith(`--${nombre}=`));
  return a ? a.slice(nombre.length + 3).trim() : undefined;
}

function leerEnvExistente() {
  if (!existsSync(ARCHIVO)) return new Map();
  const mapa = new Map();
  for (const linea of readFileSync(ARCHIVO, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linea);
    if (m) mapa.set(m[1], m[2].replace(/^["']|["']$/g, ""));
  }
  return mapa;
}

async function llamarGemini(llave, modelo, conBusqueda) {
  const cuerpo = {
    contents: [{ role: "user", parts: [{ text: conBusqueda ? "precio taladro Truper México" : "Responde sólo: ok" }] }],
    ...(conBusqueda ? { tools: [{ google_search: {} }] } : {}),
  };
  const r = await fetch(`${API}/models/${modelo}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": llave },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(30_000),
  });
  const datos = await r.json().catch(() => ({}));
  return { estado: r.status, mensaje: datos?.error?.message ?? "" };
}

async function elegirModelo(llave) {
  let ultimo = null;
  for (const modelo of CANDIDATOS) {
    process.stdout.write(gris(`  probando ${modelo}… `));
    const r = await llamarGemini(llave, modelo, false);
    if (r.estado === 200) {
      console.log(verde("responde"));
      return { modelo };
    }
    console.log(amarillo(`${r.estado}`));
    ultimo = r;
    if (r.estado === 400 || r.estado === 401 || r.estado === 403) break; // llave inválida: no tiene caso seguir
  }
  return { error: ultimo };
}

async function probarTavily(llave) {
  const r = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${llave}` },
    body: JSON.stringify({ query: "precio taladro Truper", max_results: 1 }),
    signal: AbortSignal.timeout(30_000),
  });
  return r.status;
}

async function main() {
  console.log("\n🔧 Configuración del Valuador\n");
  const env = leerEnvExistente();
  const rl = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  const preguntar = async (texto, actual) => {
    if (!rl) return actual ?? "";
    const sufijo = actual ? gris(` [Enter para conservar ${actual.slice(0, 6)}…]`) : "";
    const r = (await rl.question(`${texto}${sufijo}: `)).trim();
    return r || actual || "";
  };

  // 1) Gemini
  let gemini = argumento("gemini") ?? (await preguntar("Llave de Gemini (aistudio.google.com/apikey)", env.get("GEMINI_API_KEY")));
  if (!gemini) {
    console.log(rojo("\n✖ Necesitas una llave de Gemini. Créala en https://aistudio.google.com/apikey\n"));
    rl?.close();
    process.exit(1);
  }
  console.log("\nProbando la llave de Gemini…");
  const eleccion = await elegirModelo(gemini);
  if (!eleccion.modelo) {
    console.log(rojo(`\n✖ La llave no funcionó: ${eleccion.error?.mensaje || "sin respuesta"}`));
    console.log("  Revisa que la copiaste completa (sin espacios) y que pertenece a Google AI Studio.\n");
    rl?.close();
    process.exit(1);
  }
  env.set("GEMINI_API_KEY", gemini);
  env.set("GEMINI_MODEL", eleccion.modelo);
  console.log(verde(`✔ Llave válida. Modelo elegido: ${eleccion.modelo}`));

  // 2) ¿Tiene cuota de Google Search?
  process.stdout.write("Revisando si tu cuenta puede usar Google Search… ");
  const busqueda = await llamarGemini(gemini, eleccion.modelo, true);
  const conGoogleSearch = busqueda.estado === 200;
  console.log(conGoogleSearch ? verde("sí") : amarillo(`no (${busqueda.estado})`));

  // 3) Tavily (opcional)
  let tavily = argumento("tavily") ?? env.get("TAVILY_API_KEY") ?? "";
  if (rl) {
    const recomendacion = conGoogleSearch ? "opcional" : "recomendada: sin ella no habrá precios en vivo";
    tavily = await preguntar(`Llave de Tavily, ${recomendacion} (app.tavily.com, Enter para omitir)`, tavily || undefined);
  }
  if (tavily) {
    process.stdout.write("Probando la llave de Tavily… ");
    const estado = await probarTavily(tavily).catch(() => 0);
    if (estado === 200) {
      console.log(verde("válida"));
      env.set("TAVILY_API_KEY", tavily);
    } else {
      console.log(rojo(`no funcionó (${estado || "sin conexión"}); no se guardó`));
      tavily = "";
    }
  }
  rl?.close();

  // 4) Escribir .env.local
  const lineas = ["# Generado por `npm run configurar`. No subas este archivo a Git.", ...[...env].map(([k, v]) => `${k}=${v}`)];
  writeFileSync(ARCHIVO, lineas.join("\n") + "\n", { encoding: "utf8", mode: 0o600 });
  console.log(verde(`\n✔ Guardado en ${ARCHIVO}`));

  const modo = tavily
    ? "precios en vivo con Tavily"
    : conGoogleSearch
      ? "precios en vivo con Google Search"
      : "estimación con IA a partir de la descripción de la foto (sin precios en vivo)";
  console.log(`  Modo de valuación: ${modo}`);
  console.log(`\nAhora reinicia el servidor:  ${verde("npm run dev:red")}\n`);
}

main().catch((e) => {
  console.error(rojo(`\n✖ Error: ${e?.message ?? e}\n`));
  process.exit(1);
});
