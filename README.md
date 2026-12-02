# Valuador Instan · ¿Cuánto vale?

PWA (Next.js App Router + Tailwind CSS) para **fotografiar o subir la imagen de un artículo físico y estimar su valor comercial actual en pesos mexicanos (MXN)** con precios reales encontrados en internet (Mercado Libre, Amazon México, Facebook Marketplace, casas de empeño, tiendas departamentales…).

- 📱 Mobile-first (Android, uso con una mano) y adaptable a escritorio.
- 📷 Cámara trasera directa (`capture="environment"`), galería, arrastrar y soltar o pegar con `Ctrl + V`.
- 🗜️ Compresión en el navegador (Canvas, máx. 1024 px de ancho, JPEG 0.8).
- 🔎 Pipeline de 3 pasos: **visión → búsqueda en vivo → valuación**, con progreso en tiempo real.
- 🔒 Las llaves sólo viven en el servidor (`/api/valuar`).
- 🕘 Historial en `localStorage` o en Supabase (opcional).
- ⬇️ Instalable como app (manifest + service worker).

---

## 1. Requisitos

- **Node.js 20.9 o superior** (recomendado 22 LTS) y npm.
- Al menos una llave de modelo multimodal:
  - `GEMINI_API_KEY` → https://aistudio.google.com/apikey, **o**
  - `ANTHROPIC_API_KEY` → https://console.anthropic.com/settings/keys
- Opcional (recomendado): `TAVILY_API_KEY` → https://app.tavily.com

## 2. Instalación

```bash
git clone <url-de-tu-repo> valuador
cd valuador
npm install
npm run configurar      # asistente: pide tu llave, la prueba y crea .env.local
```

`npm run configurar`:
- prueba tu llave de Gemini y elige un modelo que responda con tu cuenta;
- revisa si tu cuenta tiene cuota para Google Search;
- prueba tu llave de Tavily (opcional);
- escribe `.env.local` en la raíz del proyecto, conservando lo que ya tenías.

Manual: `cp .env.example .env.local` y edítalo.

> Next.js sólo lee `.env.local` al arrancar: **reinicia el servidor** después de configurar.

Combinaciones válidas en `.env.local`:

| Visión (Pasos A y C) | Búsqueda (Paso B) | Variables mínimas |
|---|---|---|
| Gemini `gemini-3.5-flash` | Google Search Grounding ⚠️ | `GEMINI_API_KEY` (requiere facturación activa) |
| Gemini | Tavily (filtrado a México) | `GEMINI_API_KEY` + `TAVILY_API_KEY` |
| Claude | Claude web search (servidor de Anthropic) | `ANTHROPIC_API_KEY` |
| Claude | Tavily | `ANTHROPIC_API_KEY` + `TAVILY_API_KEY` |

- Si tienes ambas llaves de visión, `VISION_PROVIDER=gemini|anthropic` decide (por defecto Gemini).
- Si tienes Tavily pero quieres la búsqueda nativa del modelo: `SEARCH_PROVIDER=nativa`.
- Modelos configurables con `GEMINI_MODEL` y `ANTHROPIC_MODEL`.

> ⚠️ **Gemini en plan gratuito:**
> - Las cuentas nuevas de Google AI Studio ya no tienen acceso a `gemini-2.5-flash`. Por eso el predeterminado es `gemini-3.5-flash`.
> - Si un modelo no existe para tu llave (404) o está saturado (503), la app prueba en orden los de `GEMINI_FALLBACK_MODELS` (por defecto `gemini-3.5-flash-lite,gemini-flash-lite-latest`).
> - **Google Search Grounding suele no tener cuota en el plan gratuito** (error 429). Con una llave gratuita de Gemini agrega `TAVILY_API_KEY` (Tavily tiene 1,000 búsquedas/mes gratis) o activa la facturación en AI Studio.

Puedes confirmar la configuración en http://localhost:3000/api/estado (nunca muestra las llaves).

## 3. Probar en local (PC)

```bash
npm run dev
```

Abre http://localhost:3000. En escritorio puedes arrastrar una imagen o pegarla con `Ctrl + V`.

Build de producción:

```bash
npm run build
npm run start
```

## 4. Probar la cámara desde tu celular Android (misma red Wi-Fi)

1. Averigua la IP local de tu PC:
   - **Windows:** `ipconfig` → "Dirección IPv4" (ej. `192.168.1.70`)
   - **macOS:** `ipconfig getifaddr en0`
   - **Linux:** `hostname -I | awk '{print $1}'`
