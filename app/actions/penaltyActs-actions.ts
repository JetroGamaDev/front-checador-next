"use server"

import axios from "axios";
import { revalidatePath } from "next/cache";
import { ActionResponse } from "@/lib/definitions";
import { storeToken } from "@/lib/useToken";
import { base64ToBlob } from "@/lib/helpers";
import { IActCredentials, IActTabPermissions } from "@/lib/absenceActs/interface";
import {
    IPenaltyAct,
    IPenaltyActByPenalty,
    IPenaltyActDraft,
    IPenaltyActFields,
    IPenaltyActList,
    IPenaltyActRow,
    TPenaltyActScope,
} from "@/lib/penaltyActs/interface";

// Acta de penalización por falta injustificada (/penalty-act). Mismo manejo que absenceActs-actions.ts.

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

function cleanFields(fields: Partial<IPenaltyActFields>) {
    const declined = fields.workerDeclinedStatement === true;
    return {
        workplace: String(fields.workplace ?? "").trim(),
        returnDate: String(fields.returnDate ?? "").trim(),
        // Si se negó a declarar no se manda manifestación
        workerStatement: declined ? "" : String(fields.workerStatement ?? "").trim(),
        workerDeclinedStatement: declined,
    };
}

const cleanWitnesses = (witnesses: number[]) => witnesses.map((w) => Number(w));

function revalidateActs(withPenalties = false) {
    revalidatePath("/app/penaltyActs");
    if (withPenalties) revalidatePath("/app/penalties");
}

// ---------- Detalle de la penalización ----------

export async function getPenaltyActByPenalty({ idPenalty }: { idPenalty: number }): Promise<ActionResponse<IPenaltyActByPenalty>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/penalty-act/by-penalty/${idPenalty}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        const data = res.data?.data ?? {};
        return {
            success: true,
            message: res.data?.message ?? "",
            data: { act: data.act ?? null, canCreate: data.canCreate === true },
        };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo consultar el acta de la penalización");
        return { success: false, message, status };
    }
}

export async function getPenaltyActDraft({ idPenalty }: { idPenalty: number }): Promise<ActionResponse<IPenaltyActDraft>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/penalty-act/draft/${idPenalty}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        return { success: true, message: res.data?.message ?? "", data: res.data?.data ?? {} };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo cargar el borrador del acta");
        return { success: false, message, status };
    }
}

export async function createPenaltyAct({
    idPenalty,
    fields,
    witnesses,
}: {
    idPenalty: number;
    fields: Partial<IPenaltyActFields>;
    // Ya no se mandan al crear: los testigos se eligen al registrar la negativa del trabajador
    witnesses?: number[];
}): Promise<ActionResponse<IPenaltyAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.post(
            `${apiUrl}/penalty-act`,
            { idPenalty: Number(idPenalty), ...cleanFields(fields), ...(witnesses ? { witnesses: cleanWitnesses(witnesses) } : {}) },
            { headers: { Authorization: `Bearer ${apiToken}` } }
        );
        revalidateActs(true);
        return { success: true, message: res.data?.message || "Acta creada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo crear el acta");
        return { success: false, message, status };
    }
}

// ---------- Pantalla del acta ----------

export async function findPenaltyAct({ id }: { id: number }): Promise<ActionResponse<IPenaltyAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/penalty-act/${id}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        return { success: true, message: res.data?.message ?? "", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo cargar el acta");
        return { success: false, message, status };
    }
}

export async function updatePenaltyAct({
    id,
    fields,
    witnesses,
}: {
    id: number;
    fields: Partial<IPenaltyActFields>;
    // Si no se mandan, el back conserva los testigos actuales
    witnesses?: number[];
}): Promise<ActionResponse<IPenaltyAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const body = witnesses ? { ...cleanFields(fields), witnesses: cleanWitnesses(witnesses) } : cleanFields(fields);
        const res = await axios.put(`${apiUrl}/penalty-act/${id}`, body, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        revalidateActs();
        return { success: true, message: res.data?.message || "Acta actualizada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo actualizar el acta");
        return { success: false, message, status };
    }
}

