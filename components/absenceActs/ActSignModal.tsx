"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Form } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { signAbsenceAct } from "@/app/actions/absenceActs-actions";
import { signPenaltyAct } from "@/app/actions/penaltyActs-actions";
import { useModals } from "@/context/ModalContext";
import { IAbsenceAct, IAbsenceActSignature, TActKind } from "@/lib/absenceActs/interface";
import { SignatureInput } from "../fields";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import { ActCredentialsFields } from "./ActShared";
import { trimFormValues } from "@/lib/helpers";
import { useFormErrorAlert } from "@/hooks/useFormErrorAlert";

type FeedbackState = "loading" | "success" | "error" | null;

type TInputs = {
    signature: string;
    idCheck: string;
    password: string;
};

// Firma de una casilla del acta. Si es de host (quien creó el acta firma por otra persona),
// primero se piden el número de checador y la contraseña de esa persona; viajan con la imagen
// en la misma petición y se descartan al cerrar el modal.
export default function ActSignModal({
    actId,
    slot,
    host,
    onClose,
    onSigned,
    kind = "absence",
}: {
    actId: number;
    slot: IAbsenceActSignature;
    host: boolean;
    // "penalty": firma de un acta de penalización (la respuesta trae esa acta)
    kind?: TActKind;
    onClose: () => void;
    onSigned: (act: IAbsenceAct | undefined) => void;
}) {
    const router = useRouter();
    const { modalConfirm } = useModals();
    const [step, setStep] = useState<"credentials" | "canvas">(host ? "credentials" : "canvas");
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [signedAct, setSignedAct] = useState<IAbsenceAct | undefined>(undefined);
    // Qué hacer al cerrar el aviso de error
    const [afterError, setAfterError] = useState<"credentials" | "close" | null>(null);

    const {
        register,
        control,
        handleSubmit,
        trigger,
        setValue,
        formState: { errors },
    } = useForm<TInputs>({ defaultValues: { signature: "", idCheck: "", password: "" } });
    const onFormError = useFormErrorAlert();

    const who = slot.name ? slot.name.toUpperCase() : slot.label;

    // Al regresar a las credenciales el lienzo se desmonta: se borra la firma para no enviar una que ya no se ve
    const backToCredentials = () => {
        setValue("signature", "");
        setStep("credentials");
    };

    const handleContinue = async () => {
        const ok = await trigger(["idCheck", "password"]);
        if (ok) setStep("canvas");
    };

    const onSubmit: SubmitHandler<TInputs> = (data) => {
        if (!data.signature) {
            setFeedbackMsg("Dibuja la firma antes de enviarla");
            setFeedback("error");
            return;
        }

        modalConfirm("¿Seguro que quieres guardar la firma?", async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Guardando firma...");

                const res = await (kind === "penalty" ? signPenaltyAct : signAbsenceAct)({
                    id: actId,
                    slotKey: slot.key,
                    signature: data.signature,
                    credentials: host ? { idCheck: data.idCheck, password: data.password } : null,
                });

                if (!res.success) {
                    if (host && res.status === 401) {
                        // Credenciales incorrectas: se vuelven a pedir, sin conservar la contraseña
                        setValue("password", "");
                        setAfterError("credentials");
                    } else if (res.status === 403 || res.status === 409) {
                        setAfterError("close");
                    } else {
                        setAfterError(null);
                    }
                    setFeedbackMsg(res.message || "No se pudo guardar la firma");
                    setFeedback("error");
                    return;
                }

                setValue("password", "");
                setSignedAct(res.data as IAbsenceAct | undefined);
                setFeedbackMsg(res.message || "Firma guardada correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    const handleErrorDone = () => {
        setFeedback(null);
        if (afterError === "credentials") backToCredentials();
        if (afterError === "close") {
            onClose();
            router.refresh();
        }
        setAfterError(null);
    };

    return (
        <>
            <Card className="border-0 act-form-modal">
                <Card.Body className="p-3 p-md-4">
                    <h5 className="fw-bold mb-1 pe-5">
                        <i className="bi bi-pen me-2 text-success" />
                        Firma: {slot.label}
                    </h5>
                    <p className="text-muted small mb-3 text-uppercase">
                        {slot.name || "—"}
                        {slot.position ? ` · ${slot.position}` : ""}
                    </p>

                    <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onFormError)} noValidate autoComplete="off">
                        <ConditionalRender cond={step === "credentials"}>
                            <ActCredentialsFields register={register} errors={errors} who={who} />
                            <div className="d-flex justify-content-end gap-2 mt-4">
                                <Button variant="secondary" onClick={onClose}>
                                    Cancelar
                                </Button>
                                <Button variant="primary" onClick={handleContinue}>
                                    Continuar
                                </Button>
                            </div>
                        </ConditionalRender>

                        <ConditionalRender cond={step === "canvas"}>
                            <Form.Label className="fw-semibold">Dibuja la firma</Form.Label>
                            <SignatureInput control={control} name="signature" register={register} />

                            <div className="d-flex justify-content-end gap-2 mt-4">
                                <ConditionalRender cond={host}>
                                    <Button variant="outline-secondary" onClick={backToCredentials} disabled={feedback === "loading"}>
                                        <i className="bi bi-arrow-left me-1" />
                                        Regresar
                                    </Button>
                                </ConditionalRender>
                                <Button variant="secondary" onClick={onClose} disabled={feedback === "loading"}>
                                    Cancelar
                                </Button>
                                <Button type="submit" variant="success" disabled={feedback === "loading"}>
                                    Enviar
                                </Button>
                            </div>
                        </ConditionalRender>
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
                        onSigned(signedAct);
                    }}
                />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "error"}>
                <ErrorOverlay message={feedbackMsg} onDone={handleErrorDone} />
            </ConditionalRender>
        </>
    );
}
