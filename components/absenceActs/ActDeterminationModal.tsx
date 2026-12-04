"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import moment from "moment-timezone";
import { Alert, Button, Card, Form } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { determineAbsenceAct } from "@/app/actions/absenceActs-actions";
import { useModals } from "@/context/ModalContext";
import { formatDateHours } from "@/lib/helpers";
import { IAbsenceAct, IAbsenceActViewer, TAbsenceActResult } from "@/lib/absenceActs/interface";
import { SignatureInput } from "../fields";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import { ActCredentialsFields } from "./ActShared";

type FeedbackState = "loading" | "success" | "error" | null;

type TInputs = {
    result: TAbsenceActResult | "";
    proofPresented: string;
    signature: string;
    idCheck: string;
    password: string;
};

// Determinación del gerente de DOH (acta EN_AUDIENCIA). Al guardarla el acta queda CONCLUIDA.
export default function ActDeterminationModal({
    actId,
    viewer,
    dohName,
    onClose,
    onSaved,
}: {
    actId: number;
    viewer: IAbsenceActViewer;
    dohName?: string | null;
    onClose: () => void;
    onSaved: (act: IAbsenceAct | undefined) => void;
}) {
    const router = useRouter();
    const { modalConfirm } = useModals();
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [savedAct, setSavedAct] = useState<IAbsenceAct | undefined>(undefined);
    const [conflict, setConflict] = useState(false);

    const needsCredentials = viewer.determineNeedsCredentials === true;

    // "Injustificada" se habilita hasta que termina el plazo del trabajador
    const availableAt = viewer.injustifiedAvailableAt ? moment.utc(viewer.injustifiedAvailableAt) : null;
    const injustifiedLocked = !!availableAt && availableAt.isValid() && moment.utc().isBefore(availableAt);

    const {
        register,
        control,
        handleSubmit,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TInputs>({
        defaultValues: { result: "", proofPresented: "", signature: "", idCheck: "", password: "" },
    });

    const result = watch("result");

    const onSubmit: SubmitHandler<TInputs> = (data) => {
        if (!data.signature) {
            setFeedbackMsg("Dibuja la firma antes de enviarla");
            setFeedback("error");
            return;
        }
        if (data.result === "INJUSTIFICADA" && injustifiedLocked) return;

        const label = data.result === "JUSTIFICADA" ? "justificada" : "injustificada";

        modalConfirm(`¿Seguro que quieres determinar la falta como ${label}? El acta quedará concluida.`, async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Guardando determinación...");

                const res = await determineAbsenceAct({
                    id: actId,
                    result: data.result as TAbsenceActResult,
                    proofPresented: data.proofPresented,
                    signature: data.signature,
                    credentials: needsCredentials ? { idCheck: data.idCheck, password: data.password } : null,
                });

                if (!res.success) {
                    // Sin conservar la contraseña después de un intento
                    if (needsCredentials) setValue("password", "");
                    setConflict(res.status === 403 || res.status === 409);
                    setFeedbackMsg(res.message || "No se pudo guardar la determinación");
                    setFeedback("error");
                    return;
                }

                setValue("password", "");
                setSavedAct(res.data);
                setFeedbackMsg(res.message || "Determinación guardada correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    return (
        <>
            <Card className="border-0">
                <Card.Body className="p-3 p-md-4">
                    <h5 className="fw-bold mb-1 pe-5">
                        <i className="bi bi-clipboard-check me-2 text-success" />
                        Determinación del acta
                    </h5>
                    <p className="text-muted small mb-3">
                        Al guardarla, el acta queda concluida y el PDF se agrega a los documentos del empleado.
                    </p>

                    <Form onSubmit={handleSubmit(onSubmit)} noValidate autoComplete="off">
                        <Form.Group className="mb-3">
                            <Form.Label className="fw-semibold d-block">Resultado</Form.Label>
                            <Form.Check
                                type="radio"
                                id="act-result-justified"
                                value="JUSTIFICADA"
                                label="Justificada (con comprobante)"
                                isInvalid={!!errors.result}
                                {...register("result", { required: "Escoge el resultado" })}
                            />
                            <Form.Check
                                type="radio"
                                id="act-result-unjustified"
                                value="INJUSTIFICADA"
                                label="Injustificada"
                                disabled={injustifiedLocked}
                                isInvalid={!!errors.result}
                                {...register("result", { required: "Escoge el resultado" })}
                            />
                            <ConditionalRender cond={!!errors.result}>
                                <div className="invalid-feedback d-block">{errors.result?.message}</div>
                            </ConditionalRender>

                            <ConditionalRender cond={injustifiedLocked}>
                                <Alert variant="none" className="py-2 mt-2 mb-0 small fw-semibold bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                                    <i className="bi bi-hourglass-split me-2" />
                                    {viewer.determinationProblemInjustified ||
                                        `"Injustificada" se habilita el ${formatDateHours(viewer.injustifiedAvailableAt ?? undefined)}.`}
                                </Alert>
                            </ConditionalRender>
                        </Form.Group>

                        <Form.Group className="mb-3">
                            <Form.Label className="fw-semibold">Comprobante presentado</Form.Label>
                            <Form.Control
                                type="text"
                                isInvalid={!!errors.proofPresented}
                                placeholder={result === "JUSTIFICADA" ? "Ej. Incapacidad del IMSS" : "Opcional"}
                                {...register("proofPresented", {
                                    validate: (v, form) =>
                                        form.result !== "JUSTIFICADA" ||
                                        !!String(v ?? "").trim() ||
                                        "Captura el comprobante que presentó el trabajador",
                                })}
                            />
                            <Form.Control.Feedback type="invalid">{errors.proofPresented?.message}</Form.Control.Feedback>
                        </Form.Group>

                        <ConditionalRender cond={needsCredentials}>
                            <Card className="border rounded-4 mb-3">
                                <Card.Body>
                                    <h6 className="fw-bold mb-2">Credenciales del gerente de DOH</h6>
                                    <ActCredentialsFields
                                        register={register}
                                        errors={errors}
                                        who={dohName ? dohName.toUpperCase() : "el gerente de DOH"}
                                    />
                                </Card.Body>
                            </Card>
                        </ConditionalRender>

                        <Form.Label className="fw-semibold">Firma del gerente de DOH</Form.Label>
                        <SignatureInput control={control} name="signature" register={register} />

                        <div className="d-flex justify-content-end gap-2 mt-4">
                            <Button variant="secondary" onClick={onClose} disabled={feedback === "loading"}>
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                variant="success"
                                disabled={feedback === "loading" || (result === "INJUSTIFICADA" && injustifiedLocked)}
                            >
                                Guardar determinación
                            </Button>
                        </div>
                    </Form>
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
                        onSaved(savedAct);
                    }}
                />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "error"}>
                <ErrorOverlay
                    message={feedbackMsg}
                    onDone={() => {
                        setFeedback(null);
                        if (conflict) {
                            setConflict(false);
                            onClose();
                            router.refresh();
                        }
                    }}
                />
            </ConditionalRender>
        </>
    );
}
