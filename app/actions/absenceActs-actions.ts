"use server"

import axios from "axios";
import { revalidatePath } from "next/cache";
import { ActionResponse } from "@/lib/definitions";
import { storeToken } from "@/lib/useToken";
import { base64ToBlob } from "@/lib/helpers";
import {
    IAbsenceAct,
    IAbsenceActByAbsence,
    IAbsenceActDraft,
    IAbsenceActFields,
    IAbsenceActList,
    IAbsenceActRow,
    IActCredentials,
    IActTabPermissions,
    TAbsenceActResult,
    TAbsenceActScope,
} from "@/lib/absenceActs/interface";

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

// Campos del formulario con los tipos que espera el back
function cleanFields(fields: IAbsenceActFields) {
    const declined = fields.workerDeclinedStatement === true;
    return {
        workplace: String(fields.workplace ?? "").trim(),
        schedule: String(fields.schedule ?? "").trim(),
        noticeText: String(fields.noticeText ?? "").trim(),
        // Si se negó a declarar no se manda manifestación
        workerStatement: declined ? "" : String(fields.workerStatement ?? "").trim(),
        workerDeclinedStatement: declined,
    };
}

function cleanWitnesses(witnesses: number[]) {
    return witnesses.map((w) => Number(w));
}

function revalidateActs(idAbsence?: number | null) {
    revalidatePath("/app/absenceActs");
    if (idAbsence) revalidatePath("/app/absences");
}

// ---------- Detalle de la falta ----------

export async function getActByAbsence({ idAbsence }: { idAbsence: number }): Promise<ActionResponse<IAbsenceActByAbsence>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/absence-act/by-absence/${idAbsence}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        const data = res.data?.data ?? {};
        return {
            success: true,
            message: res.data?.message ?? "",
            data: { act: data.act ?? null, canCreate: data.canCreate === true },
        };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo consultar el acta de la falta");
        return { success: false, message, status };
    }
}

export async function getActDraft({ idAbsence }: { idAbsence: number }): Promise<ActionResponse<IAbsenceActDraft>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/absence-act/draft/${idAbsence}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        return { success: true, message: res.data?.message ?? "", data: res.data?.data ?? {} };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo cargar el borrador del acta");
        return { success: false, message, status };
    }
}

export async function createAbsenceAct({
    idAbsence,
    fields,
    witnesses,
}: {
    idAbsence: number;
    fields: IAbsenceActFields;
    // Ya no se mandan al crear: los testigos se eligen al registrar la negativa del trabajador
    witnesses?: number[];
}): Promise<ActionResponse<IAbsenceAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.post(
            `${apiUrl}/absence-act`,
            { idAbsence: Number(idAbsence), ...cleanFields(fields), ...(witnesses ? { witnesses: cleanWitnesses(witnesses) } : {}) },
            { headers: { Authorization: `Bearer ${apiToken}` } }
        );
        revalidateActs(idAbsence);
        return { success: true, message: res.data?.message || "Acta creada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo crear el acta");
        return { success: false, message, status };
    }
}

// ---------- Pantalla del acta ----------

export async function findAbsenceAct({ id }: { id: number }): Promise<ActionResponse<IAbsenceAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/absence-act/${id}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        return { success: true, message: res.data?.message ?? "", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo cargar el acta");
        return { success: false, message, status };
    }
}

export async function updateAbsenceAct({
    id,
    fields,
    witnesses,
}: {
    id: number;
    fields: IAbsenceActFields;
    // Si no se mandan, el back conserva los testigos actuales
    witnesses?: number[];
}): Promise<ActionResponse<IAbsenceAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        // El back pide todos los campos
        const body = witnesses ? { ...cleanFields(fields), witnesses: cleanWitnesses(witnesses) } : cleanFields(fields);
        const res = await axios.put(`${apiUrl}/absence-act/${id}`, body, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        revalidateActs();
        return { success: true, message: res.data?.message || "Acta actualizada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo actualizar el acta");
        return { success: false, message, status };
    }
}

