"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button, Card, Form, Modal } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { confirmVacationEnjoyment, getEnjoymentConfirmationSignature } from "@/app/actions/officialFormats-actions";
import { useModals } from "@/context/ModalContext";
import { formatDateTimeMx } from "@/lib/helpers";
import { Vacations } from "@/lib/vactions/interface";
import { SignatureInput } from "../fields";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";

type FeedbackState = "loading" | "success" | "error" | null;

const BADGE = "badge rounded-pill px-3 py-2 fw-semibold border";

// Formato oficial de vacaciones: al regresar, el colaborador confirma que disfrutó sus vacaciones
export default function VacationEnjoymentCard({ vacation }: { vacation: Vacations }) {
    const router = useRouter();
    const { modalConfirm } = useModals();
    const [showModal, setShowModal] = useState(false);
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    // 403/404/409: el estado cambió; al cerrar el aviso se recarga el detalle
    const [refreshOnError, setRefreshOnError] = useState(false);
    const [signatureImg, setSignatureImg] = useState<string | null>(null);

    const confirmation = vacation.enjoymentConfirmation ?? null;
    const canConfirm = vacation.canConfirmEnjoyment === true && !confirmation;
    const problem = !confirmation && !canConfirm ? vacation.enjoymentProblem : null;

    const { register, control, handleSubmit, reset } = useForm<{ signature: string }>({ defaultValues: { signature: "" } });

    useEffect(() => {
        if (!confirmation) {
            setSignatureImg(null);
            return;
        }
        let active = true;
        getEnjoymentConfirmationSignature({ idRequest: vacation.id })
            .then((res) => {
                if (active) setSignatureImg(res.success && res.data ? res.data : null);
            })
            .catch(() => {
                if (active) setSignatureImg(null);
            });
        return () => {
            active = false;
        };
    }, [vacation.id, confirmation]);

    const closeModal = () => {
        setShowModal(false);
        reset({ signature: "" });
    };

    const onSubmit: SubmitHandler<{ signature: string }> = (data) => {
        if (!data.signature) {
            setFeedbackMsg("Dibuja la firma antes de enviarla");
            setFeedback("error");
            return;
        }
        setShowModal(false);

        modalConfirm("¿Seguro que quieres confirmar que disfrutaste tus vacaciones?", async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Enviando confirmación...");

                const res = await confirmVacationEnjoyment({ idRequest: vacation.id, signature: data.signature });

                if (!res.success) {
                    setRefreshOnError(res.status === 403 || res.status === 404 || res.status === 409);
                    setFeedbackMsg(res.message || "No se pudo confirmar el disfrute");
                    setFeedback("error");
                    return;
                }

                reset({ signature: "" });
                setFeedbackMsg(res.message || "Disfrute confirmado correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    const handleFeedbackDone = () => {
        const reload = feedback === "success" || refreshOnError;
        setFeedback(null);
        setRefreshOnError(false);
        if (reload) router.refresh();
    };

    return (
        <>
            <Card className="border rounded-4 mt-4">
                <Card.Body>
                    <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
                        <h6 className="mb-0 fw-bold">Confirmación de disfrute</h6>
                        {confirmation ? (
                            <span className={`${BADGE} bg-success-subtle text-success-emphasis border-success-subtle`}>CONFIRMADO</span>
                        ) : (
                            <span className={`${BADGE} bg-warning-subtle text-warning-emphasis border-warning-subtle`}>PENDIENTE</span>
                        )}
                    </div>

                    <p className="mb-3">
                        Al regresar a laborar, confirmo que disfruté mis vacaciones en las fechas indicadas en esta solicitud.
                    </p>

                    <ConditionalRender cond={!!confirmation}>
                        <div className="d-flex flex-column flex-md-row gap-3 align-items-md-center">
                            <div className="bg-white rounded-3 border d-flex justify-content-center align-items-center p-2 flex-shrink-0" style={{ width: "100%", maxWidth: 300, minHeight: 120 }}>
                                <ConditionalRender cond={!!signatureImg}>
                                    <Image
                                        unoptimized
                                        src={signatureImg ?? "/image/avatar_default.svg"}
                                        alt="Firma de la confirmación de disfrute"
                                        width={300}
                                        height={120}
                                        style={{ width: "100%", maxWidth: 300, height: "auto", maxHeight: 120, objectFit: "contain" }}
                                    />
                                </ConditionalRender>
                                <ConditionalRender cond={!signatureImg}>
                                    <i className="bi bi-pen text-secondary" style={{ fontSize: "1.8rem" }} />
                                </ConditionalRender>
                            </div>
                            <div className="small">
                                <i className="bi bi-check-circle text-success me-1" />
                                Confirmado por <span className="fw-semibold text-uppercase">{confirmation?.name || "—"}</span> el{" "}
                                <span className="fw-semibold">{formatDateTimeMx(confirmation?.dateSigner)}</span>
                            </div>
                        </div>
                    </ConditionalRender>

                    <ConditionalRender cond={canConfirm}>
                        <Button
                            variant="success"
                            className="d-inline-flex align-items-center fw-semibold px-2 px-md-3 btn-needs-signature"
                            onClick={() => setShowModal(true)}
                            disabled={feedback === "loading"}
                        >
                            <i className="bi bi-pen-fill" />
                            <span className="ms-2">Confirmar disfrute</span>
                        </Button>
                    </ConditionalRender>

                    <ConditionalRender cond={!confirmation && !canConfirm}>
                        <div className="small text-muted">
                            <i className="bi bi-info-circle me-1" />
                            {problem || "Pendiente de confirmar por el colaborador"}
                        </div>
                    </ConditionalRender>
                </Card.Body>
            </Card>

            <Modal show={showModal} onHide={closeModal} backdrop="static" centered size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Confirmación de disfrute</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSubmit(onSubmit)}>
                    <Modal.Body>
                        <p className="small text-muted">
                            Al regresar a laborar, confirmo que disfruté mis vacaciones en las fechas indicadas en esta solicitud.
                        </p>
                        <Form.Group className="mb-2">
                            <SignatureInput control={control} name="signature" register={register} />
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={closeModal}>
                            Cancelar
                        </Button>
                        <Button type="submit" className="bg-success border-success" disabled={feedback === "loading"}>
                            Enviar
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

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
