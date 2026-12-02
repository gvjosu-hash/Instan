import { leerConfig } from "@/lib/servidor/config";

export const dynamic = "force-dynamic";

/** GET /api/estado — indica qué proveedores están configurados (nunca expone llaves). */
export function GET() {
  const { estado } = leerConfig();
  return Response.json(estado, { headers: { "Cache-Control": "no-store" } });
}