// Imagen de una firma ya hecha (key de la casilla o "DETERMINATION")
export async function getAbsenceActSignature({ id, slotKey }: { id: number; slotKey: string }): Promise<ActionResponse<string>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/absence-act/${id}/signature/${encodeURIComponent(slotKey)}`, {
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
export async function signAbsenceAct({
    id,
    slotKey,
    signature,
    credentials,
}: {
    id: number;
    slotKey: string;
    signature: string;
    credentials?: IActCredentials | null;
}): Promise<ActionResponse<IAbsenceAct>> {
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

        const res = await axios.post(`${apiUrl}/absence-act/${id}/signature`, formData, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        revalidateActs();
        return { success: true, message: res.data?.message || "Firma guardada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo guardar la firma");
        return { success: false, message, status };
    }
}

export async function refuseAbsenceAct({
    id,
    witnesses,
}: {
    id: number;
    // Solo para actas creadas antes de que los testigos se eligieran al crear
    witnesses?: number[];
}): Promise<ActionResponse<IAbsenceAct>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.put(
            `${apiUrl}/absence-act/${id}/refusal`,
            witnesses ? { witnesses: cleanWitnesses(witnesses) } : {},
            { headers: { Authorization: `Bearer ${apiToken}` } }
        );
        revalidateActs();
        return { success: true, message: res.data?.message || "Negativa registrada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo registrar la negativa a firmar");
        return { success: false, message, status };
    }
}

const PROOF_MAX_BYTES = 10 * 1024 * 1024;
const PROOF_TYPES = ["application/pdf", "image/jpeg", "image/png"];

// formData del cliente: result, proofPresented, signature (data URL) y proof (archivo, opcional)
export async function determineAbsenceAct({
    id,
    formData,
}: {
    id: number;
    formData: FormData;
}): Promise<ActionResponse<IAbsenceAct>> {
    try {
        const signature = String(formData.get("signature") ?? "");
        const result = String(formData.get("result") ?? "") as TAbsenceActResult;
        const proof = formData.get("proof");

        if (!signature) return { success: false, message: "Dibuja la firma antes de enviarla" };
        if (proof instanceof Blob && proof.size > 0) {
            if (proof.size > PROOF_MAX_BYTES) return { success: false, message: "El comprobante no puede pesar más de 10 MB" };
            if (proof.type && !PROOF_TYPES.includes(proof.type)) return { success: false, message: "El comprobante debe ser PDF, JPG o PNG" };
        }

        const { apiToken, apiUrl } = await storeToken();
        // Se arma de nuevo para mandar solo los campos esperados. Sin credenciales: firma quien está en la sesión.
        const body = new FormData();
        body.append("img", base64ToBlob(signature, "image/png"), "signature.png");
        if (proof instanceof Blob && proof.size > 0) {
            body.append("proof", proof, proof instanceof File ? proof.name : "comprobante");
        }
        body.append("result", result);
        body.append("proofPresented", String(formData.get("proofPresented") ?? "").trim());

        const res = await axios.put(`${apiUrl}/absence-act/${id}/determination`, body, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        revalidateActs();
        revalidatePath("/app/employee");
        return { success: true, message: res.data?.message || "Determinación guardada correctamente", data: res.data?.data };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo guardar la determinación");
        return { success: false, message, status };
    }
}

// PDF del acta (cualquier estado). Se regresa en base64; el cliente lo abre en otra pestaña.
export async function getAbsenceActPdf({ id }: { id: number }): Promise<ActionResponse<{ base64: string; fileName: string }>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/absence-act/${id}/pdf`, {
            headers: { Authorization: `Bearer ${apiToken}` },
            responseType: "arraybuffer",
        });

        const contentType = String(res.headers["content-type"] ?? "");
        if (contentType.includes("application/json")) {
            const body = JSON.parse(Buffer.from(res.data).toString("utf8"));
            return { success: false, message: body?.message || "No se pudo generar el PDF del acta" };
        }

        // Nombre del back si lo manda; si no, uno por defecto
        const disposition = String(res.headers["content-disposition"] ?? "");
        const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
        const fileName = match ? decodeURIComponent(match[1]) : `acta_inasistencia_${id}.pdf`;

        return {
            success: true,
            message: "",
            data: { base64: Buffer.from(res.data).toString("base64"), fileName },
        };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo generar el PDF del acta");
        return { success: false, message, status };
    }
}

