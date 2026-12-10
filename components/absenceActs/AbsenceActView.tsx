"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Card, Col, Container, Row } from "react-bootstrap";
import { getAbsenceActPdf, getAbsenceActProof, getAbsenceActSignature, refuseAbsenceAct } from "@/app/actions/absenceActs-actions";
import { fetchEmployees } from "@/app/actions/employee-actions";
import { useModals } from "@/context/ModalContext";
import { Employee } from "@/lib/definitions";
import { formatCreatedAt, formatDateHours } from "@/lib/helpers";
import { openBlankTab, showPdfInTab } from "@/lib/openPdfTab";
import { IAbsenceAct, IAbsenceActSignature } from "@/lib/absenceActs/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import ModalBlur from "../ModalBlur";
import OverLay from "../templates/OverLay";
import { ActDocumentPreview, ActResultBadge, ActStatusBadge, formatFileSize } from "./ActShared";
import ActSignatureBox from "./ActSignatureBox";
import ActSignModal from "./ActSignModal";
import ActFormModal from "./ActFormModal";
import ActRefusalModal from "./ActRefusalModal";
import ActDeterminationModal from "./ActDeterminationModal";
import { witnessesFromSignatures } from "./ActWitnessesFields";

type FeedbackState = "loading" | "success" | "error" | null;

type OpenModal =
    | { type: "sign"; slot: IAbsenceActSignature; host: boolean }
    | { type: "edit"; employees: Employee[] }
    // Solo actas viejas sin testigos
    | { type: "refusal"; employees: Employee[] }
    | { type: "determination" }
    | null;

