import Loading from "@/components/LoadingSpinner";
import { Suspense } from "react";
import ListAllPenaltyActs from "./views/ListAllPenaltyActs";

type SearchParams = {
    view_type?: string;
    id?: string;
    page?: string;
    limit?: string;
    search?: string;
    status?: string;
    scope?: string;
};

// Buzón de actas de penalización; con id abre la pantalla del acta (la campana y el push mandan aquí)
async function PagePenaltyActs({ searchParams }: { searchParams?: Promise<SearchParams> }) {
    const params = await searchParams;

    return (
        <Suspense fallback={<Loading message="Cargando datos..." />}>
            <ListAllPenaltyActs
                id={params?.id ?? "null"}
                page={params?.page ?? "1"}
                limit={params?.limit ?? "20"}
                search={params?.search ?? ""}
                status={params?.status ?? ""}
                scope={params?.scope ?? "pending"}
            />
        </Suspense>
    );
}

export default PagePenaltyActs;
