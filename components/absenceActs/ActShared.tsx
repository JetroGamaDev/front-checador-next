"use client";

import Image from "next/image";
import { Form } from "react-bootstrap";
import { FieldErrors, UseFormRegister } from "react-hook-form";
import ConditionalRender from "../ConditionalRender";
import { textLength } from "@/lib/helpers";
import {
    IAbsenceActContent,
    IAbsenceActFields,
    IActCredentials,
    TActKind,
    TAbsenceActResult,
    TAbsenceActStatus,
} from "@/lib/absenceActs/interface";

const BADGE = "badge rounded-pill px-3 py-2 fw-semibold border";

export function formatFileSize(bytes?: number | null) {
    const n = Number(bytes) || 0;
    if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    if (n >= 1024) return `${Math.round(n / 1024)} KB`;
    return `${n} B`;
}

export const ACT_STATUS_OPTIONS: { value: TAbsenceActStatus; label: string }[] = [
    { value: "PENDIENTE_FIRMAS", label: "Pendiente de firmas" },
    { value: "EN_AUDIENCIA", label: "En audiencia" },
    { value: "CONCLUIDA", label: "Concluida" },
    { value: "CANCELADA", label: "Cancelada" },
];

export function ActStatusBadge({ status }: { status?: TAbsenceActStatus | string | null }) {
    switch (status) {
        case "PENDIENTE_FIRMAS":
            return <span className={`${BADGE} bg-warning-subtle text-warning-emphasis border-warning-subtle`}>PENDIENTE DE FIRMAS</span>;
        case "EN_AUDIENCIA":
            return <span className={`${BADGE} bg-info-subtle text-info-emphasis border-info-subtle`}>EN AUDIENCIA</span>;
        case "CONCLUIDA":
            return <span className={`${BADGE} bg-success-subtle text-success-emphasis border-success-subtle`}>CONCLUIDA</span>;
        case "CANCELADA":
            return <span className={`${BADGE} bg-secondary-subtle text-secondary-emphasis border-secondary-subtle`}>CANCELADA</span>;
        default:
            return <span className={`${BADGE} bg-secondary-subtle text-secondary-emphasis border-secondary-subtle`}>SIN DEFINIR</span>;
    }
}

export function ActResultBadge({ result }: { result?: TAbsenceActResult | null }) {
    if (result === "JUSTIFICADA") {
        return <span className={`${BADGE} bg-success-subtle text-success-emphasis border-success-subtle`}>JUSTIFICADA</span>;
    }
    if (result === "INJUSTIFICADA") {
        return <span className={`${BADGE} bg-danger-subtle text-danger-emphasis border-danger-subtle`}>INJUSTIFICADA</span>;
    }
    return <span className="text-muted">—</span>;
}

// Campos del acta: los usan el modal de "Generar acta" y el de "Editar acta".
// kind="penalty" (acta de penalización): sin horario ni aviso, con el día en que regresa a laborar
export function ActFieldsForm({
    register,
    errors,
    declined,
    disabled = false,
    kind = "absence",
}: {
    register: UseFormRegister<IAbsenceActFields>;
    errors: FieldErrors<IAbsenceActFields>;
    declined: boolean;
    disabled?: boolean;
    kind?: TActKind;
}) {
    const isPenalty = kind === "penalty";
    return (
        <div className="d-flex flex-column gap-3">
            <Form.Group>
                <Form.Label className="fw-semibold">Centro de trabajo y domicilio</Form.Label>
                <Form.Control
                    type="text"
                    disabled={disabled}
                    isInvalid={!!errors.workplace}
                    {...register("workplace", {
                        validate: {
                            filled: (v) => !!String(v ?? "").trim() || "Captura el centro de trabajo y su domicilio",
                            length: textLength(0, 300),
                        },
                    })}
                    maxLength={300}
                />
                <Form.Control.Feedback type="invalid">{errors.workplace?.message}</Form.Control.Feedback>
            </Form.Group>

            <ConditionalRender cond={isPenalty}>
                <Form.Group>
                    <Form.Label className="fw-semibold">Día en que regresa a laborar</Form.Label>
                    <Form.Control
                        type="text"
                        disabled={disabled}
                        placeholder="dd/mm/aaaa"
                        isInvalid={!!errors.returnDate}
                        {...register("returnDate", {
                            validate: {
                                filled: (v) => !isPenalty || !!String(v ?? "").trim() || "Captura el día en que regresa a laborar",
                                length: textLength(0, 100),
                            },
                        })}
                        maxLength={100}
                    />
                    <Form.Control.Feedback type="invalid">{errors.returnDate?.message}</Form.Control.Feedback>
                </Form.Group>
            </ConditionalRender>

            <ConditionalRender cond={!isPenalty}>
            <Form.Group>
                <Form.Label className="fw-semibold">Horario</Form.Label>
                <Form.Control
                    type="text"
                    disabled={disabled}
                    isInvalid={!!errors.schedule}
                    {...register("schedule", {
                        validate: {
                            filled: (v) => isPenalty || !!String(v ?? "").trim() || "Captura el horario del trabajador",
                            length: textLength(0, 200),
                        },
                    })}
                    maxLength={200}
                />
                <Form.Control.Feedback type="invalid">{errors.schedule?.message}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group>
                <Form.Label className="fw-semibold">Aviso del trabajador</Form.Label>
                <Form.Control
                    as="textarea"
                    rows={3}
                    disabled={disabled}
                    placeholder="Si dio aviso: a quién, por qué medio y qué manifestó."
                    {...register("noticeText")}
                    maxLength={1500}
                />
            </Form.Group>
            </ConditionalRender>

            <Form.Group>
                <Form.Label className="fw-semibold">Manifestación del trabajador</Form.Label>
                <Form.Control
                    as="textarea"
                    rows={3}
                    disabled={disabled || declined}
                    isInvalid={!declined && !!errors.workerStatement}
                    {...register("workerStatement", {
                        validate: {
                            filled: (v, form) =>
                                form.workerDeclinedStatement === true ||
                                !!String(v ?? "").trim() ||
                                "Captura la manifestación del trabajador o marca que se negó a declarar",
                            length: textLength(0, 2000),
                        },
                    })}
                    maxLength={2000}
                />
                <Form.Control.Feedback type="invalid">{errors.workerStatement?.message}</Form.Control.Feedback>
                <Form.Check
                    type="checkbox"
                    id="act-worker-declined"
                    className="mt-2"
                    label="Se negó a declarar"
                    disabled={disabled}
                    {...register("workerDeclinedStatement", { deps: ["workerStatement"] })}
                />
            </Form.Group>
        </div>
    );
}

