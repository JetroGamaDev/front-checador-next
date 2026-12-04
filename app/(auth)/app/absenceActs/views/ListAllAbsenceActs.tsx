import { fetchAbsenceActs } from "@/app/actions/absenceActs-actions";
import AbsenceActsTableClient from "@/components/absenceActs/AbsenceActsTableClient";
import { TAbsenceActScope } from "@/lib/absenceActs/interface";
import AbsenceActInfoOne from "./AbsenceActInfoOne";

const SCOPES: TAbsenceActScope[] = ["pending", "involved", "created", "all"];

export default async function ListAllAbsenceActs({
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
        return <AbsenceActInfoOne id={id} />;
    }

    const pageParse = Math.max(Number(page || "1") || 1, 1);
    const limitParse = Math.min(Math.max(Number(limit || "20") || 20, 1), 100);
    const scopeParse: TAbsenceActScope = SCOPES.includes(scope as TAbsenceActScope) ? (scope as TAbsenceActScope) : "pending";

    // La pestaña "Todas" solo se muestra si el back la permite (responde 400 sin permiso)
    const [list, allProbe] = await Promise.all([
        fetchAbsenceActs({ scope: scopeParse, page: pageParse, limit: limitParse, search, status }),
        scopeParse === "all" ? Promise.resolve(null) : fetchAbsenceActs({ scope: "all", page: 1, limit: 1 }),
    ]);

    const allResult = allProbe ?? list;
    const canSeeAll = allResult.success || (allResult.status !== 400 && allResult.status !== 403);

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
            errorMessage={list.success ? "" : list.message}
        />
    );
}