2. Levanta el servidor escuchando en todas las interfaces:

   ```bash
   npm run dev:red
   # equivalente a: next dev --hostname 0.0.0.0 --port 3000
   ```

3. En Chrome de Android abre `http://<IP-de-tu-PC>:3000` (ej. `http://192.168.1.70:3000`).
4. Toca **“Tomar foto / Subir imagen”**: se abrirá directamente la cámara trasera.

Notas:

- Si Windows pregunta por el Firewall, permite a Node.js en **redes privadas** (o abre el puerto 3000).
- Las IPs `192.168.x.x`, `10.x.x.x` y `172.x.x.x` ya están en `allowedDevOrigins` de `next.config.ts`. Si usas otro nombre/host, agrégalo en `DEV_ORIGINS` dentro de `.env.local`.
- **La cámara funciona por HTTP** (es un `<input type="file" capture>`). Lo que sí requiere HTTPS es **instalar la PWA**, el service worker y el portapapeles. Para probar eso desde el celular:

  ```bash
  npm run dev:https
  # next dev --hostname 0.0.0.0 --port 3000 --experimental-https
  ```

  y abre `https://<IP-de-tu-PC>:3000` aceptando la advertencia del certificado autofirmado. En producción (Vercel, etc.) ya tendrás HTTPS real.

- Modo producción en red local: `npm run build && npm run start:red`.

### Modo de respaldo: estimación sin búsqueda en vivo

Si la búsqueda en vivo no está disponible (sin cuota de Google Search, llave de Tavily inválida o sin resultados), la app **no se detiene**:
1. La IA genera una descripción detallada de la foto (marca, modelo, estado, accesorios faltantes).
2. Con esa descripción estima el precio nuevo y el rango usado en MXN.
3. El resultado se marca como **"Estimación de la IA, sin precios en vivo"**, con confianza máxima "Medio".
4. En lugar de comparables, muestra enlaces de búsqueda listos en Mercado Libre, Amazon MX, Facebook Marketplace y Google Shopping.

Con `TAVILY_API_KEY`, o con una cuenta de Gemini con facturación, vuelves al modo de precios reales.

## 5. Cómo funciona el pipeline (`POST /api/valuar`)

```
Foto (cliente, comprimida a ≤1024px JPEG 0.8)
   │  data URL base64 + nota opcional
   ▼
Paso A · Identificación visual  ── Gemini / Claude con JSON Schema estricto
   │  { marca, modelo_exacto, categoria, estado_fisico_aparente,
   │    detalles_estado, query_busqueda_optimizada, es_identificable }
   ▼
Paso B · Búsqueda de precios en vivo
   │  Tavily (3 consultas en paralelo: general MX, marketplaces MX, usados)
   │  ó Google Search Grounding (Gemini) ó web_search (Claude)
   │  → lista de resultados REALES { titulo, url, contenido }
   ▼
Paso C · Valuación ── el modelo SOLO recibe los resultados reales y debe
   │  citar fuentes por número [n]; el servidor reemplaza el índice por la URL
   │  real (imposible inventar enlaces), ordena min ≤ promedio ≤ max,
   │  redondea y baja la confianza si la evidencia es pobre.
   ▼
Respuesta NDJSON en streaming: progreso → resultado | error
```

JSON final (`valuacion`):

```json
{
  "nombre_articulo": "iPhone 13 128 GB Azul",
  "precio_nuevo_referencia": 11999,
  "valor_estimado_usado": { "minimo": 6500, "promedio": 7600, "maximo": 8700 },
  "nivel_confianza": "Alto",
  "fuentes": [
    { "titulo": "Apple iPhone 13 (128 GB) - Azul", "precio_encontrado": 7899, "url": "https://articulo.mercadolibre.com.mx/...", "dominio": "articulo.mercadolibre.com.mx" }
  ],
  "justificacion": "…",
  "moneda": "MXN"
}
```

Probar la API con `curl` (cualquier JPG local):

```bash
echo "{\"imagen\":\"data:image/jpeg;base64,$(base64 -w0 foto.jpg)\",\"nota\":\"es de 128GB\"}" > /tmp/cuerpo.json
curl -N -X POST http://localhost:3000/api/valuar -H "Content-Type: application/json" --data @/tmp/cuerpo.json
```

## 6. Historial en Supabase (opcional)

