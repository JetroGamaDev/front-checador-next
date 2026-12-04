"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Col, Form, InputGroup, Row } from "react-bootstrap";
import { deleteDocumentLogo, getDocumentLogoImage, updateDocumentLogo } from "@/app/actions/documentLogos-actions";
import { useModals } from "@/context/ModalContext";
import { formatDateHours } from "@/lib/helpers";
import { IDocumentLogos, IDocumentLogoSize, IDocumentLogoSlotInfo } from "@/lib/documentLogos/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import OverLay from "../templates/OverLay";

type FeedbackState = "loading" | "success" | "error" | null;

const ACCEPTED_TYPES = ["image/png", "image/jpeg"];
// Escala de la caja de muestra: 1 pt = 1.5 px en pantalla
const PREVIEW_SCALE = 1.5;

function updatedByName(value: IDocumentLogoSlotInfo["updatedBy"]) {
    if (!value) return "";
    return typeof value === "string" ? value : value.name ?? "";
}

function statusBadge(slot: IDocumentLogoSlotInfo) {
    const base = "badge rounded-pill px-3 py-2 fw-semibold border";
    if (slot.key === "primary") {
        return slot.customImage
            ? <span className={`${base} bg-info-subtle text-info-emphasis border-info-subtle`}>Personalizado</span>
            : <span className={`${base} bg-secondary-subtle text-secondary-emphasis border-secondary-subtle`}>Predeterminado</span>;
    }
    return slot.configured
        ? <span className={`${base} bg-success-subtle text-success-emphasis border-success-subtle`}>Configurado</span>
        : <span className={`${base} bg-secondary-subtle text-secondary-emphasis border-secondary-subtle`}>Sin logo</span>;
}

