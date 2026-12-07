"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Form } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { refuseAbsenceAct } from "@/app/actions/absenceActs-actions";
import { useModals } from "@/context/ModalContext";
import { Employee } from "@/lib/definitions";
import { IAbsenceAct } from "@/lib/absenceActs/interface";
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

// Solo para actas creadas antes de que los testigos se eligieran al crear:
// el back respondió "Esta acta no tiene testigos" y hay que escoger 4 para registrar la negativa.
export default function ActRefusalModal({
    actId,
    witnessExcludedIds,
    employees,
    onClose,
    onSaved,
}: {
    actId: number;
    // Trabajador, líder y DOH no pueden ser testigos
    witnessExcludedIds: number[];
    employees: Employee[];
    onClose: () => void;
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
    } = useForm<TWitnessInputs>({ defaultValues: emptyWitnesses });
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

                const res = await refuseAbsenceAct({ id: actId, witnesses });

                if (!res.success) {
                    setConflict(res.status === 409);
                    setFeedbackMsg(res.message || "No se pudo registrar la negativa a firmar");
                    setFeedback("error");
                    return;
                }

                setSavedAct(res.data);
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
                        Esta acta se creó sin testigos de asistencia. Escoge a 4 empleados distintos para registrar la negativa; se agregarán sus recuadros de firma.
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
