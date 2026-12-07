"use client";

import { approvedLeaderOvertime } from "@/app/actions/overtime-actions";
import { SignatureInput } from "@/components/fields";
import { useModals } from "@/context/ModalContext";
import { ModalBasicProps } from "@/lib/definitions";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Form, Modal } from "react-bootstrap";
import { useForm, SubmitHandler } from "react-hook-form";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import { trimFormValues } from "@/lib/helpers";
import { useFormErrorAlert } from "@/hooks/useFormErrorAlert";

type FeedbackState = "loading" | "success" | "error" | null;

type TInputs = {
    status: string;
    signature: string;
};

function SignatureLeaderModal({
    show,
    onHide,
    id,
}: ModalBasicProps & { id: string }) {
    const {
        reset,
        register,
        handleSubmit,
        control,
        formState: { errors, isSubmitting },
    } = useForm<TInputs>();
    const onFormError = useFormErrorAlert();

    const { modalConfirm } = useModals();
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [, setMessageLoading] = useState("");
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    // 409: el líder, el subgerente o Dirección ya resolvió la casilla; al cerrar el aviso se recarga el detalle
    const [conflict, setConflict] = useState(false);

    const onSubmit: SubmitHandler<TInputs> = async (data) => {
        modalConfirm("¿Seguro que quieres guardar la firma?", async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Enviando firma...");

                const res = await approvedLeaderOvertime({
                    id: id ? Number(id) : null,
                    signature: data.signature,
                    status: data.status
                });

                if (!res.success) {
                    setConflict(res.status === 409);
                    setFeedbackMsg(res.message || "No se pudo mandar la firma");
                    setFeedback("error");
                    return;
                }

                setFeedbackMsg(res.message || "Firma enviada correctamente");
                setFeedback("success");
                router.refresh();
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            } finally {
                setLoading(false);
                setMessageLoading("");
            }
        });
    };

    const handleOnExited = () => {
        reset({ status: "", signature: "" });
    };


    return (
        <>
            <ConditionalRender cond={loading || isSubmitting}>
                <Loading message={isSubmitting ? "Guardando..." : "Cargando..."} />
            </ConditionalRender>

            <ConditionalRender cond={feedback === "loading"}>
                <Loading message={feedbackMsg || "Guardando..."} />
            </ConditionalRender>

            <ConditionalRender cond={feedback === "success"}>
                <SuccessOverlay
                    message={feedbackMsg}
                    onDone={() => {
                        setFeedback(null);
                        onHide();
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
                            onHide();
                            router.refresh();
                        }
                    }}
                />
            </ConditionalRender>

            <Modal
                show={show}
                onHide={onHide}
                backdrop="static"
                onExited={handleOnExited}
                centered
                size="lg"
            >
                <Modal.Header closeButton>
                    <Modal.Title>Aprobación de permiso</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onFormError)}>
                    <Modal.Body>
                        <Form.Group className="mb-2 d-flex gap-3">
                            <Form.Check
                                {...register("status", { required: "Escoge si apruebas o rechazas" })}
                                value="APPROVED"
                                type="radio"
                                label="Aprobar"
                                id="APPROVED"
                                isInvalid={!!errors.status}
                            />
                            <Form.Check
                                {...register("status", { required: "Escoge si apruebas o rechazas" })}
                                value="REFUSED"
                                type="radio"
                                label="Rechazar"
                                id="REFUSED"
                                isInvalid={!!errors.status}
                            />
                        </Form.Group>
                        <ConditionalRender cond={!!errors.status}>
                            <div className="invalid-feedback d-block mb-2">{errors.status?.message}</div>
                        </ConditionalRender>
                        <Form.Group className="mb-2">
                            <SignatureInput
                                control={control}
                                name="signature"
                                register={register}
                            />
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={onHide}>
                            Cancelar
                        </Button>
                        <Button
                            className="bg-success border-success"
                            type="submit"
                            disabled={isSubmitting}
                        >
                            Enviar
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </>
    );
}

export default SignatureLeaderModal;