export default function DocumentLogoCard({
    slot,
    limits,
    defaults,
    maxBytes,
    unit,
    onChanged,
}: {
    slot: IDocumentLogoSlotInfo;
    limits: IDocumentLogos["limits"];
    defaults?: IDocumentLogoSize;
    maxBytes: number;
    unit: string;
    // El back regresa la misma forma que el GET: la sección la usa para refrescar las tarjetas
    onChanged: (data: IDocumentLogos) => void;
}) {
    const { modalConfirm } = useModals();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [width, setWidth] = useState(String(slot.width ?? ""));
    const [height, setHeight] = useState(String(slot.height ?? ""));
    const [file, setFile] = useState<File | null>(null);
    const [localPreview, setLocalPreview] = useState<string | null>(null);
    const [currentImg, setCurrentImg] = useState<string | null>(null);
    const [fileError, setFileError] = useState("");
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [pendingData, setPendingData] = useState<IDocumentLogos | null>(null);

    const isPrimary = slot.key === "primary";
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;

    // Después de guardar o quitar, el back manda medidas nuevas
    useEffect(() => {
        setWidth(String(slot.width ?? ""));
        setHeight(String(slot.height ?? ""));
    }, [slot.width, slot.height, slot.updatedAt]);

    // Imagen actual (no se pide si el logo no está configurado); updatedAt la vuelve a pedir al cambiar
    useEffect(() => {
        if (!slot.configured) {
            setCurrentImg(null);
            return;
        }
        let active = true;
        getDocumentLogoImage({ slot: slot.key })
            .then((res) => {
                if (active) setCurrentImg(res.success && res.data ? res.data : null);
            })
            .catch(() => {
                if (active) setCurrentImg(null);
            });
        return () => {
            active = false;
        };
    }, [slot.key, slot.configured, slot.customImage, slot.updatedAt]);

    // La vista previa local se libera al cambiar de archivo o salir de la pantalla
    useEffect(() => {
        if (!file) {
            setLocalPreview(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setLocalPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const clearFile = () => {
        setFile(null);
        setFileError("");
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0] ?? null;
        setFileError("");
        if (!selected) {
            setFile(null);
            return;
        }
        if (!ACCEPTED_TYPES.includes(selected.type)) {
            setFileError("La imagen debe ser PNG o JPG");
            setFile(null);
            e.target.value = "";
            return;
        }
        if (selected.size > maxBytes) {
            setFileError(`La imagen pesa más de ${maxMb} MB`);
            setFile(null);
            e.target.value = "";
            return;
        }
        setFile(selected);
    };

    const widthNum = Number(width);
    const heightNum = Number(height);
    const widthInvalid = !width || !Number.isFinite(widthNum) || widthNum < limits.width.min || widthNum > limits.width.max;
    const heightInvalid = !height || !Number.isFinite(heightNum) || heightNum < limits.height.min || heightNum > limits.height.max;
    // El secundario la primera vez necesita imagen
    const needsImage = !isPrimary && !slot.configured && !file;

    const handleSave = () => {
        if (widthInvalid || heightInvalid) return;
        if (needsImage) {
            setFileError("Selecciona una imagen para el logo secundario");
            return;
        }

        modalConfirm(`¿Seguro que quieres guardar el ${slot.label.toLowerCase()}?`, async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Guardando logo...");

                const formData = new FormData();
                if (file) formData.append("img", file);
                formData.append("width", String(widthNum));
                formData.append("height", String(heightNum));

                const res = await updateDocumentLogo({ slot: slot.key, formData });

                if (!res.success || !res.data) {
                    setFeedbackMsg(res.message || "No se pudo guardar el logo");
                    setFeedback("error");
                    return;
                }

                clearFile();
                setPendingData(res.data);
                setFeedbackMsg(res.message || "Logo guardado correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    const handleDelete = () => {
        const question = isPrimary
            ? "¿Seguro que quieres restablecer el logo principal? Se usará el logo de siempre con sus medidas originales."
            : "¿Seguro que quieres quitar el logo secundario? Los PDF nuevos ya no lo mostrarán.";

        modalConfirm(question, async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg(isPrimary ? "Restableciendo logo..." : "Quitando logo...");

                const res = await deleteDocumentLogo({ slot: slot.key });

                if (!res.success || !res.data) {
                    setFeedbackMsg(res.message || "No se pudo actualizar el logo");
                    setFeedback("error");
                    return;
                }

                clearFile();
                setPendingData(res.data);
                setFeedbackMsg(res.message || "Logo actualizado correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    // Restablecer tiene sentido si hay imagen propia o medidas distintas a las originales
    const canReset = isPrimary
        ? slot.customImage || (!!defaults && (slot.width !== defaults.width || slot.height !== defaults.height))
        : slot.configured;

    const shownImg = localPreview ?? currentImg;
    const boxWidth = (widthInvalid ? slot.width : widthNum) * PREVIEW_SCALE;
    const boxHeight = (heightInvalid ? slot.height : heightNum) * PREVIEW_SCALE;
    const updater = updatedByName(slot.updatedBy);

    return (
        <>
            <Card className="border rounded-4 h-100">
                <Card.Body className="p-3 p-md-4 d-flex flex-column gap-3">
                    <div className="d-flex align-items-center justify-content-between gap-2">
                        <div>
                            <h6 className="fw-bold mb-0">{slot.label}</h6>
                            <span className="small text-muted">{isPrimary ? "A la izquierda del encabezado" : "A la derecha del encabezado (opcional)"}</span>
                        </div>
                        {statusBadge(slot)}
                    </div>

                    {/* Caja a escala con las medidas capturadas; fondo blanco como la hoja del PDF */}
                    <div className="bg-white rounded-3 border p-3 d-flex flex-column align-items-center justify-content-center gap-2" style={{ minHeight: 170 }}>
                        <div
                            className="d-flex align-items-center justify-content-center border border-secondary"
                            style={{
                                width: boxWidth,
                                height: boxHeight,
                                maxWidth: "100%",
                                borderStyle: "dashed",
                            }}
                        >
                            <ConditionalRender cond={!!shownImg}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={shownImg ?? ""}
                                    alt={slot.label}
                                    style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                                />
                            </ConditionalRender>
                            <ConditionalRender cond={!shownImg}>
                                <i className="bi bi-image text-secondary" style={{ fontSize: "1.5rem" }} />
                            </ConditionalRender>
                        </div>
                        <span className="small text-secondary text-center">
                            {localPreview
                                ? "Vista previa (sin guardar)"
                                : !slot.configured
                                    ? "No se dibuja en los PDF"
                                    : "Logo actual"}
                        </span>
                    </div>

                    <ConditionalRender cond={!!slot.warning}>
                        <Alert variant="none" className="py-2 mb-0 small fw-semibold bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                            <i className="bi bi-exclamation-triangle me-2" />
                            {slot.warning}
                        </Alert>
                    </ConditionalRender>

                    <Row className="g-2">
                        <Col xs={6}>
                            <Form.Group>
                                <Form.Label className="fw-semibold small mb-1">Ancho ({unit})</Form.Label>
                                <InputGroup size="sm">
                                    <Form.Control
                                        type="number"
                                        min={limits.width.min}
                                        max={limits.width.max}
                                        step={1}
                                        value={width}
                                        isInvalid={widthInvalid}
                                        onChange={(e) => setWidth(e.target.value)}
                                    />
                                    <Form.Control.Feedback type="invalid">
                                        Entre {limits.width.min} y {limits.width.max}
                                    </Form.Control.Feedback>
                                </InputGroup>
                            </Form.Group>
                        </Col>
                        <Col xs={6}>
                            <Form.Group>
                                <Form.Label className="fw-semibold small mb-1">Alto ({unit})</Form.Label>
                                <InputGroup size="sm">
                                    <Form.Control
                                        type="number"
                                        min={limits.height.min}
                                        max={limits.height.max}
                                        step={1}
                                        value={height}
                                        isInvalid={heightInvalid}
                                        onChange={(e) => setHeight(e.target.value)}
                                    />
                                    <Form.Control.Feedback type="invalid">
                                        Entre {limits.height.min} y {limits.height.max}
                                    </Form.Control.Feedback>
                                </InputGroup>
                            </Form.Group>
                        </Col>
                        <Col xs={12}>
                            <Form.Text className="text-muted">72 pt = 1 pulgada · la hoja mide 595 pt de ancho</Form.Text>
                        </Col>
                    </Row>

                    <Form.Group>
                        <Form.Label className="fw-semibold small mb-1">Imagen</Form.Label>
                        <div className="d-flex gap-2">
                            <Form.Control
                                ref={fileInputRef}
                                type="file"
                                size="sm"
                                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                                isInvalid={!!fileError}
                                onChange={handleFileChange}
                            />
                            <ConditionalRender cond={!!file}>
                                <OverLay string="Quitar la imagen seleccionada" placement="top">
                                    <Button variant="outline-secondary" size="sm" onClick={clearFile} aria-label="Quitar la imagen seleccionada">
                                        <i className="bi bi-x-lg" />
                                    </Button>
                                </OverLay>
                            </ConditionalRender>
                        </div>
                        <ConditionalRender cond={!!fileError}>
                            <div className="invalid-feedback d-block">{fileError}</div>
                        </ConditionalRender>
                        <Form.Text className="text-muted">
                            PNG o JPG, máximo {maxMb} MB. Recomendado: PNG con fondo transparente.
                            {slot.pixelWidth && slot.pixelHeight ? ` Imagen actual: ${slot.pixelWidth} × ${slot.pixelHeight} px.` : ""}
                        </Form.Text>
                    </Form.Group>

                    <ConditionalRender cond={!!slot.updatedAt}>
                        <span className="small text-muted">
                            Actualizado{updater ? ` por ${updater}` : ""} el {formatDateHours(slot.updatedAt ?? undefined)}
                        </span>
                    </ConditionalRender>

                    <div className="d-flex justify-content-end gap-2 mt-auto flex-wrap">
                        <ConditionalRender cond={canReset}>
                            <Button
                                variant={isPrimary ? "outline-secondary" : "outline-danger"}
                                onClick={handleDelete}
                                disabled={feedback === "loading"}
                            >
                                <i className={`bi ${isPrimary ? "bi-arrow-counterclockwise" : "bi-trash"} me-2`} />
                                {isPrimary ? "Restablecer" : "Quitar"}
                            </Button>
                        </ConditionalRender>
                        <Button
                            variant="success"
                            onClick={handleSave}
                            disabled={feedback === "loading" || widthInvalid || heightInvalid}
                        >
                            <i className="bi bi-check-lg me-2" />
                            Guardar
                        </Button>
                    </div>
                </Card.Body>
            </Card>

            <ConditionalRender cond={feedback === "loading"}>
                <Loading message={feedbackMsg} />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "success"}>
                <SuccessOverlay
                    message={feedbackMsg}
                    onDone={() => {
                        setFeedback(null);
                        if (pendingData) onChanged(pendingData);
                        setPendingData(null);
                    }}
                />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "error"}>
                <ErrorOverlay message={feedbackMsg} onDone={() => setFeedback(null)} />
            </ConditionalRender>
        </>
    );
}
