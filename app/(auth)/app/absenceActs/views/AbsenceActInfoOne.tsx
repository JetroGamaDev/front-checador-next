import { findAbsenceAct } from "@/app/actions/absenceActs-actions";
import AbsenceActView from "@/components/absenceActs/AbsenceActView";
import AbsenceActError from "@/components/absenceActs/AbsenceActError";

export default async function AbsenceActInfoOne({ id }: { id: string }) {
    const res = await findAbsenceAct({ id: Number(id) });

    if (!res.success || !res.data) {
        return <AbsenceActError message={res.message} />;
    }

    return <AbsenceActView act={res.data} />;
}
