import { findPenalty } from "@/app/actions/penalties-actions";
import { getPenaltyActByPenalty } from "@/app/actions/penaltyActs-actions";
import { PenaltyOne } from "@/components/penalties/PenaltyInfoOne";

export default async function PenaltyInfoOne ({ id }: { id: string }) {
    
    // El acta de penalización se consulta junto con la penalización; si falla, solo no se muestran sus botones
    const [penalty, actRes] = await Promise.all([
        findPenalty({ id: Number(id) }),
        getPenaltyActByPenalty({ idPenalty: Number(id) }),
    ]);

    return <PenaltyOne penalty={penalty!} actInfo={actRes.success ? actRes.data ?? null : null}/>;
}