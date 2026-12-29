export interface IAbsence {
    _id?: string;
    id: number;
    idEmployee: number;
    idChecadors: number;
    category: string;
    subCategory: string;
    type: string;
    dateOfAbsence: string;
    createdAt: string;
    updatedAt: string;
    motiveJustify?: string;
    documents?: listDocuments[];

    employee?: {
        id: number;
        name: string;
        lastName: string;

        scheduleOffice?: {
            entry: string;
            exit: string;
        }

        scheduleSaturday?: {
            entry: string;
            exit: string;
        }

        scheduleLunch?: {
            entry: string;
            exit: string;
        }
    };

    department: {
        id: number;
        nameDepartment: string;
    }

    position: {
        id: number;
        namePosition: string;
    }

    checks: IChecks[];
}

// Dispositivo desde el que se hizo una acción (lo sella el back)
export interface IAuditDevice {
    type: "app" | "web" | "sistema" | "desconocido";
    name: string;
    ip?: string;
}

export interface IChecks {
    device?: IAuditDevice;
    modifiedDevice?: IAuditDevice;
    id: string;
    timestamp: string;
    type: string;
    status: string;
    message: string;
    minutesDifference: number;
    daysdaysBrokenDown: IDaysBrokenDown[];

    coordinates: {
        lat: number;
        lng: number;
    }

    incidents: null;
    createdAt: string;
    checadorId: number;

    user: {
        id: number;
        name: string;
        lastName: string;
        branch: number;
    }
    schedule: {
        entry: string;
        exit: string;
    }
}

interface IDaysBrokenDown {
    id: number;
    year: string;
    fortnightlyPeriod: number;
    day: string;
}

interface listDocuments {
    id: number;
    whoUploadId: number;
    urlDocument: string;
    createdAt: string;
    updatedAt: string;
}

export interface FetchArgsReport {
    dateInit: string;
    dateEnd: string;
}