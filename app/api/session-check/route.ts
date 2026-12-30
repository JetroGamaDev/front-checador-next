import { NextResponse } from "next/server";
import { getWelcome } from "@/app/actions/entry-actions";

// Revisión de la sesión para HealthCheck. Es una ruta y no una server action desde el navegador porque las
// acciones hacen fila con las demás de la pantalla y el aviso no salía al cargar ni al checar.
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getWelcome(), { headers: { "Cache-Control": "no-store" } });
}
