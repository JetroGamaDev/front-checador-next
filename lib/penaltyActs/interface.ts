// Acta de penalización por falta injustificada. Mismas casillas y reglas de firma que el acta de inasistencia
// (trabajador, líder directo, DOH y 4 testigos); sin determinación: al completar las firmas queda CONCLUIDA.
import { IAbsenceActSignature, TAbsenceActSlotKey } from "@/lib/absenceActs/interface";

export type TPenaltyActStatus = "PENDIENTE_FIRMAS" | "CONCLUIDA" | "CANCELADA";

export type TPenaltyActScope = "pending" | "involved" | "created" | "all";

// Campos que se capturan al crear o editar el acta
export interface IPenaltyActFields {
    workplace: string;
    // Día en que regresa a laborar (texto; el back lo precarga con el día siguiente a la suspensión)
    returnDate: string;
    workerStatement: string;
    workerDeclinedStatement: boolean;
}

// GET /penalty-act/by-penalty/:idPenalty
export interface IPenaltyActByPenalty {
    act: { id: number; status: TPenaltyActStatus } | null;
    canCreate: boolean;
}

// GET /penalty-act/draft/:idPenalty
export interface IPenaltyActDraft {
    employeeName?: string | null;
    employeePosition?: string | null;
    absenceDates?: string[] | null;
    absenceActDates?: string[] | null;
    suspensionDates?: string[] | null;
    fields?: Partial<IPenaltyActFields> | null;
    signatures?: { key: TAbsenceActSlotKey; label: string; idSignatory?: number | null; name?: string | null; position?: string | null }[];
    witnessExcludedIds?: number[] | null;
    // Sin acta de inasistencia concluida como injustificada, sin DOH o sin líder: el front lo muestra y no deja crear
    problem?: string | null;
    // Falta del problema: el modal pone el link "Ir a la falta" (para generar o revisar su acta de inasistencia)
    problemAbsenceId?: number | null;
}

export interface IPenaltyActContent {
    title?: string | null;
    subtitle?: string | null;
    rows?: { label: string; value?: string | null }[];
    note?: string | null;
    intro?: string | null;
    facts?: { title?: string | null; text?: string | null }[];
    statement?: string | null;
    proofs?: string | null;
    determinationTitle?: string | null;
    determination?: string[] | null;
    closing?: string | null;
    witnessesNote?: string | null;
}

export interface IPenaltyActViewer {
    isCreator?: boolean;
    // false para quien solo es testigo
    canViewPenalty?: boolean;
    canOpenEmployeeDocuments?: boolean;
    mySlots?: TAbsenceActSlotKey[];
    hostSlots?: TAbsenceActSlotKey[];
    canEdit?: boolean;
    canRefuse?: boolean;
}

// GET /penalty-act/:id (y respuesta de crear, firmar, editar y negativa)
export interface IPenaltyAct {
    id: number;
    idPenalty: number;
    idAbsences?: number[];
    idEmployee: number;
    absenceDates?: string[] | null;
    absenceActDates?: string[] | null;
    suspensionDates?: string[] | null;
    actDate?: string | null;
    employeeName?: string | null;
    employeePosition?: string | null;
    fields?: Partial<IPenaltyActFields> | null;
    workerRefusedToSign?: boolean;
    status: TPenaltyActStatus;
    completedAt?: string | null;
    cancelledAt?: string | null;
    cancelReason?: string | null;
    createdBy?: { name?: string | null } | null;
    createdAt?: string | null;
    signatures?: IAbsenceActSignature[];
    hasDocument?: boolean;
    idDocument?: number | null;
    content?: IPenaltyActContent | null;
    viewer?: IPenaltyActViewer | null;
}

// Fila del buzón: GET /penalty-act?scope=...
export interface IPenaltyActRow {
    id: number;
    idPenalty?: number;
    employeeName?: string | null;
    employeePosition?: string | null;
    absenceDate?: string | null;
    suspensionDates?: string[] | null;
    status: TPenaltyActStatus;
    createdAt?: string | null;
    createdBy?: { name?: string | null } | null;
    signatures?: { key: TAbsenceActSlotKey; label: string; name?: string | null; idSignatory?: number | null; signed: boolean }[];
    waitingForMe?: boolean;
}

export interface IPenaltyActList {
    data: IPenaltyActRow[];
    total: number;
    page: number;
    limit: number;
}
