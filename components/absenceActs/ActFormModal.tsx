"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Col, Form, Row } from "react-bootstrap";
import { SubmitHandler, useForm, UseFormRegister } from "react-hook-form";
import { createAbsenceAct, updateAbsenceAct } from "@/app/actions/absenceActs-actions";
import { createPenaltyAct, updatePenaltyAct } from "@/app/actions/penaltyActs-actions";
import { useModals } from "@/context/ModalContext";
import { formatCreatedAt, trimFormValues } from "@/lib/helpers";
import { useFormErrorAlert } from "@/hooks/useFormErrorAlert";
import { Employee } from "@/lib/definitions";
import { IAbsenceAct, IAbsenceActFields, TActKind } from "@/lib/absenceActs/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import { ActFieldsForm, actFieldsDefaults } from "./ActShared";
import ActWitnessesFields, {
    buildWitnessOptions,
    emptyWitnesses,
    TWitnessInputs,
    witnessesComplete,
    witnessIds,
    witnessRules,
} from "./ActWitnessesFields";

type FeedbackState = "loading" | "success" | "error" | null;

type TInputs = IAbsenceActFields & TWitnessInputs;

export type ActFormInfo = {
    employeeName?: string | null;
    employeePosition?: string | null;
    absenceDate?: string | null;
    // Acta de penalización: día(s) de suspensión ya con formato
    suspension?: string | null;
    signatures?: { key: string; label: string; idSignatory?: number | null; name?: string | null; position?: string | null }[];
};

