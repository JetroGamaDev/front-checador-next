import { fetchPenaltyActs, fetchMyPenaltyActPermissions } from "@/app/actions/penaltyActs-actions";
import AbsenceActsTableClient from "@/components/absenceActs/AbsenceActsTableClient";
import { IAbsenceActRow } from "@/lib/absenceActs/interface";
import { TPenaltyActScope } from "@/lib/penaltyActs/interface";
import { auth } from "@/lib/auth";
import PenaltyActInfoOne from "./PenaltyActInfoOne";

const SCOPES: TPenaltyActScope[] = ["pending", "involved", "created", "all"];

// Mismo buzón que el de actas de inasistencia (pestañas por permiso), con las actas de penalización
export default async function ListAllPenaltyActs({
    id,
    page = "1",
    limit = "20",
    search = "",
    status = "",
    scope = "pending",
}: {
    id: string;
    page?: string;
    limit?: string;
    search?: string;
    status?: string;
    scope?: string;
}) {
    if (id && id !== "null") {
        return <PenaltyActInfoOne id={id} />;
    }

    // Pestañas por permiso: "Creadas por mí" con generar_acta_penalizacion y "Todas" con ver_actas_penalizacion.
    // Los permisos se piden al back: la sesión de un empleado no trae sus permisos
    const [session, permsRes] = await Promise.all([auth(), fetchMyPenaltyActPermissions()]);
    const canSeeCreated = permsRes.success && permsRes.data?.create === true;
    const canSeeAll = permsRes.success && permsRes.data?.view === true;
    const myId = Number(session?.user?.idEmployee) || 0;

    const pageParse = Math.max(Number(page || "1") || 1, 1);
    const limitParse = Math.min(Math.max(Number(limit || "20") || 20, 1), 100);
    const requested: TPenaltyActScope = SCOPES.includes(scope as TPenaltyActScope) ? (scope as TPenaltyActScope) : "pending";
    // Pestaña sin permiso (por ejemplo, escrita a mano en la URL): se abre "Por firmar"
    const allowed = (s: TPenaltyActScope) => (s === "created" ? canSeeCreated : s === "all" ? canSeeAll : true);
    const scopeParse: TPenaltyActScope = allowed(requested) ? requested : "pending";

    const list = await fetchPenaltyActs({ scope: scopeParse, page: pageParse, limit: limitParse, search, status });

    return (
        <AbsenceActsTableClient
            kind="penalty"
            // Misma forma de fila (sin determinación; trae los días de suspensión)
            rows={(list.data?.data ?? []) as IAbsenceActRow[]}
            total={list.data?.total ?? 0}
            page={pageParse}
            limit={limitParse}
            scope={scopeParse}
            search={search}
            status={status}
            canSeeAll={canSeeAll}
            canSeeCreated={canSeeCreated}
            myId={myId}
            errorMessage={list.success ? "" : list.message}
        />
    );
}
