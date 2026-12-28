"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Card, Container, Row } from "react-bootstrap";
import { getPenaltyActPdf } from "@/app/actions/penaltyActs-actions";
import { fetchEmployees } from "@/app/actions/employee-actions";
import { useModals } from "@/context/ModalContext";
import { Employee } from "@/lib/definitions";
import { formatDateHours, formatCreatedAt, formatDateMx } from "@/lib/helpers";
import { openBlankTab, showPdfInTab } from "@/lib/openPdfTab";
import { IAbsenceAct, IAbsenceActSignature } from "@/lib/absenceActs/interface";
import { IPenaltyAct, IPenaltyActContent } from "@/lib/penaltyActs/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import ModalBlur from "../ModalBlur";
import OverLay from "../templates/OverLay";
import { ActStatusBadge } from "../absenceActs/ActShared";
import ActSignatureBox from "../absenceActs/ActSignatureBox";
import ActSignModal from "../absenceActs/ActSignModal";
import ActFormModal from "../absenceActs/ActFormModal";
import ActRefusalModal from "../absenceActs/ActRefusalModal";
import { witnessesFromSignatures } from "../absenceActs/ActWitnessesFields";

type FeedbackState = "loading" | "success" | "error" | null;

type OpenModal =
    | { type: "sign"; slot: IAbsenceActSignature; host: boolean }
    | { type: "edit"; employees: Employee[] }
    // "Se negó a firmar": se escogen los testigos (de 2 a 4) que firman en lugar del trabajador
    | { type: "refusal"; employees: Employee[] }
    | null;

// Las faltas tienen hora (p. ej. 20:00 de México): su día se saca en hora de México, no en UTC
const joinAbsenceDates = (dates?: (string | null)[] | null) =>
    (dates ?? []).filter(Boolean).map((d) => formatDateMx(d ?? undefined)).join(", ");

const joinDates = (dates?: (string | null)[] | null) =>
    (dates ?? []).filter(Boolean).map((d) => formatCreatedAt(d ?? undefined)).join(", ");

