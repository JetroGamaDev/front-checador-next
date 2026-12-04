"use server"

import axios from "axios";
import { ActionResponse } from "@/lib/definitions";
import { storeToken } from "@/lib/useToken";
import { IDocumentLogos, TDocumentLogoSlot } from "@/lib/documentLogos/interface";

const SLOTS: TDocumentLogoSlot[] = ["primary", "secondary"];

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

function validSlot(slot: string): slot is TDocumentLogoSlot {
    return SLOTS.includes(slot as TDocumentLogoSlot);
}

export async function getDocumentLogos(): Promise<ActionResponse<IDocumentLogos>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/config/document-logos`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        return { success: true, message: res.data?.message ?? "", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudieron cargar los logos de documentos");
        return { success: false, message, status };
    }
}

// Imagen actual del logo como data URL (con el token, igual que las firmas)
export async function getDocumentLogoImage({ slot }: { slot: TDocumentLogoSlot }): Promise<ActionResponse<string>> {
    try {
        if (!validSlot(slot)) return { success: false, message: "Logo no válido" };

        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/config/document-logos/${slot}/image`, {
            headers: { Authorization: `Bearer ${apiToken}` },
            responseType: "arraybuffer",
        });

        const contentType = String(res.headers["content-type"] ?? "image/png");
        if (contentType.includes("application/json")) {
            const body = JSON.parse(Buffer.from(res.data).toString("utf8"));
            return { success: false, message: body?.message || "No se encontró la imagen del logo" };
        }

        const base64 = Buffer.from(res.data).toString("base64");
        return { success: true, message: "", data: `data:${contentType.split(";")[0]};base64,${base64}` };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo cargar la imagen del logo");
        return { success: false, message, status };
    }
}

// Guarda medidas y, opcionalmente, una imagen nueva. formData trae img (opcional), width y height.
export async function updateDocumentLogo({
    slot,
    formData,
}: {
    slot: TDocumentLogoSlot;
    formData: FormData;
}): Promise<ActionResponse<IDocumentLogos>> {
    try {
        if (!validSlot(slot)) return { success: false, message: "Logo no válido" };

        const { apiToken, apiUrl } = await storeToken();

        // Se arma de nuevo para mandar solo los campos esperados
        const body = new FormData();
        const img = formData.get("img");
        if (img instanceof Blob && img.size > 0) {
            body.append("img", img, img instanceof File ? img.name : "logo.png");
        }
        body.append("width", String(Number(formData.get("width"))));
        body.append("height", String(Number(formData.get("height"))));

        const res = await axios.put(`${apiUrl}/config/document-logos/${slot}`, body, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        return { success: true, message: res.data?.message || "Logo guardado correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo guardar el logo");
        return { success: false, message, status };
    }
}

// primary: regresa al logo de siempre; secondary: deja de dibujarse
export async function deleteDocumentLogo({ slot }: { slot: TDocumentLogoSlot }): Promise<ActionResponse<IDocumentLogos>> {
    try {
        if (!validSlot(slot)) return { success: false, message: "Logo no válido" };

        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.delete(`${apiUrl}/config/document-logos/${slot}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        return { success: true, message: res.data?.message || "Logo actualizado correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo actualizar el logo");
        return { success: false, message, status };
    }
}

// PDF de muestra del encabezado; el cliente lo abre en otra pestaña
export async function getDocumentLogosPreview(): Promise<ActionResponse<{ base64: string; fileName: string }>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/config/document-logos/preview`, {
            headers: { Authorization: `Bearer ${apiToken}` },
            responseType: "arraybuffer",
        });

        const contentType = String(res.headers["content-type"] ?? "");
        if (contentType.includes("application/json")) {
            const body = JSON.parse(Buffer.from(res.data).toString("utf8"));
            return { success: false, message: body?.message || "No se pudo generar la vista previa" };
        }

        return {
            success: true,
            message: "",
            data: { base64: Buffer.from(res.data).toString("base64"), fileName: "vista_previa_encabezado.pdf" },
        };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo generar la vista previa");
        return { success: false, message, status };
    }
}