// Número de checador y contraseña de otra persona. Solo viven en el formulario del modal.
export function ActCredentialsFields({
    register,
    errors,
    who,
}: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    register: UseFormRegister<any>;
    errors: FieldErrors<IActCredentials>;
    who: string;
}) {
    return (
        <div className="d-flex flex-column gap-3">
            <p className="text-muted small mb-0">
                Pide a {who} que capture su número de checador y su contraseña.
            </p>
            <Form.Group>
                <Form.Label className="fw-semibold">Número de checador</Form.Label>
                <Form.Control
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    isInvalid={!!errors.idCheck}
                    {...register("idCheck", {
                        validate: (v: string) => !!String(v ?? "").trim() || "Captura el número de checador",
                    })}
                />
                <Form.Control.Feedback type="invalid">{errors.idCheck?.message}</Form.Control.Feedback>
            </Form.Group>
            <Form.Group>
                <Form.Label className="fw-semibold">Contraseña</Form.Label>
                <Form.Control
                    type="password"
                    autoComplete="new-password"
                    isInvalid={!!errors.password}
                    {...register("password", {
                        validate: (v: string) => !!String(v ?? "") || "Captura la contraseña",
                    })}
                />
                <Form.Control.Feedback type="invalid">{errors.password?.message}</Form.Control.Feedback>
            </Form.Group>
        </div>
    );
}

// Vista previa del acta tal como la arma el back (mismo estilo que la carta responsiva)
export function ActDocumentPreview({ content, showDetermination }: { content?: IAbsenceActContent | null; showDetermination: boolean }) {
    if (!content) {
        return (
            <div className="d-flex flex-column align-items-center text-center text-muted py-4 gap-2">
                <i className="bi bi-file-earmark-x" style={{ fontSize: "2rem" }} />
                <span>No se pudo cargar el contenido del acta</span>
            </div>
        );
    }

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
                <h5 className="mb-0 fw-bold text-uppercase" style={{ minWidth: 0 }}>
                    {content.title || "Acta de inasistencia laboral"}
                </h5>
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

            <ConditionalRender cond={!!content.intro}>
                <p className="mb-0">{content.intro}</p>
            </ConditionalRender>

            {(content.facts ?? []).map((fact, i) => (
                <p key={`${fact.title}-${i}`} className="mb-0" style={{ whiteSpace: "pre-line" }}>
                    <ConditionalRender cond={!!fact.title}>
                        <strong>{fact.title}</strong>{" "}
                    </ConditionalRender>
                    {fact.text}
                </p>
            ))}

            {[content.audience, content.statement, content.closing, content.witnessesNote]
                .filter((text): text is string => !!text)
                .map((text, i) => (
                    <p key={i} className="mb-0" style={{ whiteSpace: "pre-line" }}>
                        {text}
                    </p>
                ))}

            <ConditionalRender cond={showDetermination && (!!content.determinationText || !!content.determinationLegal)}>
                <div className="border-top pt-3 d-flex flex-column gap-2">
                    <ConditionalRender cond={!!content.determinationText}>
                        <p className="mb-0" style={{ whiteSpace: "pre-line" }}>{content.determinationText}</p>
                    </ConditionalRender>
                    <ConditionalRender cond={!!content.determinationLegal}>
                        <p className="mb-0 small text-muted" style={{ whiteSpace: "pre-line" }}>{content.determinationLegal}</p>
                    </ConditionalRender>
                </div>
            </ConditionalRender>
        </div>
    );
}

// Valores del formulario con todos los campos presentes (el PUT pide todos)
export function actFieldsDefaults(fields?: Partial<IAbsenceActFields> | null): IAbsenceActFields {
    return {
        workplace: fields?.workplace ?? "",
        schedule: fields?.schedule ?? "",
        noticeText: fields?.noticeText ?? "",
        workerStatement: fields?.workerStatement ?? "",
        workerDeclinedStatement: fields?.workerDeclinedStatement === true,
        returnDate: fields?.returnDate ?? "",
    };
}