// Comprobante anexo de la determinación (PDF o imagen). El cliente lo abre en otra pestaña.
export async function getAbsenceActProof({
    id,
}: {
    id: number;
}): Promise<ActionResponse<{ base64: string; fileName: string; mimeType: string }>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/absence-act/${id}/proof`, {
            headers: { Authorization: `Bearer ${apiToken}` },
            responseType: "arraybuffer",
        });

        const contentType = String(res.headers["content-type"] ?? "");
        if (contentType.includes("application/json")) {
            const body = JSON.parse(Buffer.from(res.data).toString("utf8"));
            return { success: false, message: body?.message || "No se pudo abrir el comprobante" };
        }

        const disposition = String(res.headers["content-disposition"] ?? "");
        const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
        const fileName = match ? decodeURIComponent(match[1]) : `comprobante_acta_${id}`;

        return {
            success: true,
            message: "",
            data: {
                base64: Buffer.from(res.data).toString("base64"),
                fileName,
                mimeType: contentType.split(";")[0] || "application/octet-stream",
            },
        };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudo abrir el comprobante");
        return { success: false, message, status };
    }
}

// ---------- Buzón ----------

// Permisos de actas de la sesión, leídos del back: la sesión de un empleado no trae sus permisos
// (session.user.permissions llega vacío), así que no sirve revisarlos aquí
export async function fetchMyAbsenceActPermissions(): Promise<ActionResponse<IActTabPermissions>> {
    try {
        const { apiToken, apiUrl } = await storeToken();
        const res = await axios.get(`${apiUrl}/absence-act/my-permissions`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });
        const data = res.data?.data ?? {};
        return { success: true, message: res.data?.message ?? "", data: { create: data.create === true, view: data.view === true } };
    } catch (error) {
        const { message, status } = apiError(error, "No se pudieron consultar los permisos de actas de inasistencia");
        return { success: false, message, status };
    }
}

export async function fetchAbsenceActs({
    scope = "pending",
    page = 1,
    limit = 20,
    search = "",
    status = "",
}: {
    scope?: TAbsenceActScope;
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
}): Promise<ActionResponse<IAbsenceActList>> {
    try {
        const { apiToken, apiUrl } = await storeToken();

        const params = new URLSearchParams();
        params.set("scope", scope);
        params.set("page", String(page));
        params.set("limit", String(limit));
        if (search.trim()) params.set("search", search.trim());
        if (status.trim()) params.set("status", status.trim());
        // En "Donde participo" no salen las actas donde solo soy testigo
        // (el testigo solo la ve en "Por firmar" mientras le falta firmar)
        if (scope === "involved") params.set("excludeWitness", "true");

        const res = await axios.get(`${apiUrl}/absence-act?${params.toString()}`, {
            headers: { Authorization: `Bearer ${apiToken}` },
        });

        // Se aceptan las dos formas: { data: [...], total } o { data: { data: [...], total } }
        const body = res.data ?? {};
        const inner = body.data;
        const rows: IAbsenceActRow[] = Array.isArray(inner)
            ? inner
            : Array.isArray(inner?.data)
                ? inner.data
                : Array.isArray(inner?.rows)
                    ? inner.rows
                    : [];
        const meta = Array.isArray(inner) ? body : inner ?? {};

        return {
            success: true,
            message: body.message ?? "",
            data: {
                data: rows,
                total: Number(meta.total ?? rows.length) || 0,
                page: Number(meta.page ?? page) || page,
                limit: Number(meta.limit ?? limit) || limit,
            },
        };
    } catch (error) {
        const { message, status: httpStatus } = apiError(error, "No se pudieron cargar las actas");
        return { success: false, message, status: httpStatus };
    }
}