export default function AbsenceActView({ act: initialAct }: { act: IAbsenceAct }) {
    const router = useRouter();
    // from=absence: el acta se abrió con "Ver acta" desde el detalle de la falta (módulo de Faltas)
    const fromAbsence = useSearchParams().get("from") === "absence";
    const { modalConfirm } = useModals();
    // Las respuestas de firmar, editar, negativa y determinación traen el acta actualizada
    const [act, setAct] = useState<IAbsenceAct>(initialAct);
    const [modal, setModal] = useState<OpenModal>(null);
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [determinationImg, setDeterminationImg] = useState<string | null>(null);
    // 409 en la negativa: al cerrar el aviso se recarga el acta
    const [refreshOnError, setRefreshOnError] = useState(false);

    useEffect(() => {
        setAct(initialAct);
    }, [initialAct]);

    const viewer = act.viewer ?? {};
    const mySlots = viewer.mySlots ?? [];
    const hostSlots = viewer.hostSlots ?? [];
    const waitingSignatures = act.status === "PENDIENTE_FIRMAS";
    const visibleSignatures = (act.signatures ?? []).filter((s) => s.required !== false);
    const canDetermine = viewer.canDetermine === true && act.status === "EN_AUDIENCIA";
    // Descargar / imprimir: hasta que estén todas las firmas (la del trabajador cuenta si se negó)
    // y DOH ya haya hecho la determinación
    const signaturesComplete = visibleSignatures.length > 0 && visibleSignatures.every(
        (s) => s.signed || (s.key === "EMPLOYEE" && act.workerRefusedToSign === true)
    );
    const canPrint = signaturesComplete && !!act.determination;
    // Trabajador, líder y DOH no pueden ser testigos
    const witnessExcludedIds = [
        act.idEmployee,
        ...(act.signatures ?? []).filter((s) => !s.key.startsWith("WITNESS_") && s.idSignatory).map((s) => Number(s.idSignatory)),
    ].filter(Boolean);

    // Firma de DOH en la determinación
    useEffect(() => {
        if (!act.determination) {
            setDeterminationImg(null);
            return;
        }
        let active = true;
        getAbsenceActSignature({ id: act.id, slotKey: "DETERMINATION" })
            .then((res) => {
                if (active) setDeterminationImg(res.success && res.data ? res.data : null);
            })
            .catch(() => {
                if (active) setDeterminationImg(null);
            });
        return () => {
            active = false;
        };
    }, [act.id, act.determination]);

    const applyAct = (updated: IAbsenceAct | undefined) => {
        setModal(null);
        if (updated?.id) setAct(updated);
        router.refresh();
    };

    // Desde la falta se regresa a ella; si no, al buzón
    const handleBack = () => {
        setFeedback("loading");
        setFeedbackMsg("Cargando...");
        router.push(fromAbsence && act.idAbsence ? `/app/absences?view_type=form&id=${act.idAbsence}` : "/app/absenceActs");
    };

    // "Ver falta"
    //  - Desde Faltas: se regresa a la falta de la que se abrió el acta.
    //  - Desde el buzón (o una notificación): la falta se abre dentro de este módulo, en solo lectura, y al
    //    regresar vuelve al acta y no al módulo de Faltas, que testigos y líderes no tienen.
    const handleGoAbsence = () => {
        if (!act.idAbsence) return;
        setFeedback("loading");
        setFeedbackMsg("Cargando...");
        router.push(
            fromAbsence
                ? `/app/absences?view_type=form&id=${act.idAbsence}`
                : `/app/absenceActs?view_type=absence&id=${act.idAbsence}&act=${act.id}`
        );
    };

    // Empleados para el buscador de testigos; el modal se abre hasta tenerlos
    const openWithEmployees = async (type: "edit" | "refusal") => {
        try {
            setFeedback("loading");
            setFeedbackMsg("Cargando empleados...");
            const res = await fetchEmployees({ page: 1, limit: 500 });
            setFeedback(null);
            setModal({ type, employees: res.data ?? [] });
        } catch {
            setFeedbackMsg("No se pudieron cargar los empleados");
            setFeedback("error");
        }
    };

    // Los testigos ya están en el acta: solo se confirma la negativa
    const handleRefuse = () => {
        modalConfirm("¿Seguro que quieres registrar que el trabajador se negó a firmar?", async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Registrando negativa...");

                const res = await refuseAbsenceAct({ id: act.id });

                if (!res.success) {
                    // Acta creada antes del cambio: hay que escoger los testigos
                    if (res.status === 400 && /no tiene testigos/i.test(res.message ?? "")) {
                        await openWithEmployees("refusal");
                        return;
                    }
                    setRefreshOnError(res.status === 409);
                    setFeedbackMsg(res.message || "No se pudo registrar la negativa a firmar");
                    setFeedback("error");
                    return;
                }

                if (res.data?.id) setAct(res.data);
                setFeedbackMsg(res.message || "Negativa registrada correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    // Comprobante anexo de la determinación en otra pestaña
    const handleProof = () => {
        modalConfirm("¿Quieres abrir el comprobante?", async () => {
            const tab = openBlankTab();
            try {
                setFeedback("loading");
                setFeedbackMsg("Abriendo comprobante...");

                const res = await getAbsenceActProof({ id: act.id });

                if (!res.success || !res.data) {
                    tab?.close();
                    setFeedbackMsg(res.message || "No se pudo abrir el comprobante");
                    setFeedback("error");
                    return;
                }

                showPdfInTab(tab, res.data.base64, act.determination?.proofFile?.fileName || res.data.fileName, res.data.mimeType);
                setFeedback(null);
            } catch {
                tab?.close();
                setFeedbackMsg("Error inesperado al abrir el comprobante");
                setFeedback("error");
            }
        });
    };

    const handleFeedbackDone = () => {
        const wasSuccess = feedback === "success";
        setFeedback(null);
        if (wasSuccess || refreshOnError) {
            setRefreshOnError(false);
            router.refresh();
        }
    };

    // PDF en otra pestaña
    const handlePdf = () => {
        if (!canPrint) return;
        modalConfirm("¿Quieres abrir el PDF del acta?", async () => {
            const tab = openBlankTab();
            try {
                setFeedback("loading");
                setFeedbackMsg("Generando PDF...");

                const res = await getAbsenceActPdf({ id: act.id });

                if (!res.success || !res.data) {
                    tab?.close();
                    setFeedbackMsg(res.message || "No se pudo generar el PDF del acta");
                    setFeedback("error");
                    return;
                }

                showPdfInTab(tab, res.data.base64, res.data.fileName);
                setFeedback(null);
            } catch {
                tab?.close();
                setFeedbackMsg("Error inesperado al generar el PDF");
                setFeedback("error");
            }
        });
    };

    return (
        <>
            <Container className="py-3" style={{ maxWidth: "1600px" }}>
                <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
                    <div className="d-flex gap-2 flex-wrap">
                        {/* Deshabilitado hasta tener todas las firmas y la determinación de DOH.
                            El span recibe el mouse para que el tooltip salga aunque el botón esté deshabilitado */}
                        <OverLay string={canPrint ? "Abre el PDF del acta en otra pestaña" : "Disponible cuando estén todas las firmas y la determinación de DOH"}>
                            <span className="d-inline-block">
                                <Button
                                    variant="primary"
                                    className="d-inline-flex align-items-center fw-semibold px-2 px-md-3"
                                    onClick={handlePdf}
                                    disabled={feedback === "loading" || !canPrint}
                                    style={!canPrint ? { pointerEvents: "none" } : undefined}
                                >
                                    <i className="bi bi-printer" />
                                    <span className="d-none d-md-inline ms-2">Descargar / imprimir</span>
                                </Button>
                            </span>
                        </OverLay>

                        <ConditionalRender cond={viewer.canEdit === true && waitingSignatures}>
                            <OverLay string="Solo se puede editar antes de la primera firma">
                                <Button
                                    variant="info"
                                    className="d-inline-flex align-items-center fw-semibold px-2 px-md-3"
                                    onClick={() => openWithEmployees("edit")}
                                    disabled={feedback === "loading"}
                                >
                                    <i className="bi bi-pencil" />
                                    <span className="d-none d-md-inline ms-2">Editar acta</span>
                                </Button>
                            </OverLay>
                        </ConditionalRender>

                        <ConditionalRender cond={viewer.canRefuse === true && waitingSignatures}>
                            <OverLay string="La casilla del trabajador queda como «Se negó a firmar»; las demás firmas siguen">
                                <Button
                                    variant="outline-danger"
                                    className="d-inline-flex align-items-center fw-semibold px-2 px-md-3"
                                    onClick={handleRefuse}
                                    disabled={feedback === "loading"}
                                >
                                    <i className="bi bi-person-x" />
                                    <span className="d-none d-md-inline ms-2">El trabajador se negó a firmar</span>
                                </Button>
                            </OverLay>
                        </ConditionalRender>

                        <ConditionalRender cond={canDetermine}>
                            <OverLay string="Determina si la falta queda justificada o injustificada">
                                <Button
                                    variant="success"
                                    className="d-inline-flex align-items-center fw-semibold px-2 px-md-3 btn-needs-signature"
                                    onClick={() => setModal({ type: "determination" })}
                                    disabled={feedback === "loading"}
                                >
                                    <i className="bi bi-clipboard-check" />
                                    <span className="d-none d-md-inline ms-2">Determinación</span>
                                </Button>
                            </OverLay>
                        </ConditionalRender>
                    </div>

                    <div className="d-flex gap-2 flex-wrap">
                        {/* Los que solo son testigos no ven la falta */}
                        <ConditionalRender cond={viewer.canViewAbsence === true}>
                            <OverLay string="Abre el detalle de la falta">
                                <Button
                                    variant="outline-info"
                                    onClick={handleGoAbsence}
                                    disabled={feedback === "loading" || !act.idAbsence}
                                    className="d-inline-flex align-items-center gap-2 fw-semibold px-2 px-md-3"
                                >
                                    <i className="bi bi-calendar-x" />
                                    <span className="d-none d-md-inline">Ver falta</span>
                                </Button>
                            </OverLay>
                        </ConditionalRender>
                        <Button
                            variant="outline-secondary"
                            onClick={handleBack}
                            disabled={feedback === "loading"}
                            className="d-inline-flex align-items-center gap-2 fw-semibold px-2 px-md-3"
                        >
                            <i className="bi bi-arrow-left" />
                            Regresar
                        </Button>
                    </div>
                </div>

                <div className="mb-3 mx-auto" style={{ maxWidth: "1200px" }}>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <h1 className="mb-0 ms-1">Acta de inasistencia</h1>
                        <ActStatusBadge status={act.status} />
                    </div>
                    <p className="text-muted mb-0 ms-1 text-uppercase">
                        {act.employeeName || "—"}
                        {act.employeePosition ? ` · ${act.employeePosition}` : ""}
                        {` · Falta del ${formatCreatedAt(act.absenceDate ?? undefined)}`}
                    </p>

                    <ConditionalRender cond={act.status === "CANCELADA"}>
                        <div className="mt-2 ms-1 small text-muted">
                            <i className="bi bi-x-circle me-1" />
                            Cancelada{act.cancelledAt ? ` el ${formatDateHours(act.cancelledAt)}` : ""}
                            {act.cancelReason ? `: ${act.cancelReason}` : ""}
                        </div>
                    </ConditionalRender>
                </div>

                <Card className="border shadow-sm rounded-4 mx-auto mb-3" style={{ maxWidth: "1200px" }}>
                    <Card.Body className="p-3 p-md-4">
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                            <h6 className="fw-bold mb-0">Vista previa</h6>
                            <span className="small text-muted">
                                Creada por {act.createdBy?.name || "—"}
                                {act.createdAt ? ` el ${formatDateHours(act.createdAt)}` : ""}
                            </span>
                        </div>
                        <Card className="border rounded-0">
                            <Card.Body>
                                <ActDocumentPreview content={act.content} showDetermination={!!act.determination} />
                            </Card.Body>
                        </Card>
                    </Card.Body>
                </Card>

                <Card className="border rounded-4 mx-auto mb-3" style={{ maxWidth: "1200px" }}>
                    <Card.Body className="p-3 p-md-4">
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                            <h6 className="fw-bold mb-0">
                                <i className="bi bi-pen text-warning me-2" />
                                Firmas
                            </h6>
                            <span className="badge rounded-pill px-3 py-2 fw-semibold bg-info-subtle text-info-emphasis border border-info-subtle">
                                {visibleSignatures.filter((s) => s.signed).length} de {visibleSignatures.length}
                            </span>
                        </div>

                        <ConditionalRender cond={visibleSignatures.length === 0}>
                            <div className="text-center text-muted py-4">
                                <i className="bi bi-pen d-block mb-2" style={{ fontSize: "2rem" }} />
                                Esta acta no tiene recuadros de firma
                            </div>
                        </ConditionalRender>

                        <Row className="g-3">
                            {visibleSignatures.map((slot) => {
                                const refused = slot.key === "EMPLOYEE" && act.workerRefusedToSign === true;
                                const mine = mySlots.includes(slot.key);
                                const host = !mine && hostSlots.includes(slot.key);
                                return (
                                    <ActSignatureBox
                                        key={slot.key}
                                        actId={act.id}
                                        slot={slot}
                                        refused={refused}
                                        canSign={waitingSignatures && !refused && !slot.signed && (mine || host)}
                                        host={host}
                                        onSign={() => setModal({ type: "sign", slot, host })}
                                    />
                                );
                            })}
                        </Row>
                    </Card.Body>
                </Card>

                <ConditionalRender cond={!!act.determination}>
                    <Card className="border rounded-4 mx-auto" style={{ maxWidth: "1200px" }}>
                        <Card.Body className="p-3 p-md-4">
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                                <h6 className="fw-bold mb-0">
                                    <i className="bi bi-clipboard-check text-success me-2" />
                                    Determinación
                                </h6>
                                <ActResultBadge result={act.determination?.result} />
                            </div>

                            <Row className="g-3 align-items-center">
                                <Col xs={12} md={7}>
                                    <div className="d-flex flex-column gap-2">
                                        <div>
                                            <div className="text-muted small">Comprobante presentado</div>
                                            <div className="fw-semibold text-break">{act.determination?.proofPresented || "—"}</div>
                                        </div>
                                        <div>
                                            <div className="text-muted small">Determinó</div>
                                            <div className="fw-semibold text-uppercase">{act.determination?.determinedBy?.name || "—"}</div>
                                        </div>
                                        <div>
                                            <div className="text-muted small">Fecha</div>
                                            <div className="fw-semibold">{formatDateHours(act.determination?.determinedAt ?? undefined)}</div>
                                        </div>
                                        <ConditionalRender cond={!!act.determination?.proofFile}>
                                            <div>
                                                <div className="text-muted small">Anexo: comprobante</div>
                                                <div className="d-flex flex-wrap align-items-center gap-2">
                                                    <span className="fw-semibold text-break small">
                                                        {act.determination?.proofFile?.fileName}
                                                        <span className="text-muted fw-normal"> · {formatFileSize(act.determination?.proofFile?.size)}</span>
                                                    </span>
                                                    <OverLay string="Abre el comprobante en otra pestaña">
                                                        <Button
                                                            variant="outline-primary"
                                                            size="sm"
                                                            className="d-inline-flex align-items-center fw-semibold"
                                                            onClick={handleProof}
                                                            disabled={feedback === "loading"}
                                                        >
                                                            <i className="bi bi-paperclip" />
                                                            <span className="d-none d-md-inline ms-1">Ver comprobante</span>
                                                        </Button>
                                                    </OverLay>
                                                </div>
                                            </div>
                                        </ConditionalRender>
                                        <ConditionalRender cond={act.hasDocument === true && viewer.canOpenEmployeeDocuments === true}>
                                            {/* La ficha del empleado no permite resaltar un documento: se llega a la pestaña Documentos */}
                                            <Link
                                                href={`/app/employee?view_type=form&id=${act.idEmployee}&tab=documents`}
                                                className="small text-success-emphasis fw-semibold"
                                                onClick={(e) => {
                                                    // Ctrl/Cmd + clic abre otra pestaña: esta no se queda cargando
                                                    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                                                    setFeedbackMsg("Cargando...");
                                                    setFeedback("loading");
                                                }}
                                            >
                                                <i className="bi bi-folder-check me-1" />
                                                El PDF quedó en los documentos del empleado
                                            </Link>
                                        </ConditionalRender>
                                        <ConditionalRender cond={act.hasDocument === true && viewer.canOpenEmployeeDocuments !== true}>
                                            <div className="small text-success-emphasis">
                                                <i className="bi bi-folder-check me-1" />
                                                El PDF quedó en los documentos del empleado
                                            </div>
                                        </ConditionalRender>
                                    </div>
                                </Col>
                                <Col xs={12} md={5}>
                                    <div className="bg-white rounded-3 border d-flex justify-content-center align-items-center p-2" style={{ minHeight: 130 }}>
                                        <ConditionalRender cond={!!determinationImg}>
                                            <Image
                                                unoptimized
                                                src={determinationImg ?? "/image/avatar_default.svg"}
                                                alt="Firma de la determinación"
                                                width={300}
                                                height={130}
                                                style={{ width: "100%", maxWidth: 300, height: "auto", maxHeight: 130, objectFit: "contain" }}
                                            />
                                        </ConditionalRender>
                                        <ConditionalRender cond={!determinationImg}>
                                            <i className="bi bi-pen text-secondary" style={{ fontSize: "1.8rem" }} />
                                        </ConditionalRender>
                                    </div>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                </ConditionalRender>
            </Container>

            {modal?.type === "sign" && (
                <ModalBlur onClose={() => setModal(null)}>
                    <ActSignModal actId={act.id} slot={modal.slot} host={modal.host} onClose={() => setModal(null)} onSigned={applyAct} />
                </ModalBlur>
            )}

            {modal?.type === "edit" && (
                <ModalBlur onClose={() => setModal(null)}>
                    <ActFormModal
                        mode="edit"
                        actId={act.id}
                        info={{
                            employeeName: act.employeeName,
                            employeePosition: act.employeePosition,
                            absenceDate: act.absenceDate,
                            signatures: (act.signatures ?? []).filter((s) => s.required !== false),
                        }}
                        defaults={act.fields}
                        employees={modal.employees}
                        witnessExcludedIds={witnessExcludedIds}
                        initialWitnesses={witnessesFromSignatures(act.signatures)}
                        onClose={() => setModal(null)}
                        onSaved={applyAct}
                    />
                </ModalBlur>
            )}

            {modal?.type === "refusal" && (
                <ModalBlur onClose={() => setModal(null)}>
                    <ActRefusalModal
                        actId={act.id}
                        witnessExcludedIds={witnessExcludedIds}
                        employees={modal.employees}
                        onClose={() => setModal(null)}
                        onSaved={applyAct}
                    />
                </ModalBlur>
            )}

            {modal?.type === "determination" && (
                <ModalBlur onClose={() => setModal(null)}>
                    <ActDeterminationModal
                        actId={act.id}
                        onClose={() => setModal(null)}
                        onSaved={applyAct}
                    />
                </ModalBlur>
            )}

            {/* Después de los ModalBlur para quedar encima */}
            <ConditionalRender cond={feedback === "loading"}>
                <Loading message={feedbackMsg} />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "success"}>
                <SuccessOverlay message={feedbackMsg} onDone={handleFeedbackDone} />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "error"}>
                <ErrorOverlay message={feedbackMsg} onDone={handleFeedbackDone} />
            </ConditionalRender>
        </>
    );
}
