export type PendingCheckStatus = 'PENDIENTE' | 'VALIDADA' | 'RECHAZADA';

export type PendingCheckStatusFilter = PendingCheckStatus | 'TODOS';

// Por qué no se validó sola (solo en las que quedaron para DOH desde el cambio del back)
export type PendingCheckReason = 'MAS_DE_24_HORAS' | 'DIA_CON_FALTA' | 'PRENOMINA_CERRADA';

export interface IPendingCheckReview {
    idUser: number | null;
    idEmployee: number | null;
    email: string;
    name: string;
    notes: string;
    reviewedAt: string;
}

//Checada sin conexión que llegó más de 1 hora tarde y espera validación de DOH
export interface IPendingCheck {
    id: number;
    idEmployee: number;
    idCheck: number;
    idUser: number;
    eventTime: string;
    receivedAt: string;
    minutesLate: number;
    coordinates: { lat: number; lng: number };
    status: PendingCheckStatus;
    review: IPendingCheckReview | null;
    employee?: { id: number; idCheck: number; name: string; lastName: string; picture?: string; idDepartment: number };
    department?: { id: number; nameDepartment: string };
    checador?: { id: number; name: string; email: string };

    // Opcionales: no llegan en registros viejos ni con un back sin desplegar
    pendingReason?: PendingCheckReason | null;
    // true = se validó sola (llega como VALIDADA y el back no deja revisarla)
    autoValidated?: boolean | null;
    // Registro del checador donde quedó, si se validó sola
    idChecador?: number | null;
}
