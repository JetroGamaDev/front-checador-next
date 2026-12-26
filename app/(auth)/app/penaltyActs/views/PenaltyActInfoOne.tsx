import { findPenaltyAct } from "@/app/actions/penaltyActs-actions";
import PenaltyActView from "@/components/penaltyActs/PenaltyActView";
import AbsenceActError from "@/components/absenceActs/AbsenceActError";

export default async function PenaltyActInfoOne({ id }: { id: string }) {
    const res = await findPenaltyAct({ id: Number(id) });

    if (!res.success || !res.data) {
        return <AbsenceActError message={res.message} backHref="/app/penaltyActs" />;
    }

    return <PenaltyActView act={res.data} />;
}
