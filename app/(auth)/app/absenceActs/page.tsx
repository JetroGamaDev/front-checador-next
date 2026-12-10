import Loading from "@/components/LoadingSpinner";
import { Suspense } from "react";
import ListAllAbsenceActs from "./views/ListAllAbsenceActs";

type SearchParams = {
    view_type?: string;
    id?: string;
    page?: string;
    limit?: string;
    search?: string;
    status?: string;
    scope?: string;
    // Acta desde la que se abrió la falta (view_type=absence)
    act?: string;
};

// Buzón de actas de inasistencia; con id abre la pantalla del acta (la campana y el push mandan aquí)
async function PageAbsenceActs({ searchParams }: { searchParams?: Promise<SearchParams> }) {
    const params = await searchParams;

    return (
        <Suspense fallback={<Loading message="Cargando datos..." />}>
            <ListAllAbsenceActs
                id={params?.id ?? "null"}
                viewType={params?.view_type ?? "list"}
                act={params?.act ?? ""}
                page={params?.page ?? "1"}
                limit={params?.limit ?? "20"}
                search={params?.search ?? ""}
                status={params?.status ?? ""}
                scope={params?.scope ?? "pending"}
            />
        </Suspense>
    );
}

export default PageAbsenceActs;