Sin configurar nada, el historial (miniatura, nombre, rango, fuentes) se guarda en `localStorage` del dispositivo (máx. 60 registros). Para sincronizarlo en Supabase:

1. Crea un proyecto en https://supabase.com y ejecuta en el **SQL Editor**:

   ```sql
   create table if not exists public.valuaciones (
     id uuid primary key,
     dispositivo_id uuid not null,
     creado_en timestamptz not null default now(),
     nombre text not null,
     minimo numeric not null default 0,
     promedio numeric not null default 0,
     maximo numeric not null default 0,
     miniatura text not null,
     nota text not null default '',
     datos jsonb not null
   );
   create index if not exists valuaciones_dispositivo_idx
     on public.valuaciones (dispositivo_id, creado_en desc);

   alter table public.valuaciones enable row level security;

   -- Política simple para uso personal con la llave anon.
   -- Cada navegador filtra por su propio dispositivo_id (UUID aleatorio).
   create policy "acceso anon" on public.valuaciones
     for all to anon using (true) with check (true);
   ```

   > Para un uso multiusuario real, reemplaza esta política por una basada en Supabase Auth (`auth.uid()`).

2. Agrega en `.env.local`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```

3. Reinicia `npm run dev`. El historial indicará "sincronizado con Supabase". Si Supabase falla, la app sigue usando `localStorage`.

## 7. Estructura del proyecto

```
app/
  layout.tsx            Metadatos PWA, viewport, registro del SW
  page.tsx              Orquestador de pantallas (captura → vista previa → análisis → resultado / historial)
  manifest.ts           Web App Manifest (/manifest.webmanifest)
  globals.css           Tailwind v4 + paleta titanio / naranja / esmeralda
  api/valuar/route.ts   Endpoint seguro: valida, ejecuta el pipeline y transmite NDJSON
  api/estado/route.ts   Qué proveedores están configurados (sin exponer llaves)
components/
  Captura.tsx           Cámara trasera, galería, arrastrar/soltar, pegar
  VistaPrevia.tsx       Foto + nota rápida con sugerencias
  Analizando.tsx        Progreso real de los 3 pasos
  Resultado.tsx         Rango grande, estado detectado, comparables, copiar/compartir
  Historial.tsx         Lista de valuaciones guardadas
  AvisoConfig.tsx       Aviso si faltan llaves
  BotonInstalar.tsx     Botón "Instalar app" (beforeinstallprompt)
  RegistroSW.tsx        Registra /sw.js en producción
lib/
  tipos.ts              Tipos compartidos
  cliente/comprimir.ts  Compresión Canvas + miniatura
  cliente/api.ts        Cliente del stream NDJSON
  cliente/historial.ts  localStorage + Supabase
  cliente/formato.ts    Formato MXN y texto del resumen
  servidor/config.ts    Selección de proveedores según .env.local
  servidor/prompts.ts   Prompts y JSON Schemas de los pasos A y C
  servidor/gemini.ts    @google/genai: visión, Google Search Grounding, valuación
  servidor/anthropic.ts @anthropic-ai/sdk: visión, web_search, valuación
  servidor/tavily.ts    Búsqueda Tavily enfocada a México
  servidor/pipeline.ts  Orquestación A → B → C y saneamiento anti-alucinación
public/
  sw.js                 Service worker (shell offline; la API nunca se cachea)
  icons/                Íconos PWA (regenerables con scripts/generar-iconos.mjs)
```

## 8. Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo en http://localhost:3000 |
| `npm run dev:red` | Desarrollo accesible desde la red local (`--hostname 0.0.0.0`) |
| `npm run dev:https` | Igual, con HTTPS autofirmado (para instalar la PWA en el celular) |
| `npm run build` / `npm run start` | Build y servidor de producción |
| `npm run start:red` | Producción accesible desde la red local |
| `npm run typecheck` | Verificación de tipos |

## 9. Despliegue

En Vercel: importa el repo, agrega las mismas variables de `.env.local` en *Settings → Environment Variables* y despliega. `/api/valuar` declara `maxDuration = 120` porque la búsqueda en vivo puede tardar 10–40 s; en el plan gratuito de Vercel el límite puede ser menor.

---

> ⚠️ La valuación es **orientativa**: se basa en publicaciones públicas encontradas en el momento de la consulta. Verifica siempre los comparables con los enlaces antes de comprar, vender o empeñar.
