import { findAbsence } from "@/app/actions/absences-actions";
import { getActByAbsence } from "@/app/actions/absenceActs-actions";
import { AbsenceOne } from "@/components/absences/AbsenceInfoOne";

export default async function AbsenceInfoOne ({ id }: { id: string }) {
    
    // El acta de inasistencia se consulta junto con la falta; si falla, solo no se muestran sus botones
    const [absence, actRes] = await Promise.all([
        findAbsence({ id: Number(id) }),
        getActByAbsence({ idAbsence: Number(id) }),
    ]);

    return <AbsenceOne absence={absence!} actInfo={actRes.success ? actRes.data ?? null : null}/>;
}