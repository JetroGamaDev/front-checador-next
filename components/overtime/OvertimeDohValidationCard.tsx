"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Col, Form, Row } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { saveOvertimeDohValidation } from "@/app/actions/officialFormats-actions";
import { getCurrentPeriod, listPeriodsForYear } from "@/app/actions/periods-actions";
import { useModals } from "@/context/ModalContext";
import { ICurrentPeriod } from "@/lib/definitions";
import { formatCreatedAt, formatDateTimeMx } from "@/lib/helpers";
import { IOvertimeDohValidation, OverTime } from "@/lib/overTime/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import ModalBlur from "../ModalBlur";

type FeedbackState = "loading" | "success" | "error" | null;

type TInputs = {
    attendanceHours: string;
    doubleHours: string;
    tripleHours: string;
    idPeriod: string;
};

const BADGE = "badge rounded-pill px-3 py-2 fw-semibold border";

// 0 a 24 en pasos de 0.25 (no se calcula nada: DOH captura los tres valores)
function hoursRules(label: string) {
    return {
        required: `Captura ${label}`,
        validate: (v: string) => {
            const n = Number(v);
            if (String(v).trim() === "" || Number.isNaN(n)) return `Captura ${label}`;
            if (n < 0 || n > 24) return "Debe estar entre 0 y 24";
            if (Math.round(n * 4) !== n * 4) return "Usa pasos de 0.25 (por ejemplo 1.25 o 2.5)";
            return true;
        },
    };
}

function formatHours(n?: number | null) {
    return n == null || Number.isNaN(Number(n)) ? "—" : `${Number(n)} h`;
}

function periodLabel(p: ICurrentPeriod) {
    return `${p.year} · Periodo ${p.numberPeriod} (${formatCreatedAt(p.dateInit)} – ${formatCreatedAt(p.dateEnd)})`;
}

function payrollLabel(v: IOvertimeDohValidation) {
    const payroll = v.payroll;
    if (typeof payroll === "string" && payroll.trim()) return payroll;
    if (payroll && typeof payroll === "object") {
        if (payroll.description) return payroll.description;
        if (payroll.numberPeriod != null) return `${payroll.year ? `${payroll.year} · ` : ""}Periodo ${payroll.numberPeriod}`;
    }
    return v.idPeriod ? `Periodo #${v.idPeriod}` : "—";
}