// Imagen de una firma ya hecha (key de la casilla)
export async function getPenaltyActSignature({ id, slotKey }: { id: number; slotKey: string }): Promise<ActionResponse<string>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/penalty-act/${id}/signature/${encodeURIComponent(slotKey)}`, {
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

// Firma de una casilla. En host (quien creó el acta firma por otra persona) van idCheck y password
// en la misma petición; no se guardan en ningún lado.
export async function signPenaltyAct({
    id,
    slotKey,
    signature,
    credentials,
}: {
    id: number;
    slotKey: string;
    signature: string;
    credentials?: IActCredentials | null;
}): Promise<ActionResponse<IPenaltyAct>> {
    try {
        if (!signature) return { success: false, message: "Dibuja la firma antes de enviarla" };

        const { apiToken, apiUrl } = await storeToken();
        const formData = new FormData();
        formData.append("img", base64ToBlob(signature, "image/png"), "signature.png");
        formData.append("key", slotKey);
        if (credentials) {
            formData.append("idCheck", String(credentials.idCheck ?? "").trim());
            formData.append("password", String(credentials.password ?? ""));
        }

        const res = await axios.post(`${apiUrl}/penalty-act/${id}/signature`, formData, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        revalidateActs();
        // Con la última firma el PDF queda en los documentos del empleado
        revalidatePath("/app/employee");
        return { success: true, message: res.data?.message || "Firma guardada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo guardar la firma");
        return { success: false, message, status };
    }
}

// Negativa del trabajador: con los 4 testigos que firman en su lugar (sin ellos se quedan los que ya tenga el acta)
export async function refusePenaltyAct({ id, witnesses }: { id: number; witnesses?: number[] }): Promise<ActionResponse<IPenaltyAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.put(`${apiUrl}/penalty-act/${id}/refusal`, witnesses ? { witnesses: cleanWitnesses(witnesses) } : {}, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        revalidateActs();
        return { success: true, message: res.data?.message || "Negativa registrada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo registrar la negativa a firmar");
        return { success: false, message, status };
    }
}

// PDF del acta (cualquier estado). Se regresa en base64; el cliente lo abre en otra pestaña.
export async function getPenaltyActPdf({ id }: { id: number }): Promise<ActionResponse<{ base64: string; fileName: string }>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/penalty-act/${id}/pdf`, {
            headers: { Authorization: `Bearer ${apiToken}` },
            responseType: "arraybuffer",
        });

        const contentType = String(res.headers["content-type"] ?? "");
        if (contentType.includes("application/json")) {
            const body = JSON.parse(Buffer.from(res.data).toString("utf8"));
            return { success: false, message: body?.message || "No se pudo generar el PDF del acta" };
        }

        const disposition = String(res.headers["content-disposition"] ?? "");
        const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
        const fileName = match ? decodeURIComponent(match[1]) : `acta_penalizacion_${id}.pdf`;

        return { success: true, message: "", data: { base64: Buffer.from(res.data).toString("base64"), fileName } };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo generar el PDF del acta");
        return { success: false, message, status };
    }
}

// ---------- Buzón ----------

// Permisos de actas de la sesión, leídos del back: la sesión de un empleado no trae sus permisos
// (session.user.permissions llega vacío), así que no sirve revisarlos aquí
export async function fetchMyPenaltyActPermissions(): Promise<ActionResponse<IActTabPermissions>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/penalty-act/my-permissions`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        const data = res.data?.data ?? {};
        return { success: true, message: res.data?.message ?? "", data: { create: data.create === true, view: data.view === true } };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudieron consultar los permisos de actas de penalización");
        return { success: false, message, status };
    }
}

export async function fetchPenaltyActs({
    scope = "pending",
    page = 1,
    limit = 20,
    search = "",
    status = "",
}: {
    scope?: TPenaltyActScope;
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
}): Promise<ActionResponse<IPenaltyActList>> {
    try {
        const { apiToken, apiUrl } = await storeToken();

        const params = new URLSearchParams();
        params.set("scope", scope);
        params.set("page", String(page));
        params.set("limit", String(limit));
        if (search.trim()) params.set("search", search.trim());
        if (status.trim()) params.set("status", status.trim());
        // En "Donde participo" no salen las actas donde solo soy testigo
        if (scope === "involved") params.set("excludeWitness", "true");

        const res = await axios.get(`${apiUrl}/penalty-act?${params.toString()}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });

        const body = res.data ?? {};
        const rows: IPenaltyActRow[] = Array.isArray(body.data) ? body.data : [];
        return {
            success: true,
            message: body.message ?? "",
            data: {
                data: rows,
                total: Number(body.total ?? rows.length) || 0,
                page: Number(body.page ?? page) || page,
                limit: Number(body.limit ?? limit) || limit,
            },
        };
    } catch (error) {
        const { message, status: httpStatus } = apiError(error, "No se pudieron cargar las actas");
        return { success: false, message, status: httpStatus };
    }
}
