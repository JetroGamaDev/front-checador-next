"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Form } from "react-bootstrap";
import { SubmitHandler, useForm } from "react-hook-form";
import { refuseAbsenceAct } from "@/app/actions/absenceActs-actions";
import { useModals } from "@/context/ModalContext";
import { Employee } from "@/lib/definitions";
import { IAbsenceAct } from "@/lib/absenceActs/interface";
import { RelationField } from "../fields";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";

type FeedbackState = "loading" | "success" | "error" | null;

type TInputs = {
    witness1: number | null;
    witness2: number | null;
    witness3: number | null;
    witness4: number | null;
};

const WITNESS_FIELDS = ["witness1", "witness2", "witness3", "witness4"] as const;

// El trabajador se negó a firmar: se escogen 4 testigos distintos (empleados del sistema)
export default function ActRefusalModal({
    actId,
    idEmployee,
    employees,
    onClose,
    onSaved,
}: {
    actId: number;
    // El trabajador del acta no puede ser su propio testigo
    idEmployee: number;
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
        getValues,
        formState: { errors },
    } = useForm<TInputs>({ defaultValues: { witness1: null, witness2: null, witness3: null, witness4: null } });

    const options = useMemo(
        () =>
            employees
                .filter((e) => Number(e.id) !== Number(idEmployee))
                .map((e) => {
                    const name = `${e.lastName ?? ""} ${e.name ?? ""}`.trim().toUpperCase();
                    return { id: Number(e.id) || 0, name, displayName: name };
                }),
        [employees, idEmployee]
    );

    // Obligatorio y sin repetir con los otros testigos
    const witnessRules = (field: (typeof WITNESS_FIELDS)[number]) => ({
        validate: (value: number | null) => {
            if (!value) return "Escoge un testigo";
            const repeated = WITNESS_FIELDS.some((other) => other !== field && Number(getValues(other)) === Number(value));
            return !repeated || "Cada testigo debe ser una persona distinta";
        },
    });

    const onSubmit: SubmitHandler<TInputs> = (data) => {
        const witnesses = WITNESS_FIELDS.map((f) => Number(data[f]));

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
                        Escoge a 4 empleados distintos como testigos. Se agregarán sus recuadros de firma al acta.
                    </p>

                    <Form onSubmit={handleSubmit(onSubmit)} noValidate>
                        {WITNESS_FIELDS.map((field, i) => (
                            <RelationField
                                key={field}
                                label={`Testigo ${i + 1}`}
                                options={options}
                                control={control}
                                register={register(field, witnessRules(field))}
                                callBackMode="id"
                                placeholder="Busca un empleado"
                                invalid={!!errors[field]}
                                feedBack={errors[field]?.message}
                            />
                        ))}

                        <div className="d-flex justify-content-end gap-2 mt-4">
                            <Button variant="secondary" onClick={onClose} disabled={feedback === "loading"}>
                                Cancelar
                            </Button>
                            <Button type="submit" variant="danger" disabled={feedback === "loading"}>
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
