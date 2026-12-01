export interface INotifications {
    _id?: string;
    idIncidence: number;
    idSign: number;
    idSignatory: number;
    incidenceRef: string;
    signatureLabel: string;
    title: string;
    message: string;
    status: string;
    url: string;
    readAt: string | null;
    createdA: string | null;
    createdAt?: string | null;
    updatedAt: string | null;

    read?: boolean;

    // Ausente o "SIGNATURE" = firma pendiente; "RESULT" = aviso de solicitud aprobada o rechazada
    kind?: "SIGNATURE" | "RESULT" | null;
    // Solo en RESULT
    result?: "APPROVED" | "REFUSED" | null;
    // Solo en RESULT: se avisó porque se la registraron ya aprobada
    atCreation?: boolean | null;
}

