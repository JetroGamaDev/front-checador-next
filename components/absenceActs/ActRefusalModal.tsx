"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Form } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { refuseAbsenceAct } from "@/app/actions/absenceActs-actions";
import { refusePenaltyAct } from "@/app/actions/penaltyActs-actions";
import { useModals } from "@/context/ModalContext";
import { Employee } from "@/lib/definitions";
import { IAbsenceAct, TActKind } from "@/lib/absenceActs/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import ActWitnessesFields, {
    buildWitnessOptions,
    emptyWitnesses,
    TWitnessInputs,
    witnessesComplete,
    witnessIds,
    witnessRules,
} from "./ActWitnessesFields";
import { trimFormValues } from "@/lib/helpers";
import { useFormErrorAlert } from "@/hooks/useFormErrorAlert";

type FeedbackState = "loading" | "success" | "error" | null;

// "Se negó a firmar": se registra la negativa del trabajador con los testigos de asistencia (de 2 a 4) que firman en su lugar
// (los testigos solo se piden en este caso). Sirve para las dos actas (kind="penalty": acta de penalización).
export default function ActRefusalModal({
    kind = "absence",
    actId,
    witnessExcludedIds,
    employees,
    initialWitnesses,
    onClose,
    onSaved,
}: {
    kind?: TActKind;
    actId: number;
    // Trabajador, líder y DOH no pueden ser testigos
    witnessExcludedIds: number[];
    employees: Employee[];
    // Testigos que ya tenga el acta (versiones anteriores los pedían al crear): se precargan
    initialWitnesses?: TWitnessInputs;
    onClose: () => void;
    // El acta de penalización tiene otra forma; quien la usa la convierte
    onSaved: (act: IAbsenceAct | undefined) => void;
}) {
    const router = useRouter();
    const { modalConfirm } = useModals();
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [savedAct, setSavedAct] = useState<IAbsenceAct | undefined>(undefined);
    const [conflict, setConflict] = useState(false);

    const {
        register,
        control,
        handleSubmit,
        watch,
        getValues,
        formState: { errors },
    } = useForm<TWitnessInputs>({ defaultValues: initialWitnesses ?? emptyWitnesses });
    const onFormError = useFormErrorAlert();

    const options = useMemo(() => buildWitnessOptions(employees, witnessExcludedIds), [employees, witnessExcludedIds]);
    const values = watch();

    const onSubmit: SubmitHandler<TWitnessInputs> = (data) => {
        if (!witnessesComplete(data)) return;
        const witnesses = witnessIds(data);

        modalConfirm("¿Seguro que quieres registrar que el trabajador se negó a firmar?", async () => {
            try {
                setFeedback("loading");
                setFeedbackMsg("Registrando testigos...");

                const res = kind === "penalty"
                    ? await refusePenaltyAct({ id: actId, witnesses })
                    : await refuseAbsenceAct({ id: actId, witnesses });

                if (!res.success) {
                    setConflict(res.status === 409);
                    setFeedbackMsg(res.message || "No se pudo registrar la negativa a firmar");
                    setFeedback("error");
                    return;
                }

                setSavedAct(res.data as IAbsenceAct | undefined);
                setFeedbackMsg(res.message || "Negativa registrada correctamente");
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
                        <i className="bi bi-people me-2 text-danger" />
                        El trabajador se negó a firmar
                    </h5>
                    <p className="text-muted small mb-3">
                        Se asienta la negativa y, en lugar del trabajador, firman los testigos de asistencia. Escoge de 2 a 4 empleados distintos; les llegará el aviso para firmar.
                    </p>

                    <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onFormError)} noValidate>
                        <ActWitnessesFields
                            control={control}
                            registerField={(field) => register(field, witnessRules(field, () => getValues()))}
                            errors={errors}
                            values={values}
                            options={options}
                        />

                        <div className="d-flex justify-content-end gap-2 mt-4">
                            <Button variant="secondary" onClick={onClose} disabled={feedback === "loading"}>
                                Cancelar
                            </Button>
                            <Button type="submit" variant="danger" disabled={!witnessesComplete(values) || feedback === "loading"}>
                                Registrar negativa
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
