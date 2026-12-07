"use server"

// Datos de los formatos oficiales que se capturan desde el sistema:
// confirmación de disfrute (vacaciones) y validación de DOH previa al pago (horas extras).

import axios from "axios";
import { revalidatePath } from "next/cache";
import { ActionResponse } from "@/lib/definitions";
import { storeToken } from "@/lib/useToken";
import { base64ToBlob } from "@/lib/helpers";
import { IOvertimeDohValidation } from "@/lib/overTime/interface";

// Mensaje del back (ya viene en español) y código HTTP. En descargas el cuerpo llega como binario.
function apiError(error: unknown, fallback: string) {
    if (axios.isAxiosError(error)) {
        let data = error.response?.data;
        if (data instanceof ArrayBuffer || Buffer.isBuffer(data)) {
            try {
                data = JSON.parse(Buffer.from(data as ArrayBuffer).toString("utf8"));
            } catch {
                data = null;
            }
        }
        const message =
            (data?.message as string | undefined) ||
            (data?.errors?.[0]?.message as string | undefined) ||
            fallback;
        return { message, status: error.response?.status };
    }
    return { message: error instanceof Error && error.message ? error.message : fallback, status: undefined };
}

// ---------- Vacaciones: confirmación de disfrute ----------

// Firma de la confirmación como data URL (con el token, igual que las demás firmas)
export async function getEnjoymentConfirmationSignature({ idRequest }: { idRequest: number }): Promise<ActionResponse<string>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/vacations/enjoyment-confirmation/${Number(idRequest)}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
            responseType: "arraybuffer",
        });

        const contentType = String(res.headers["content-type"] ?? "image/png");
        if (contentType.includes("application/json")) {
            const body = JSON.parse(Buffer.from(res.data).toString("utf8"));
            return { success: false, message: body?.message || "No se encontró la firma" };
        }

        const base64 = Buffer.from(res.data).toString("base64");
        return { success: true, message: "", data: `data:${contentType.split(";")[0]};base64,${base64}` };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo cargar la firma");
        return { success: false, message, status };
    }
}

export async function confirmVacationEnjoyment({
    idRequest,
    signature,
}: {
    idRequest: number;
    signature: string;
}): Promise<ActionResponse<boolean>> {
    try {
        if (!signature) return { success: false, message: "Dibuja la firma antes de enviarla" };

        const { apiToken, apiUrl } = await storeToken();
        const formData = new FormData();
        formData.append("img", base64ToBlob(signature, "image/png"), "signature.png");

        const res = await axios.post(`${apiUrl}/vacations/enjoyment-confirmation/${Number(idRequest)}`, formData, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        revalidatePath("/app/vacationList");
        return { success: true, message: res.data?.message || "Disfrute confirmado correctamente", data: true };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo confirmar el disfrute");
        return { success: false, message, status };
    }
}

// ---------- Horas extras: validación de DOH previa al pago ----------

export async function saveOvertimeDohValidation({
    id,
    attendanceHours,
    doubleHours,
    tripleHours,
    idPeriod,
}: {
    id: number;
    attendanceHours: number;
    doubleHours: number;
    tripleHours: number;
    idPeriod: number;
}): Promise<ActionResponse<IOvertimeDohValidation>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.put(
            `${apiUrl}/overtime/doh-validation/${Number(id)}`,
            {
                attendanceHours: Number(attendanceHours),
                doubleHours: Number(doubleHours),
                tripleHours: Number(tripleHours),
                idPeriod: Number(idPeriod),
            },
            { headers: { Authorization: `Bearer ${apiToken}` } }
        );
        revalidatePath("/app/overtime");
        return { success: true, message: res.data?.message || "Validación guardada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo guardar la validación");
        return { success: false, message, status };
    }
}
