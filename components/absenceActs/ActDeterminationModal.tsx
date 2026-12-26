"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button, Card, Form } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { determineAbsenceAct } from "@/app/actions/absenceActs-actions";
import { useModals } from "@/context/ModalContext";
import { IAbsenceAct, TAbsenceActResult } from "@/lib/absenceActs/interface";
import { SignatureInput } from "../fields";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import { formatFileSize } from "./ActShared";
import { trimFormValues } from "@/lib/helpers";
import { useFormErrorAlert } from "@/hooks/useFormErrorAlert";

type FeedbackState = "loading" | "success" | "error" | null;

type TInputs = {
    result: TAbsenceActResult | "";
    proofPresented: string;
    signature: string;
};

const PROOF_MAX_BYTES = 10 * 1024 * 1024;
const PROOF_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const PROOF_EXTENSIONS = /\.(pdf|jpe?g|png)$/i;

// Cada parte del formulario va en un recuadro con borde: en modo oscuro los campos no se pierden con el fondo
const SECTION = "border rounded-3 p-3 mb-3 bg-body-tertiary";
// Opciones del resultado como filas con borde (resaltada la elegida); el padding deja espacio al radio
const OPTION_STYLE = { paddingLeft: "2.25rem" };

// Determinación de DOH (acta EN_AUDIENCIA). Firma quien está en la sesión, sin credenciales.
// Al guardarla el acta queda CONCLUIDA.
export default function ActDeterminationModal({
    actId,
    onClose,
    onSaved,
}: {
    actId: number;
    onClose: () => void;
    onSaved: (act: IAbsenceAct | undefined) => void;
}) {
    const router = useRouter();
    const { modalConfirm } = useModals();
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [savedAct, setSavedAct] = useState<IAbsenceAct | undefined>(undefined);
    const [conflict, setConflict] = useState(false);

    // Anexo: comprobante (fuera de react-hook-form porque es un File)
    const fileRef = useRef<HTMLInputElement>(null);
    const [proof, setProof] = useState<File | null>(null);
    const [proofError, setProofError] = useState("");
    const [proofPreview, setProofPreview] = useState<string | null>(null);

    const {
        register,
        control,
        handleSubmit,
        watch,
        formState: { errors },
    } = useForm<TInputs>({
        defaultValues: { result: "", proofPresented: "", signature: "" },
    });
    const onFormError = useFormErrorAlert();

    const result = watch("result");
    const justified = result === "JUSTIFICADA";
    const optionClass = (selected: boolean) =>
        `border rounded-3 py-2 pe-3 mb-2 bg-body ${selected ? "border-primary" : errors.result ? "border-danger" : ""}`;

    // Vista previa solo para imágenes
    useEffect(() => {
        if (!proof || !proof.type.startsWith("image/")) {
            setProofPreview(null);
            return;
        }
        const url = URL.createObjectURL(proof);
        setProofPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [proof]);

    // Al cambiar a Injustificada el anexo deja de ser obligatorio
    useEffect(() => {
        if (!justified) setProofError("");
    }, [justified]);

    const handleProofChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (!file) return;

        if (!PROOF_TYPES.includes(file.type) && !PROOF_EXTENSIONS.test(file.name)) {
            setProofError("El comprobante debe ser PDF, JPG o PNG");
            e.target.value = "";
            return;
        }
        if (file.size > PROOF_MAX_BYTES) {
            setProofError("El comprobante no puede pesar más de 10 MB");
            e.target.value = "";
            return;
        }
        setProofError("");
        setProof(file);
    };

    const handleRemoveProof = () => {
        setProof(null);
        setProofError("");
        if (fileRef.current) fileRef.current.value = "";
    };

    const onSubmit: SubmitHandler<TInputs> = (data) => {
        if (data.result === "JUSTIFICADA" && !proof) {
            setProofError("Adjunta el comprobante que presentó el trabajador");
            return;
        }
        if (!data.signature) {
            setFeedbackMsg("Dibuja la firma antes de enviarla");
            setFeedback("error");
            return;
        }

        const label = data.result === "JUSTIFICADA" ? "justificada" : "injustificada";

        modalConfirm(`¿Seguro que quieres determinar la falta como ${label}? El acta quedará concluida.`, async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Guardando determinación...");

                const formData = new FormData();
                formData.append("result", data.result);
                formData.append("proofPresented", data.proofPresented);
                formData.append("signature", data.signature);
                if (proof) formData.append("proof", proof, proof.name);

                const res = await determineAbsenceAct({ id: actId, formData });

                if (!res.success) {
                    // 409 por falta de comprobante o de texto: se corrige en el mismo modal.
                    // Otro 403/409 (el acta cambió): al cerrar el aviso se recarga.
                    const missingProof = res.status === 409 && /comprobante/i.test(res.message ?? "");
                    setConflict(!missingProof && (res.status === 403 || res.status === 409));
                    setFeedbackMsg(res.message || "No se pudo guardar la determinación");
                    setFeedback("error");
                    return;
                }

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

                    <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onFormError)} noValidate autoComplete="off">
                        <Form.Group className={SECTION}>
                            <Form.Label className="fw-semibold d-block">Resultado</Form.Label>
                            <Form.Check
                                type="radio"
                                id="act-result-justified"
                                value="JUSTIFICADA"
                                label="Justificada (con comprobante)"
                                isInvalid={!!errors.result}
                                className={optionClass(result === "JUSTIFICADA")}
                                style={OPTION_STYLE}
                                {...register("result", { required: "Escoge el resultado" })}
                            />
                            <Form.Check
                                type="radio"
                                id="act-result-unjustified"
                                value="INJUSTIFICADA"
                                label="Injustificada"
                                isInvalid={!!errors.result}
                                className={optionClass(result === "INJUSTIFICADA")}
                                style={OPTION_STYLE}
                                {...register("result", { required: "Escoge el resultado" })}
                            />
                            <ConditionalRender cond={!!errors.result}>
                                <div className="invalid-feedback d-block">{errors.result?.message}</div>
                            </ConditionalRender>
                        </Form.Group>

                        <div className={SECTION}>
                            <Form.Group className="mb-3">
                                <Form.Label className="fw-semibold">Comprobante presentado</Form.Label>
                                <Form.Control
                                    type="text"
                                    isInvalid={!!errors.proofPresented}
                                    placeholder={justified ? "Ej. Incapacidad del IMSS" : "Opcional"}
                                    {...register("proofPresented", {
                                        validate: (v, form) =>
                                            form.result !== "JUSTIFICADA" ||
                                            !!String(v ?? "").trim() ||
                                            "Captura el comprobante que presentó el trabajador",
                                    })}
                                />
                                <Form.Control.Feedback type="invalid">{errors.proofPresented?.message}</Form.Control.Feedback>
                            </Form.Group>

                            <Form.Group>
                                <Form.Label className="fw-semibold">
                                    Anexo: comprobante{" "}
                                    <span className="text-muted fw-normal small">{justified ? "(obligatorio)" : "(opcional)"}</span>
                                </Form.Label>

                                <ConditionalRender cond={!proof}>
                                    <Form.Control
                                        ref={fileRef}
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        isInvalid={!!proofError}
                                        onChange={handleProofChange}
                                        disabled={feedback === "loading"}
                                    />
                                </ConditionalRender>

                                <ConditionalRender cond={!!proof}>
                                    <div className={`border rounded-3 p-2 d-flex align-items-center gap-2 ${proofError ? "border-danger" : ""}`}>
                                        <ConditionalRender cond={!!proofPreview}>
                                            <div className="bg-white rounded-2 border flex-shrink-0 d-flex align-items-center justify-content-center" style={{ width: 64, height: 64 }}>
                                                <Image
                                                    unoptimized
                                                    src={proofPreview ?? "/image/avatar_default.svg"}
                                                    alt="Vista previa del comprobante"
                                                    width={64}
                                                    height={64}
                                                    style={{ width: "100%", height: "100%", objectFit: "contain" }}
                                                />
                                            </div>
                                        </ConditionalRender>
                                        <ConditionalRender cond={!proofPreview}>
                                            <i className="bi bi-file-earmark-pdf text-danger flex-shrink-0" style={{ fontSize: "2rem" }} />
                                        </ConditionalRender>
                                        <div className="flex-grow-1 min-w-0">
                                            <div className="fw-semibold text-break small">{proof?.name}</div>
                                            <div className="text-muted small">{formatFileSize(proof?.size)}</div>
                                        </div>
                                        <Button
                                            variant="outline-danger"
                                            size="sm"
                                            onClick={handleRemoveProof}
                                            disabled={feedback === "loading"}
                                            className="d-inline-flex align-items-center flex-shrink-0"
                                        >
                                            <i className="bi bi-x-lg" />
                                            <span className="d-none d-md-inline ms-1">Quitar</span>
                                        </Button>
                                    </div>
                                </ConditionalRender>

                                <ConditionalRender cond={!!proofError}>
                                    <div className="invalid-feedback d-block">{proofError}</div>
                                </ConditionalRender>
                                <Form.Text className="text-muted">PDF, JPG o PNG de máximo 10 MB. Se anexa al final del PDF del acta.</Form.Text>
                            </Form.Group>
                        </div>

                        <div className={SECTION}>
                            <Form.Label className="fw-semibold">Firma de DOH</Form.Label>
                            <SignatureInput control={control} name="signature" register={register} />
                        </div>

                        <div className="d-flex justify-content-end gap-2 mt-4">
                            <Button variant="secondary" onClick={onClose} disabled={feedback === "loading"}>
                                Cancelar
                            </Button>
                            <Button type="submit" variant="success" disabled={feedback === "loading"}>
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
