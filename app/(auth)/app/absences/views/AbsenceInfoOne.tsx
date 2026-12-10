import { findAbsence } from "@/app/actions/absences-actions";
import { getActByAbsence } from "@/app/actions/absenceActs-actions";
import { AbsenceOne } from "@/components/absences/AbsenceInfoOne";

// fromAct: la falta se abrió con "Ver falta" desde esa acta (módulo Actas de inasistencia)
export default async function AbsenceInfoOne ({ id, fromAct = null }: { id: string; fromAct?: number | null }) {
    
    // El acta de inasistencia se consulta junto con la falta; si falla, solo no se muestran sus botones
    const [absence, actRes] = await Promise.all([
        findAbsence({ id: Number(id) }),
        getActByAbsence({ idAbsence: Number(id) }),
    ]);

    return <AbsenceOne absence={absence!} actInfo={actRes.success ? actRes.data ?? null : null} fromAct={fromAct}/>;
}