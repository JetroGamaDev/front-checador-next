import { fetchPenaltyActs } from "@/app/actions/penaltyActs-actions";
import AbsenceActsTableClient from "@/components/absenceActs/AbsenceActsTableClient";
import { IAbsenceActRow } from "@/lib/absenceActs/interface";
import { TPenaltyActScope } from "@/lib/penaltyActs/interface";
import { auth } from "@/lib/auth";
import PenaltyActInfoOne from "./PenaltyActInfoOne";

const SCOPES: TPenaltyActScope[] = ["pending", "involved", "created", "all"];

// Mismo buzón que el de actas de inasistencia (pestañas y reglas por rol), con las actas de penalización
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

    const session = await auth();
    const roles = session?.user?.roles;
    const isDoh = !!roles?.isDoh;
    const isLeader = !!roles?.isLeader;
    const myId = Number(session?.user?.idEmployee) || 0;

    const pageParse = Math.max(Number(page || "1") || 1, 1);
    const limitParse = Math.min(Math.max(Number(limit || "20") || 20, 1), 100);
    const requested: TPenaltyActScope = SCOPES.includes(scope as TPenaltyActScope) ? (scope as TPenaltyActScope) : "pending";
    const allowedByRole = (s: TPenaltyActScope) =>
        s === "created" ? isDoh : s === "all" ? isDoh || isLeader : true;
    const scopeParse: TPenaltyActScope = allowedByRole(requested) ? requested : "pending";

    const [list, allProbe] = await Promise.all([
        fetchPenaltyActs({ scope: scopeParse, page: pageParse, limit: limitParse, search, status }),
        scopeParse === "all" || !(isDoh || isLeader) ? Promise.resolve(null) : fetchPenaltyActs({ scope: "all", page: 1, limit: 1 }),
    ]);

    const allResult = scopeParse === "all" ? list : allProbe;
    const canSeeAll = (isDoh || isLeader) && !!allResult && (allResult.success || (allResult.status !== 400 && allResult.status !== 403));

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
            canSeeCreated={isDoh}
            myId={myId}
            errorMessage={list.success ? "" : list.message}
        />
    );
}
