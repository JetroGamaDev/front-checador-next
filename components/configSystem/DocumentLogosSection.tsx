"use client";

import { useEffect, useState } from "react";
import { Button, Card, Col, Row } from "react-bootstrap";
import { getDocumentLogos, getDocumentLogosPreview } from "@/app/actions/documentLogos-actions";
import { useModals } from "@/context/ModalContext";
import { openBlankTab, showPdfInTab } from "@/lib/openPdfTab";
import { IDocumentLogos } from "@/lib/documentLogos/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import ErrorOverlay from "../ErrorOverlay";
import OverLay from "../templates/OverLay";
import DocumentLogoCard from "./DocumentLogoCard";

type FeedbackState = "loading" | "error" | null;

// Por si el back no manda los límites
const DEFAULT_LIMITS: IDocumentLogos["limits"] = { width: { min: 20, max: 220 }, height: { min: 10, max: 80 } };

// Configuración → Logos de documentos. Va aparte del PUT /configSystem.
export default function DocumentLogosSection() {
    const { modalConfirm } = useModals();
    const [data, setData] = useState<IDocumentLogos | null>(null);
    const [loadError, setLoadError] = useState("");
    const [feedback, setFeedback] = useState<FeedbackState>("loading");
    const [feedbackMsg, setFeedbackMsg] = useState("Cargando logos...");

    useEffect(() => {
        let active = true;
        getDocumentLogos()
            .then((res) => {
                if (!active) return;
                if (res.success && res.data) {
                    setData(res.data);
                    setLoadError("");
                } else {
                    setLoadError(res.message || "No se pudieron cargar los logos de documentos");
                }
            })
            .catch(() => {
                if (active) setLoadError("No se pudieron cargar los logos de documentos");
            })
            .finally(() => {
                if (active) setFeedback(null);
            });
        return () => {
            active = false;
        };
    }, []);

    const handlePreview = () => {
        modalConfirm("¿Quieres abrir la vista previa del encabezado?", async () => {
            const tab = openBlankTab();
            try {
                setFeedback("loading");
                setFeedbackMsg("Generando vista previa...");

                const res = await getDocumentLogosPreview();

                if (!res.success || !res.data) {
                    tab?.close();
                    setFeedbackMsg(res.message || "No se pudo generar la vista previa");
                    setFeedback("error");
                    return;
                }

                showPdfInTab(tab, res.data.base64, res.data.fileName);
                setFeedback(null);
            } catch {
                tab?.close();
                setFeedbackMsg("Error inesperado al generar la vista previa");
                setFeedback("error");
            }
        });
    };

    return (
        <>
            <Card className="border-0 shadow-sm mt-3">
                <Card.Body>
                    <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap">
                        <div>
                            <Card.Title className="mb-1 fs-4">Logos de documentos</Card.Title>
                            <p className="text-muted small mb-0">
                                Logo y tamaño del encabezado de los PDF (permisos, vacaciones, constancias, responsivas y actas de inasistencia).
                                Los PDF que ya se generaron no cambian; solo los nuevos salen con el logo nuevo.
                            </p>
                        </div>

                        <ConditionalRender cond={!!data}>
                            <OverLay string="Abre un PDF de muestra con los logos guardados">
                                <Button
                                    variant="primary"
                                    className="d-inline-flex align-items-center fw-semibold px-2 px-md-3"
                                    onClick={handlePreview}
                                    disabled={feedback === "loading"}
                                >
                                    <i className="bi bi-file-earmark-pdf" />
                                    <span className="d-none d-md-inline ms-2">Vista previa del encabezado</span>
                                </Button>
                            </OverLay>
                        </ConditionalRender>
                    </div>

                    <hr />

                    <ConditionalRender cond={!!loadError && !data}>
                        <div className="text-center text-muted py-4">
                            <i className="bi bi-image d-block mb-2" style={{ fontSize: "2.5rem" }} />
                            <span className="fw-semibold">{loadError}</span>
                        </div>
                    </ConditionalRender>

                    <ConditionalRender cond={!!data}>
                        <Row className="g-3">
                            {(data?.slots ?? []).map((slot) => (
                                <Col key={slot.key} xs={12} lg={6}>
                                    <DocumentLogoCard
                                        slot={slot}
                                        limits={data?.limits ?? DEFAULT_LIMITS}
                                        defaults={data?.defaults?.[slot.key]}
                                        maxBytes={data?.maxBytes ?? 2 * 1024 * 1024}
                                        unit={data?.unit ?? "pt"}
                                        onChanged={setData}
                                    />
                                </Col>
                            ))}
                        </Row>
                    </ConditionalRender>
                </Card.Body>
            </Card>

            <ConditionalRender cond={feedback === "loading"}>
                <Loading message={feedbackMsg} />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "error"}>
                <ErrorOverlay message={feedbackMsg} onDone={() => setFeedback(null)} />
            </ConditionalRender>
        </>
    );
}