// Formato oficial de horas extras: validación de DOH previa al pago. Solo se imprime en el formato.
export default function OvertimeDohValidationCard({ overtime }: { overtime: OverTime }) {
    const router = useRouter();
    const { modalConfirm } = useModals();
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [periods, setPeriods] = useState<ICurrentPeriod[] | null>(null);
    // Respuesta del PUT mientras llega el detalle actualizado
    const [saved, setSaved] = useState<IOvertimeDohValidation | null>(null);
    // 403/404: ya no puede validar o el registro no existe; al cerrar el aviso se recarga
    const [refreshOnError, setRefreshOnError] = useState(false);

    useEffect(() => {
        setSaved(null);
    }, [overtime.dohValidation]);

    const validation = saved ?? overtime.dohValidation ?? null;
    const problem = overtime.dohValidationProblem;
    const canEdit = overtime.canValidateDoh === true && !problem;

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<TInputs>();

    // Catálogo de periodos de prenómina: año del registro y el siguiente (por si se paga en enero)
    const handleOpenForm = async () => {
        try {
            setFeedback("loading");
            setFeedbackMsg("Cargando periodos...");

            const date = overtime.informationDate?.dateInit || overtime.date;
            const year = Number(String(date ?? "").slice(0, 4)) || new Date().getFullYear();
            const [thisYear, nextYear, current] = await Promise.all([
                listPeriodsForYear({ year: String(year) }),
                listPeriodsForYear({ year: String(year + 1) }),
                getCurrentPeriod(),
            ]);

            const list = [...(thisYear ?? []), ...(nextYear ?? [])].sort(
                (a, b) => Number(a.year) - Number(b.year) || Number(a.numberPeriod) - Number(b.numberPeriod)
            );

            if (list.length === 0) {
                setFeedbackMsg("No se encontraron periodos de nómina");
                setFeedback("error");
                return;
            }

            const defaultPeriod =
                validation?.idPeriod ?? (current && list.some((p) => p.id === current.id) ? current.id : null);

            reset({
                attendanceHours: validation ? String(validation.attendanceHours) : "",
                doubleHours: validation ? String(validation.doubleHours) : "",
                tripleHours: validation ? String(validation.tripleHours) : "",
                idPeriod: defaultPeriod ? String(defaultPeriod) : "",
            });
            setPeriods(list);
            setFeedback(null);
        } catch {
            setFeedbackMsg("No se pudieron cargar los periodos de nómina");
            setFeedback("error");
        }
    };

    const onSubmit: SubmitHandler<TInputs> = (data) => {
        modalConfirm("¿Seguro que quieres guardar la validación de DOH?", async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Guardando validación...");

                const res = await saveOvertimeDohValidation({
                    id: overtime.id,
                    attendanceHours: Number(data.attendanceHours),
                    doubleHours: Number(data.doubleHours),
                    tripleHours: Number(data.tripleHours),
                    idPeriod: Number(data.idPeriod),
                });

                if (!res.success) {
                    // 400 se corrige en el mismo formulario
                    const reload = res.status === 403 || res.status === 404;
                    if (reload) setPeriods(null);
                    setRefreshOnError(reload);
                    setFeedbackMsg(res.message || "No se pudo guardar la validación");
                    setFeedback("error");
                    return;
                }

                if (res.data) setSaved(res.data);
                setPeriods(null);
                setFeedbackMsg(res.message || "Validación guardada correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    return (
        <>
            <Card className="border rounded-4 mt-4">
                <Card.Body>
                    <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
                        <h6 className="mb-0 fw-bold">Validación de DOH previa al pago</h6>
                        {validation ? (
                            <span className={`${BADGE} bg-success-subtle text-success-emphasis border-success-subtle`}>VALIDADO</span>
                        ) : (
                            <span className={`${BADGE} bg-warning-subtle text-warning-emphasis border-warning-subtle`}>PENDIENTE</span>
                        )}
                    </div>

                    <ConditionalRender cond={!!validation}>
                        <Row className="g-3 mb-2">
                            <Col xs={6} xl={3}>
                                <div className="border rounded-3 p-3 text-center h-100">
                                    <div className="text-muted small">Horas según el registro de asistencia</div>
                                    <div className="fw-bold fs-5">{formatHours(validation?.attendanceHours)}</div>
                                </div>
                            </Col>
                            <Col xs={6} xl={3}>
                                <div className="border rounded-3 p-3 text-center h-100">
                                    <div className="text-muted small">Horas al doble</div>
                                    <div className="fw-bold fs-5">{formatHours(validation?.doubleHours)}</div>
                                </div>
                            </Col>
                            <Col xs={6} xl={3}>
                                <div className="border rounded-3 p-3 text-center h-100">
                                    <div className="text-muted small">Horas al triple</div>
                                    <div className="fw-bold fs-5">{formatHours(validation?.tripleHours)}</div>
                                </div>
                            </Col>
                            <Col xs={6} xl={3}>
                                <div className="border rounded-3 p-3 text-center h-100">
                                    <div className="text-muted small">Nómina en que se pagan</div>
                                    <div className="fw-semibold text-break">{validation ? payrollLabel(validation) : "—"}</div>
                                </div>
                            </Col>
                        </Row>
                        <div className="small text-muted mb-2">
                            Validado por <span className="fw-semibold text-uppercase">{validation?.validatedBy?.name || "—"}</span> el{" "}
                            <span className="fw-semibold">{formatDateTimeMx(validation?.validatedAt)}</span>
                        </div>
                    </ConditionalRender>

                    <ConditionalRender cond={canEdit}>
                        <Button
                            variant={validation ? "info" : "primary"}
                            className="d-inline-flex align-items-center fw-semibold px-2 px-md-3"
                            onClick={handleOpenForm}
                            disabled={feedback === "loading"}
                        >
                            <i className={`bi ${validation ? "bi-pencil" : "bi-clipboard-check"}`} />
                            <span className="ms-2">{validation ? "Corregir validación" : "Capturar validación"}</span>
                        </Button>
                    </ConditionalRender>

                    <ConditionalRender cond={overtime.canValidateDoh === true && !!problem}>
                        <div className="small text-muted">
                            <i className="bi bi-info-circle me-1" />
                            {problem}
                        </div>
                    </ConditionalRender>

                    <ConditionalRender cond={!validation && overtime.canValidateDoh !== true}>
                        <div className="small text-muted">
                            <i className="bi bi-info-circle me-1" />
                            Pendiente de validar por DOH
                        </div>
                    </ConditionalRender>
                </Card.Body>
            </Card>
            <div className="small text-muted mt-1 ms-1">Solo se imprime en el formato; no cambia la prenómina.</div>

            <ConditionalRender cond={!!periods}>
                <ModalBlur onClose={() => setPeriods(null)}>
                    <Card className="border-0">
                        <Card.Body className="p-3 p-md-4">
                            <h5 className="fw-bold mb-1 pe-5">
                                <i className="bi bi-clipboard-check me-2 text-primary" />
                                Validación de DOH previa al pago
                            </h5>
                            <p className="text-muted small mb-3">Solo se imprime en el formato; no cambia la prenómina.</p>

                            <Form onSubmit={handleSubmit(onSubmit)} noValidate autoComplete="off">
                                <Row className="g-3">
                                    <Col xs={12} md={4}>
                                        <Form.Group>
                                            <Form.Label className="fw-semibold small">Horas según el registro de asistencia</Form.Label>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                max={24}
                                                step={0.25}
                                                inputMode="decimal"
                                                isInvalid={!!errors.attendanceHours}
                                                {...register("attendanceHours", hoursRules("las horas del registro"))}
                                            />
                                            <Form.Control.Feedback type="invalid">{errors.attendanceHours?.message}</Form.Control.Feedback>
                                        </Form.Group>
                                    </Col>
                                    <Col xs={6} md={4}>
                                        <Form.Group>
                                            <Form.Label className="fw-semibold small">Horas al doble</Form.Label>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                max={24}
                                                step={0.25}
                                                inputMode="decimal"
                                                isInvalid={!!errors.doubleHours}
                                                {...register("doubleHours", hoursRules("las horas al doble"))}
                                            />
                                            <Form.Control.Feedback type="invalid">{errors.doubleHours?.message}</Form.Control.Feedback>
                                        </Form.Group>
                                    </Col>
                                    <Col xs={6} md={4}>
                                        <Form.Group>
                                            <Form.Label className="fw-semibold small">Horas al triple</Form.Label>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                max={24}
                                                step={0.25}
                                                inputMode="decimal"
                                                isInvalid={!!errors.tripleHours}
                                                {...register("tripleHours", hoursRules("las horas al triple"))}
                                            />
                                            <Form.Control.Feedback type="invalid">{errors.tripleHours?.message}</Form.Control.Feedback>
                                        </Form.Group>
                                    </Col>
                                    <Col xs={12}>
                                        <Form.Group>
                                            <Form.Label className="fw-semibold small">Nómina en que se pagan</Form.Label>
                                            <Form.Select
                                                isInvalid={!!errors.idPeriod}
                                                {...register("idPeriod", { required: "Escoge la nómina" })}
                                            >
                                                <option value="">Selecciona un periodo</option>
                                                {(periods ?? []).map((p) => (
                                                    <option key={p.id} value={p.id}>
                                                        {periodLabel(p)}
                                                    </option>
                                                ))}
                                            </Form.Select>
                                            <Form.Control.Feedback type="invalid">{errors.idPeriod?.message}</Form.Control.Feedback>
                                        </Form.Group>
                                    </Col>
                                </Row>

                                <div className="d-flex justify-content-end gap-2 mt-4">
                                    <Button variant="secondary" onClick={() => setPeriods(null)} disabled={feedback === "loading"}>
                                        Cancelar
                                    </Button>
                                    <Button type="submit" variant={validation ? "info" : "success"} disabled={feedback === "loading"}>
                                        {validation ? "Actualizar validación" : "Guardar validación"}
                                    </Button>
                                </div>
                            </Form>
                        </Card.Body>
                    </Card>
                </ModalBlur>
            </ConditionalRender>

            {/* Después del ModalBlur para quedar encima */}
            <ConditionalRender cond={feedback === "loading"}>
                <Loading message={feedbackMsg} />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "success"}>
                <SuccessOverlay
                    message={feedbackMsg}
                    onDone={() => {
                        setFeedback(null);
                        router.refresh();
                    }}
                />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "error"}>
                <ErrorOverlay
                    message={feedbackMsg}
                    onDone={() => {
                        setFeedback(null);
                        if (refreshOnError) {
                            setRefreshOnError(false);
                            router.refresh();
                        }
                    }}
                />
            </ConditionalRender>
        </>
    );
}