// "Generar acta" (desde el detalle de la falta) y "Editar acta" (antes de la primera firma).
// kind="penalty": el acta de penalización (desde el detalle de la penalización, con idPenalty).
// Va dentro de un ModalBlur del padre.
export default function ActFormModal({
    mode,
    kind = "absence",
    idPenalty,
    idAbsence,
    actId,
    info,
    defaults,
    problem,
    problemAbsenceId,
    employees,
    witnessExcludedIds,
    initialWitnesses,
    showWitnesses = false,
    onClose,
    onSaved,
}: {
    mode: "create" | "edit";
    kind?: TActKind;
    idPenalty?: number;
    idAbsence?: number;
    actId?: number;
    info: ActFormInfo;
    defaults?: Partial<IAbsenceActFields> | null;
    problem?: string | null;
    // Acta de penalización: falta del problema (sin acta de inasistencia, sin determinación...): link para ir a ella
    problemAbsenceId?: number | null;
    // Para el buscador de testigos
    employees: Employee[];
    witnessExcludedIds: number[];
    // Al editar: los testigos de las casillas WITNESS_*
    initialWitnesses?: TWitnessInputs;
    // Los testigos solo firman si el trabajador se negó: al crear no se piden; al editar, solo con la negativa registrada
    showWitnesses?: boolean;
    onClose: () => void;
    onSaved?: (act: IAbsenceAct | undefined) => void;
}) {
    const router = useRouter();
    const { modalConfirm } = useModals();
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [savedAct, setSavedAct] = useState<IAbsenceAct | undefined>(undefined);
    // 409 al editar: alguien ya firmó; al cerrar el aviso se recarga el acta
    const [conflict, setConflict] = useState(false);

    const {
        register,
        control,
        handleSubmit,
        watch,
        getValues,
        formState: { errors },
    } = useForm<TInputs>({ defaultValues: { ...actFieldsDefaults(defaults), ...(initialWitnesses ?? emptyWitnesses) } });
    const onFormError = useFormErrorAlert();

    const declined = watch("workerDeclinedStatement") === true;
    const blocked = !!problem;
    const isPenalty = kind === "penalty";
    const actName = isPenalty ? "acta de penalización" : "acta de inasistencia";
    const actsPath = isPenalty ? "/app/penaltyActs" : "/app/absenceActs";

    const witnessValues = {
        witness1: watch("witness1"),
        witness2: watch("witness2"),
        witness3: watch("witness3"),
        witness4: watch("witness4"),
    };
    const witnessesReady = !showWitnesses || witnessesComplete(witnessValues);

    // Trabajador, líder y DOH firman aparte; los testigos se escogen abajo
    const mainSignatures = (info.signatures ?? []).filter((s) => !s.key.startsWith("WITNESS_"));
    const witnessOptions = useMemo(
        () =>
            buildWitnessOptions(
                employees,
                witnessExcludedIds,
                (info.signatures ?? [])
                    .filter((s) => s.key.startsWith("WITNESS_") && s.idSignatory)
                    .map((s) => ({ id: Number(s.idSignatory), name: s.name, position: s.position }))
            ),
        [employees, witnessExcludedIds, info.signatures]
    );

    const onSubmit: SubmitHandler<TInputs> = (data) => {
        if (blocked || (showWitnesses && !witnessesComplete(data))) return;

        const { witness1, witness2, witness3, witness4, ...fields } = data;
        // Sin la sección de testigos no se mandan (al editar, el back conserva los que tenga)
        const witnesses = showWitnesses ? witnessIds({ witness1, witness2, witness3, witness4 }) : undefined;

        const question = mode === "create" ? `¿Seguro que quieres crear el ${actName}?` : "¿Seguro que quieres guardar los cambios del acta?";

        modalConfirm(question, async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg(mode === "create" ? "Creando acta..." : "Guardando cambios...");

                const res = isPenalty
                    ? mode === "create"
                        ? await createPenaltyAct({ idPenalty: Number(idPenalty), fields, witnesses })
                        : await updatePenaltyAct({ id: Number(actId), fields, witnesses })
                    : mode === "create"
                        ? await createAbsenceAct({ idAbsence: Number(idAbsence), fields, witnesses })
                        : await updateAbsenceAct({ id: Number(actId), fields, witnesses });

                if (!res.success) {
                    setConflict(mode === "edit" && res.status === 409);
                    setFeedbackMsg(res.message || "No se pudo guardar el acta");
                    setFeedback("error");
                    return;
                }

                // El acta de penalización tiene otra forma; aquí solo se usa su id
                setSavedAct(res.data as IAbsenceAct | undefined);
                setFeedbackMsg(res.message || "Acta guardada correctamente");
                setFeedback("success");
            } catch {
                setFeedbackMsg("Error inesperado, intenta de nuevo");
                setFeedback("error");
            }
        });
    };

    const handleSuccessDone = () => {
        if (mode === "create") {
            // Se queda la pantalla de carga mientras abre el acta
            setFeedback("loading");
            setFeedbackMsg("Abriendo acta...");
            if (savedAct?.id) {
                router.push(`${actsPath}?view_type=form&id=${savedAct.id}`);
            } else {
                router.refresh();
                onClose();
            }
            return;
        }
        setFeedback(null);
        onSaved?.(savedAct);
    };

    const handleErrorDone = () => {
        setFeedback(null);
        if (conflict) {
            setConflict(false);
            onClose();
            router.refresh();
        }
    };

    return (
        <>
            <Card className="border-0 act-form-modal">
                <Card.Body className="p-3 p-md-4">
                    <h5 className="fw-bold mb-1 pe-5">
                        <i className="bi bi-file-earmark-text me-2 text-primary" />
                        {mode === "create" ? `Generar ${actName}` : `Editar ${actName}`}
                    </h5>
                    <p className="text-muted small mb-3">
                        El líder directo y DOH los asigna el sistema.{" "}
                        {showWitnesses
                            ? "Los testigos de asistencia (de 2 a 4) los escoges tú."
                            : "Si el trabajador se niega a firmar, al registrar la negativa escoges de 2 a 4 testigos de asistencia."}
                    </p>

                    <ConditionalRender cond={blocked}>
                        <Alert variant="none" className="py-2 fw-semibold bg-danger-subtle text-danger-emphasis border border-danger-subtle">
                            <i className="bi bi-exclamation-triangle me-2" />
                            {problem}
                            {/* Directo a la falta para generar (o revisar) su acta de inasistencia */}
                            <ConditionalRender cond={!!problemAbsenceId}>
                                <div className="mt-2">
                                    <Button
                                        variant="outline-danger"
                                        size="sm"
                                        className="d-inline-flex align-items-center gap-2 fw-semibold"
                                        disabled={feedback === "loading"}
                                        onClick={() => {
                                            setFeedbackMsg("Cargando...");
                                            setFeedback("loading");
                                            router.push(`/app/absences?view_type=form&id=${problemAbsenceId}`);
                                        }}
                                    >
                                        <i className="bi bi-box-arrow-up-right" />
                                        Ir a la falta
                                    </Button>
                                </div>
                            </ConditionalRender>
                        </Alert>
                    </ConditionalRender>

                    <Card className="border rounded-4 mb-3">
                        <Card.Body>
                            <Row className="g-3">
                                <Col xs={12} md={5}>
                                    <div className="text-muted small">Trabajador</div>
                                    <div className="fw-semibold text-uppercase text-break">{info.employeeName || "—"}</div>
                                </Col>
                                <Col xs={12} md={4}>
                                    <div className="text-muted small">Puesto</div>
                                    <div className="fw-semibold text-uppercase text-break">{info.employeePosition || "—"}</div>
                                </Col>
                                <Col xs={12} md={3}>
                                    <div className="text-muted small">Día de la inasistencia</div>
                                    <div className="fw-semibold">{formatCreatedAt(info.absenceDate ?? undefined)}</div>
                                </Col>
                                <ConditionalRender cond={isPenalty}>
                                    <Col xs={12}>
                                        <div className="text-muted small">Día de suspensión</div>
                                        <div className="fw-semibold">{info.suspension || "—"}</div>
                                    </Col>
                                </ConditionalRender>
                            </Row>

                            <ConditionalRender cond={mainSignatures.length > 0}>
                                <div className="border-top mt-3 pt-3">
                                    <div className="text-muted small mb-2">Firmantes</div>
                                    <div className="d-flex flex-column gap-1">
                                        {mainSignatures.map((s) => (
                                            <div key={s.key} className="d-flex flex-wrap justify-content-between gap-2 small">
                                                <span className="fw-semibold">{s.label}</span>
                                                <span className="text-uppercase text-end text-break">
                                                    {s.name || "Sin asignar"}
                                                    {s.position ? ` · ${s.position}` : ""}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </ConditionalRender>
                        </Card.Body>
                    </Card>

                    <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onFormError)} noValidate>
                        {/* El formulario también trae los testigos; ActFieldsForm solo usa los campos del acta */}
                        <ActFieldsForm
                            register={register as unknown as UseFormRegister<IAbsenceActFields>}
                            errors={errors}
                            declined={declined}
                            disabled={blocked}
                            kind={kind}
                        />

                        {/* Solo con la negativa del trabajador registrada: los testigos firman en su lugar */}
                        <ConditionalRender cond={showWitnesses}>
                            <Card className="border rounded-4 mt-3">
                                <Card.Body>
                                    <h6 className="fw-bold mb-1">
                                        <i className="bi bi-people me-2 text-primary" />
                                        Testigos de asistencia <span className="text-danger">*</span>
                                    </h6>
                                    <p className="text-muted small mb-3">
                                        Escoge de 2 a 4 empleados distintos. Firman el acta porque el trabajador se negó a firmar.
                                    </p>
                                    <ActWitnessesFields
                                        control={control}
                                        registerField={(field) => register(field, witnessRules(field, () => getValues()))}
                                        errors={errors}
                                        values={witnessValues}
                                        options={witnessOptions}
                                        disabled={blocked}
                                    />
                                </Card.Body>
                            </Card>
                        </ConditionalRender>

                        <ConditionalRender cond={!blocked && !witnessesReady}>
                            <div className="small text-muted text-end mt-3">Escoge al menos 2 testigos para continuar.</div>
                        </ConditionalRender>

                        <div className="d-flex justify-content-end gap-2 mt-2">
                            <Button variant="secondary" onClick={onClose} disabled={feedback === "loading"}>
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                variant={mode === "create" ? "success" : "info"}
                                disabled={blocked || !witnessesReady || feedback === "loading"}
                            >
                                <i className={`bi ${mode === "create" ? "bi-plus-lg" : "bi-pencil"} me-2`} />
                                {mode === "create" ? "Crear" : "Actualizar acta"}
                            </Button>
                        </div>
                    </Form>
                </Card.Body>
            </Card>

            <ConditionalRender cond={feedback === "loading"}>
                <Loading message={feedbackMsg} />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "success"}>
                <SuccessOverlay message={feedbackMsg} onDone={handleSuccessDone} />
            </ConditionalRender>
            <ConditionalRender cond={feedback === "error"}>
                <ErrorOverlay message={feedbackMsg} onDone={handleErrorDone} />
            </ConditionalRender>
        </>
    );
}
