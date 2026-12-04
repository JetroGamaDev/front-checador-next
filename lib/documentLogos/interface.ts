// Logos del encabezado de los PDF del sistema (Configuración → Logos de documentos)

// primary = logo principal (izquierda, siempre existe); secondary = logo opcional (derecha)
export type TDocumentLogoSlot = "primary" | "secondary";

export interface IDocumentLogoSize {
    width: number;
    height: number;
}

export interface IDocumentLogoSlotInfo {
    key: TDocumentLogoSlot;
    label: string;
    // secondary con false: no se dibuja
    configured: boolean;
    // primary con false: es el logo de siempre
    customImage: boolean;
    // Caja máxima en puntos PDF; la imagen se ajusta dentro sin deformarse
    width: number;
    height: number;
    pixelWidth?: number | null;
    pixelHeight?: number | null;
    // Aviso de poca resolución
    warning?: string | null;
    updatedAt?: string | null;
    updatedBy?: string | { name?: string | null } | null;
}

export interface IDocumentLogos {
    slots: IDocumentLogoSlotInfo[];
    limits: {
        width: { min: number; max: number };
        height: { min: number; max: number };
    };
    defaults: Record<TDocumentLogoSlot, IDocumentLogoSize>;
    maxBytes: number;
    unit: string;
}
