import { ILeaderSlotFields } from "../leaderSignature";

export interface OverTime extends ILeaderSlotFields {
    _id?: string;
    id: number
    idEmployee: number;
    motive: string;
    date: string;
    hourInit: string;
    hourEnd: string;
    status: OvertimeRequestStatus;
    informationDate?: informationDate;
    createdAt?: string;
    incidence?: string;
    signatures?: ISignatures[];
    notes: string | null;

    createForPerson?: {
        _id: string;
        id: number;
        name: string;
        lastName: string;
    }

    employee?: {
        _id?: string;
        id: number;
        name: string;
        lastName: string;
    }

    leader?: {
        _id: string;
        id: number;
        name: string;
        lastName: string;
    };
    personDoh?: {
        _id: string;
        id: number;
        name: string;
        lastName: string;
    };

    leaderApproval: OvertimeRequestStatus;
    dohApproval: OvertimeRequestStatus;

    delete?: {
        delete: boolean;
        whoDeleteIdEmployee: number;
        reaseonDelete: string;
        dateDelete: string;
    }

    // Horas extra del empleado de lunes a domingo de esa semana (incluye este registro)
    weekOvertimeHours?: number | null;
    // Validación de DOH previa al pago (solo se imprime en el formato)
    dohValidation?: IOvertimeDohValidation | null;
    // La sesión es el DOH del registro o el de Configuración > Horas extras
    canValidateDoh?: boolean;
    // Por qué aún no se puede capturar (rechazada o las horas no han terminado)
    dohValidationProblem?: string | null;
}

export interface IOvertimeDohValidation {
    attendanceHours: number;
    doubleHours: number;
    tripleHours: number;
    idPeriod: number;
    // El spec no dice su forma: se acepta texto o un periodo
    payroll?: string | { numberPeriod?: number | null; description?: string | null; year?: string | null } | null;
    validatedBy?: { idEmployee: number; name: string } | null;
    validatedAt?: string | null;
}

export interface OverTimeAxios {
    _id?: string;
    id: number
}

export type OvertimeRequestStatus =
    | "APPROVED"
    | "REFUSED"
    | "PENDING"


export type TInputsOvertime = {
    motive: string;
    idEmployee: number | null;
    idLeader?: number | null;
    idPersonDoh?: number | null;
    date: string;
    hourInit: string;
    hourEnd: string;
    signature?: string;
    status?: OvertimeRequestStatus;
    notes: string | null;
};

type informationDate = {
    _id: string;
    id: number;
    totalHours: number;
    dateInit: string;
    dateEnd: string;
    hourInit: string;
    hourEnd: string;
}

export interface ISignatures {
    id: number;
    _id: string;
    idSignatory: number;
    name: string;
    url: string;
    label: string;
    sendNotify: boolean;
    status: "APPROVED" | "REFUSED" | "PENDING";
    key: string;
    signature?: string;
    dateApproved?: string;
    dateSigner?: string;
    // Solo en la firma "Líder": quién subió la imagen (el idSignatory sigue siendo el del líder)
    signedBy?: number | null;
    signedByRole?: "LEADER" | "SUBMANAGER" | null;
}
