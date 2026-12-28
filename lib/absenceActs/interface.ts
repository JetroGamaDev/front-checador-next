// Acta de inasistencia laboral (faltas injustificadas). Los textos y los firmantes los arma el back.

export type TAbsenceActStatus = "PENDIENTE_FIRMAS" | "EN_AUDIENCIA" | "CONCLUIDA" | "CANCELADA";

// EMPLOYEE, LEADER, DOH y WITNESS_1..4 (los testigos se eligen al crear el acta)
export type TAbsenceActSlotKey = string;

export type TAbsenceActResult = "JUSTIFICADA" | "INJUSTIFICADA";

export type TAbsenceActScope = "pending" | "involved" | "created" | "all";

// Los componentes del acta (firmas, testigos, formulario) también los usa el acta de penalización (/penalty-act)
export type TActKind = "absence" | "penalty";

// Campos que se capturan al crear o editar el acta
export interface IAbsenceActFields {
    workplace: string;
    schedule: string;
    noticeText: string;
    workerStatement: string;
    workerDeclinedStatement: boolean;
    // Solo el acta de penalización: día en que regresa a laborar
    returnDate?: string;
}

// GET /absence-act/by-absence/:idAbsence
export interface IAbsenceActByAbsence {
    act: { id: number; status: TAbsenceActStatus } | null;
    canCreate: boolean;
}

// Permisos de actas de la sesión (GET /absence-act/my-permissions y /penalty-act/my-permissions):
// create = pestaña "Creadas por mí", view = pestaña "Todas"
export interface IActTabPermissions {
    create: boolean;
    view: boolean;
}

// GET /absence-act/draft/:idAbsence
export interface IAbsenceActDraft {
    employeeName?: string | null;
    employeePosition?: string | null;
    absenceDate?: string | null;
    fields?: Partial<IAbsenceActFields> | null;
    signatures?: { key: TAbsenceActSlotKey; label: string; idSignatory?: number | null; name?: string | null; position?: string | null }[];
    // Ids que no pueden ser testigos (trabajador, líder y DOH)
    witnessExcludedIds?: number[] | null;
    problem?: string | null;
}

export interface IAbsenceActSignature {
    id?: number;
    key: TAbsenceActSlotKey;
    label: string;
    idSignatory?: number | null;
    name?: string | null;
    position?: string | null;
    signed: boolean;
    dateSigner?: string | null;
    withCredentials?: boolean | null;
    required?: boolean | null;
}

export interface IAbsenceActDetermination {
    result: TAbsenceActResult;
    proofPresented?: string | null;
    determinedAt?: string | null;
    determinedBy?: { name?: string | null } | null;
    // Anexo de la determinación; null para los testigos o si no se adjuntó
    proofFile?: { fileName: string; mimeType: string; size: number } | null;
}

export interface IAbsenceActContent {
    title?: string | null;
    rows?: { label: string; value?: string | null }[];
    intro?: string | null;
    facts?: { title?: string | null; text?: string | null }[];
    audience?: string | null;
    statement?: string | null;
    closing?: string | null;
    witnessesNote?: string | null;
    determinationText?: string | null;
    determinationLegal?: string | null;
}

export interface IAbsenceActViewer {
    isCreator?: boolean;
    mySlots?: TAbsenceActSlotKey[];
    hostSlots?: TAbsenceActSlotKey[];
    canEdit?: boolean;
    canRefuse?: boolean;
    // false para quien solo es testigo
    canViewAbsence?: boolean;
    // false para el propio trabajador y los testigos
    canOpenEmployeeDocuments?: boolean;
    canDetermine?: boolean;
    // Ya siempre viene en false: la determinación la firma quien está en la sesión
    determineNeedsCredentials?: boolean;
    injustifiedAvailableAt?: string | null;
    determinationProblemInjustified?: string | null;
}

// GET /absence-act/:id (y respuesta de crear, firmar, editar, negativa y determinación)
export interface IAbsenceAct {
    id: number;
    idAbsence: number;
    idEmployee: number;
    absenceDate?: string | null;
    actDate?: string | null;
    employeeName?: string | null;
    employeePosition?: string | null;
    fields?: Partial<IAbsenceActFields> | null;
    workerRefusedToSign?: boolean;
    status: TAbsenceActStatus;
    audienceStartedAt?: string | null;
    audienceEndsAt?: string | null;
    cancelledAt?: string | null;
    cancelReason?: string | null;
    createdBy?: { name?: string | null } | null;
    createdAt?: string | null;
    signatures?: IAbsenceActSignature[];
    determination?: IAbsenceActDetermination | null;
    hasDocument?: boolean;
    // Id del PDF del acta en los documentos del empleado
    idDocument?: number | null;
    content?: IAbsenceActContent | null;
    viewer?: IAbsenceActViewer | null;
}

// Fila del buzón: GET /absence-act?scope=...
export interface IAbsenceActRow {
    id: number;
    employeeName?: string | null;
    employeePosition?: string | null;
    absenceDate?: string | null;
    status: TAbsenceActStatus;
    createdAt?: string | null;
    createdBy?: { name?: string | null } | null;
    determination?: { result: TAbsenceActResult } | null;
    // Solo el buzón de actas de penalización
    suspensionDates?: string[] | null;
    signatures?: { key: TAbsenceActSlotKey; label: string; name?: string | null; idSignatory?: number | null; signed: boolean }[];
    waitingForMe?: boolean;
}

export interface IAbsenceActList {
    data: IAbsenceActRow[];
    total: number;
    page: number;
    limit: number;
}

// Credenciales de otra persona (firma en host o determinación): solo viajan con la firma, no se guardan
export interface IActCredentials {
    idCheck?: string;
    password?: string;
}
