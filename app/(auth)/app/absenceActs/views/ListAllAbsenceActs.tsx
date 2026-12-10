import { fetchAbsenceActs } from "@/app/actions/absenceActs-actions";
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

    // "Creadas por mí" solo para DOH; "Todas" solo para DOH y líderes (además el back debe permitirla)
    const session = await auth();
    const roles = session?.user?.roles;
    const isDoh = !!roles?.isDoh;
    const isLeader = !!roles?.isLeader;
    const myId = Number(session?.user?.idEmployee) || 0;

    const pageParse = Math.max(Number(page || "1") || 1, 1);
    const limitParse = Math.min(Math.max(Number(limit || "20") || 20, 1), 100);
    const requested: TAbsenceActScope = SCOPES.includes(scope as TAbsenceActScope) ? (scope as TAbsenceActScope) : "pending";
    // Pestaña que el rol no tiene (por ejemplo, escrita a mano en la URL): se abre "Por firmar"
    const allowedByRole = (s: TAbsenceActScope) =>
        s === "created" ? isDoh : s === "all" ? isDoh || isLeader : true;
    const scopeParse: TAbsenceActScope = allowedByRole(requested) ? requested : "pending";

    // La pestaña "Todas" solo se muestra si el back la permite (responde 400/403 sin permiso);
    // si el rol no la tiene ni se pregunta
    const [list, allProbe] = await Promise.all([
        fetchAbsenceActs({ scope: scopeParse, page: pageParse, limit: limitParse, search, status }),
        scopeParse === "all" || !(isDoh || isLeader) ? Promise.resolve(null) : fetchAbsenceActs({ scope: "all", page: 1, limit: 1 }),
    ]);

    const allResult = scopeParse === "all" ? list : allProbe;
    const canSeeAll = (isDoh || isLeader) && !!allResult && (allResult.success || (allResult.status !== 400 && allResult.status !== 403));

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
            canSeeCreated={isDoh}
            myId={myId}
            errorMessage={list.success ? "" : list.message}
        />
    );
}