// Vista previa del acta de penalización tal como la arma el back
function PenaltyActPreview({ content }: { content?: IPenaltyActContent | null }) {
    if (!content) {
        return (
            <div className="d-flex flex-column align-items-center text-center text-muted py-4 gap-2">
                <i className="bi bi-file-earmark-x" style={{ fontSize: "2rem" }} />
                <span>No se pudo cargar el contenido del acta</span>
            </div>
        );
    }
    const facts = content.facts ?? [];
    return (
        <div className="d-flex flex-column gap-3" style={{ lineHeight: 1.7, textAlign: "justify" }}>
            <div className="d-flex flex-wrap align-items-center gap-2 gap-md-3">
                <Image
                    src="/image/logo.png"
                    alt="Gama Consumibles Especiales"
                    width={150}
                    height={68}
                    className="flex-shrink-0"
                    style={{ objectFit: "contain", width: "clamp(100px, 25vw, 150px)", height: "auto" }}
                />
                <div style={{ minWidth: 0 }}>
                    <h5 className="mb-0 fw-bold text-uppercase">{content.title || "Acta de penalización"}</h5>
                    <ConditionalRender cond={!!content.subtitle}>
                        <div className="fw-semibold text-uppercase small">{content.subtitle}</div>
                    </ConditionalRender>
                </div>
            </div>

            <ConditionalRender cond={(content.rows ?? []).length > 0}>
                <table className="table table-bordered align-middle mb-0" style={{ textAlign: "left", tableLayout: "fixed" }}>
                    <tbody>
                        {(content.rows ?? []).map((row, i) => (
                            <tr key={`${row.label}-${i}`}>
                                <th scope="row" className="fw-bold" style={{ width: "30%", wordBreak: "break-word" }}>
                                    {row.label}:
                                </th>
                                <td style={{ wordBreak: "break-word" }}>{row.value ?? ""}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </ConditionalRender>

            <ConditionalRender cond={!!content.note}>
                <p className="mb-0 small text-muted fst-italic">NOTA: {content.note}</p>
            </ConditionalRender>
            <ConditionalRender cond={!!content.intro}>
                <p className="mb-0">{content.intro}</p>
            </ConditionalRender>

            <h6 className="fw-bold text-center mb-0">HECHOS</h6>
            {facts.map((fact, i) => (
                <p key={`${fact.title}-${i}`} className="mb-0" style={{ whiteSpace: "pre-line" }}>
                    <ConditionalRender cond={!!fact.title}>
                        <strong>{fact.title}</strong>{" "}
                    </ConditionalRender>
                    {fact.text}
                </p>
            ))}
            <ConditionalRender cond={!!content.statement}>
                <p className="mb-0 border-bottom pb-1" style={{ whiteSpace: "pre-line" }}>{content.statement}</p>
            </ConditionalRender>

            <ConditionalRender cond={!!content.proofs}>
                <p className="mb-0">
                    <strong>PRUEBAS.</strong> {content.proofs}
                </p>
            </ConditionalRender>

            <ConditionalRender cond={(content.determination ?? []).length > 0}>
                <h6 className="fw-bold text-center mb-0">{content.determinationTitle || "DETERMINACIÓN"}</h6>
                {(content.determination ?? []).map((text, i) => (
                    <p key={i} className="mb-0" style={{ whiteSpace: "pre-line" }}>{text}</p>
                ))}
            </ConditionalRender>

            {[content.closing, content.witnessesNote]
                .filter((text): text is string => !!text)
                .map((text, i) => (
                    <p key={i} className="mb-0" style={{ whiteSpace: "pre-line" }}>{text}</p>
                ))}
        </div>
    );
}

// Pantalla del acta de penalización: misma forma que la del acta de inasistencia, sin determinación
// (al completar las firmas queda CONCLUIDA y el PDF va a los documentos del empleado)
export default function PenaltyActView({ act: initialAct }: { act: IPenaltyAct }) {
    const router = useRouter();
    // from=penalty: el acta se abrió con "Ver acta" desde el detalle de la penalización
    const fromPenalty = useSearchParams().get("from") === "penalty";
    const { modalConfirm } = useModals();
    const [act, setAct] = useState<IPenaltyAct>(initialAct);
    const [modal, setModal] = useState<OpenModal>(null);
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [refreshOnError, setRefreshOnError] = useState(false);

    useEffect(() => {
        setAct(initialAct);
    }, [initialAct]);

    const viewer = act.viewer ?? {};
    const mySlots = viewer.mySlots ?? [];
    const hostSlots = viewer.hostSlots ?? [];
    const waitingSignatures = act.status === "PENDIENTE_FIRMAS";
    const visibleSignatures = (act.signatures ?? []).filter((s) => s.required !== false);
    // Descargar / imprimir: hasta que estén todas las firmas (la del trabajador cuenta si se negó)
    const canPrint = act.status === "CONCLUIDA";
    const witnessExcludedIds = [
        act.idEmployee,
        ...(act.signatures ?? []).filter((s) => !s.key.startsWith("WITNESS_") && s.idSignatory).map((s) => Number(s.idSignatory)),
    ].filter(Boolean);

    // Los modales compartidos regresan el acta con el tipo del acta de inasistencia
    const applyAct = (updated: IAbsenceAct | undefined) => {
        setModal(null);
        const next = updated as unknown as IPenaltyAct | undefined;
        if (next?.id) setAct(next);
        router.refresh();
    };

    const handleBack = () => {
        setFeedback("loading");
        setFeedbackMsg("Cargando...");
        router.push(fromPenalty && act.idPenalty ? `/app/penalties?view_type=form&id=${act.idPenalty}` : "/app/penaltyActs");
    };

    // "Ver penalización" (el trabajador, el líder, DOH y quien tiene permiso de actas; los testigos no)
    const handleGoPenalty = () => {
        if (!act.idPenalty) return;
        setFeedback("loading");
        setFeedbackMsg("Cargando...");
        router.push(`/app/penalties?view_type=form&id=${act.idPenalty}`);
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
    const openEdit = () => openWithEmployees("edit");

    // La negativa se registra con los testigos (de 2 a 4) que firman en lugar del trabajador (el modal confirma)
    const handleRefuse = () => openWithEmployees("refusal");

    const handleFeedbackDone = () => {
        const wasSuccess = feedback === "success";
        setFeedback(null);
        if (wasSuccess || refreshOnError) {
            setRefreshOnError(false);
            router.refresh();
        }
    };

    const handlePdf = () => {
        if (!canPrint) return;
        modalConfirm("¿Quieres abrir el PDF del acta?", async () => {
            const tab = openBlankTab();
            try {
                setFeedback("loading");
                setFeedbackMsg("Generando PDF...");
                const res = await getPenaltyActPdf({ id: act.id });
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
                        <OverLay string={canPrint ? "Abre el PDF del acta en otra pestaña" : "Disponible cuando estén todas las firmas"}>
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
                                    onClick={openEdit}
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
                    </div>

                    <div className="d-flex gap-2 flex-wrap">
                        <ConditionalRender cond={viewer.canViewPenalty === true}>
                            <OverLay string="Abre el detalle de la penalización">
                                <Button
                                    variant="outline-info"
                                    onClick={handleGoPenalty}
                                    disabled={feedback === "loading" || !act.idPenalty}
                                    className="d-inline-flex align-items-center gap-2 fw-semibold px-2 px-md-3"
                                >
                                    <i className="bi bi-exclamation-octagon" />
                                    <span className="d-none d-md-inline">Ver penalización</span>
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
                        <h1 className="mb-0 ms-1">Acta de penalización</h1>
                        <ActStatusBadge status={act.status} />
                    </div>
                    <p className="text-muted mb-0 ms-1 text-uppercase">
                        {act.employeeName || "—"}
                        {act.employeePosition ? ` · ${act.employeePosition}` : ""}
                        {` · Falta del ${joinAbsenceDates(act.absenceDates) || "—"}`}
                        {` · Suspensión: ${joinDates(act.suspensionDates) || "—"}`}
                    </p>

                    <ConditionalRender cond={act.status === "CANCELADA"}>
                        <div className="mt-2 ms-1 small text-muted">
                            <i className="bi bi-x-circle me-1" />
                            Cancelada{act.cancelledAt ? ` el ${formatDateHours(act.cancelledAt)}` : ""}
                            {act.cancelReason ? `: ${act.cancelReason}` : ""}
                        </div>
                    </ConditionalRender>
                    <ConditionalRender cond={act.status === "CONCLUIDA"}>
                        <div className="mt-2 ms-1 small text-success-emphasis">
                            <i className="bi bi-folder-check me-1" />
                            <ConditionalRender cond={act.hasDocument === true && viewer.canOpenEmployeeDocuments === true}>
                                <Link
                                    href={`/app/employee?view_type=form&id=${act.idEmployee}&tab=documents`}
                                    className="text-success-emphasis fw-semibold"
                                    onClick={(e) => {
                                        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                                        setFeedbackMsg("Cargando...");
                                        setFeedback("loading");
                                    }}
                                >
                                    El PDF quedó en los documentos del empleado
                                </Link>
                            </ConditionalRender>
                            <ConditionalRender cond={!(act.hasDocument === true && viewer.canOpenEmployeeDocuments === true)}>
                                {act.hasDocument ? "El PDF quedó en los documentos del empleado" : "Concluida: todas las firmas están completas"}
                            </ConditionalRender>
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
                                <PenaltyActPreview content={act.content} />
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

                        <Row className="g-3">
                            {visibleSignatures.map((slot) => {
                                const refused = slot.key === "EMPLOYEE" && act.workerRefusedToSign === true;
                                const mine = mySlots.includes(slot.key);
                                const host = !mine && hostSlots.includes(slot.key);
                                return (
                                    <ActSignatureBox
                                        key={slot.key}
                                        kind="penalty"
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
            </Container>

            {modal?.type === "sign" && (
                <ModalBlur onClose={() => setModal(null)}>
                    <ActSignModal kind="penalty" actId={act.id} slot={modal.slot} host={modal.host} onClose={() => setModal(null)} onSigned={applyAct} />
                </ModalBlur>
            )}

            {modal?.type === "edit" && (
                <ModalBlur onClose={() => setModal(null)}>
                    <ActFormModal
                        mode="edit"
                        kind="penalty"
                        actId={act.id}
                        info={{
                            employeeName: act.employeeName,
                            employeePosition: act.employeePosition,
                            absenceDate: act.absenceDates?.[0] ?? null,
                            suspension: joinDates(act.suspensionDates),
                            signatures: (act.signatures ?? []).filter((s) => s.required !== false),
                        }}
                        defaults={act.fields}
                        employees={modal.employees}
                        witnessExcludedIds={witnessExcludedIds}
                        initialWitnesses={witnessesFromSignatures(act.signatures)}
                        showWitnesses={act.workerRefusedToSign === true}
                        onClose={() => setModal(null)}
                        onSaved={applyAct}
                    />
                </ModalBlur>
            )}

            {modal?.type === "refusal" && (
                <ModalBlur onClose={() => setModal(null)}>
                    <ActRefusalModal
                        kind="penalty"
                        actId={act.id}
                        witnessExcludedIds={witnessExcludedIds}
                        employees={modal.employees}
                        initialWitnesses={witnessesFromSignatures(act.signatures)}
                        onClose={() => setModal(null)}
                        onSaved={applyAct}
                    />
                </ModalBlur>
            )}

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
