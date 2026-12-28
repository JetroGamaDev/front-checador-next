import { fetchAbsenceActs, fetchMyAbsenceActPermissions } from "@/app/actions/absenceActs-actions";
import AbsenceActsTableClient from "@/components/absenceActs/AbsenceActsTableClient";
import { TAbsenceActScope } from "@/lib/absenceActs/interface";
import { auth } from "@/lib/auth";
import AbsenceInfoOne from "../../absences/views/AbsenceInfoOne";
import AbsenceActInfoOne from "./AbsenceActInfoOne";

const SCOPES: TAbsenceActScope[] = ["pending", "involved", "created", "all"];

export default async function ListAllAbsenceActs({
    id,
    viewType = "list",
    act = "",
    page = "1",
    limit = "20",
    search = "",
    status = "",
    scope = "pending",
}: {
    id: string;
    viewType?: string;
    // Acta desde la que se abrió la falta (view_type=absence)
    act?: string;
    page?: string;
    limit?: string;
    search?: string;
    status?: string;
    scope?: string;
}) {
    // "Ver falta" desde el acta: la falta se abre dentro de este módulo, en solo lectura, y al regresar
    // vuelve al acta (testigos y líderes no tienen el módulo de Faltas)
    if (viewType === "absence" && id && id !== "null") {
        return <AbsenceInfoOne id={id} fromAct={Number(act) || null} />;
    }

    if (id && id !== "null") {
        return <AbsenceActInfoOne id={id} />;
    }

    // Pestañas por permiso: "Creadas por mí" con generar_acta_inasistencia y "Todas" con ver_actas_inasistencia.
    // Los permisos se piden al back: la sesión de un empleado no trae sus permisos
    const [session, permsRes] = await Promise.all([auth(), fetchMyAbsenceActPermissions()]);
    const canSeeCreated = permsRes.success && permsRes.data?.create === true;
    const canSeeAll = permsRes.success && permsRes.data?.view === true;
    const myId = Number(session?.user?.idEmployee) || 0;

    const pageParse = Math.max(Number(page || "1") || 1, 1);
    const limitParse = Math.min(Math.max(Number(limit || "20") || 20, 1), 100);
    const requested: TAbsenceActScope = SCOPES.includes(scope as TAbsenceActScope) ? (scope as TAbsenceActScope) : "pending";
    // Pestaña sin permiso (por ejemplo, escrita a mano en la URL): se abre "Por firmar"
    const allowed = (s: TAbsenceActScope) => (s === "created" ? canSeeCreated : s === "all" ? canSeeAll : true);
    const scopeParse: TAbsenceActScope = allowed(requested) ? requested : "pending";

    const list = await fetchAbsenceActs({ scope: scopeParse, page: pageParse, limit: limitParse, search, status });

    return (
        <AbsenceActsTableClient
            rows={list.data?.data ?? []}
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
