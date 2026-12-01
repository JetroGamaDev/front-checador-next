import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { storeAction } from "@/app/actions/storeActions";

// Conteo de incidencias del dashboard del empleado. Lo consulta el cliente cada cierto tiempo (SWR)
// para que el conteo se actualice sin recargar la página.
// A diferencia de showStatistics, si el back falla responde con error (no con ceros):
// así SWR conserva el último conteo bueno en lugar de mostrar todo en 0.
export async function GET(req: NextRequest) {
  const year = req.nextUrl.searchParams.get("year") ?? "";
  const idPeriod = req.nextUrl.searchParams.get("idPeriod") ?? "";

  // Van dentro de la URL del back: solo números
  if (!/^\d{4}$/.test(year) || !/^\d+$/.test(idPeriod)) {
    return NextResponse.json({ message: "Año o periodo no válido" }, { status: 400 });
  }

  try {
    const { apiToken, API_URL } = await storeAction();
    if (!apiToken) {
      return NextResponse.json({ message: "Sesión no válida" }, { status: 401 });
    }

    const res = await axios.get(`${API_URL}/statistics/${year}/${idPeriod}`, {
      headers: { Authorization: `Bearer ${apiToken}` },
    });

    if (!res.data?.data) {
      return NextResponse.json({ message: "Respuesta sin datos" }, { status: 502 });
    }

    return NextResponse.json(
      { data: res.data.data },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: unknown) {
    const status = axios.isAxiosError(error) ? error.response?.status ?? 502 : 500;
    const message = axios.isAxiosError(error)
      ? error.response?.data?.message ?? "Error al obtener las estadísticas"
      : "Error al obtener las estadísticas";
    return NextResponse.json({ message }, { status });
  }
}
