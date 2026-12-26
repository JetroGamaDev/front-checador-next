"use client";

import { Col, Row } from "react-bootstrap";
import { Control, FieldErrors, UseFormRegisterReturn } from "react-hook-form";
import { Employee } from "@/lib/definitions";
import { IAbsenceActSignature } from "@/lib/absenceActs/interface";
import { RelationField } from "../fields";

export const WITNESS_FIELDS = ["witness1", "witness2", "witness3", "witness4"] as const;
export type TWitnessField = (typeof WITNESS_FIELDS)[number];
export type TWitnessInputs = Record<TWitnessField, number | null>;

export type TWitnessOption = { id: number; name: string; displayName: string; position: string };

export const emptyWitnesses: TWitnessInputs = { witness1: null, witness2: null, witness3: null, witness4: null };

// Con la negativa del trabajador firman de 2 a 4 testigos: los 2 primeros son obligatorios
export const MIN_WITNESSES = 2;
export const witnessRequired = (field: TWitnessField) => WITNESS_FIELDS.indexOf(field) < MIN_WITNESSES;

// Opciones del buscador: sin los excluidos (trabajador, líder, DOH) ni empleados dados de baja.
// Si un testigo ya asignado no viene en la lista, se agrega con los datos de su casilla para que se vea su nombre.
export function buildWitnessOptions(
    employees: Employee[],
    excludedIds: number[],
    assigned: { id: number; name?: string | null; position?: string | null }[] = []
): TWitnessOption[] {
    const excluded = new Set(excludedIds.map(Number));
    const options: TWitnessOption[] = employees
        .filter((e) => !excluded.has(Number(e.id)) && Number(e.status) !== 2)
        .map((e) => {
            const name = `${e.lastName ?? ""} ${e.name ?? ""}`.trim().toUpperCase();
            return { id: Number(e.id) || 0, name, displayName: name, position: e.position?.namePosition ?? "" };
        });

    for (const a of assigned) {
        if (!a.id || options.some((o) => o.id === a.id)) continue;
        const name = String(a.name ?? "").toUpperCase();
        options.push({ id: a.id, name, displayName: name, position: a.position ?? "" });
    }
    return options;
}

// Testigos ya asignados en las casillas WITNESS_1..4 del acta
export function witnessesFromSignatures(signatures: IAbsenceActSignature[] = []): TWitnessInputs {
    const values = { ...emptyWitnesses };
    WITNESS_FIELDS.forEach((field, i) => {
        const slot = signatures.find((s) => s.key === `WITNESS_${i + 1}`);
        values[field] = slot?.idSignatory ? Number(slot.idSignatory) : null;
    });
    return values;
}

// Los 2 primeros obligatorios; ninguno repetido con los otros testigos
export function witnessRules(field: TWitnessField, getValues: () => TWitnessInputs) {
    return {
        validate: (value: number | null) => {
            if (!value) return witnessRequired(field) ? "Escoge un testigo" : true;
            const all = getValues();
            const repeated = WITNESS_FIELDS.some((other) => other !== field && Number(all[other]) === Number(value));
            return !repeated || "Cada testigo debe ser una persona distinta";
        },
    };
}

// Listos desde 2 testigos distintos (máximo 4)
export function witnessesComplete(values: Partial<TWitnessInputs>) {
    const ids = WITNESS_FIELDS.map((f) => Number(values[f]) || 0).filter(Boolean);
    return ids.length >= MIN_WITNESSES && new Set(ids).size === ids.length;
}

// Solo los elegidos (el 3 y el 4 son opcionales)
export function witnessIds(values: TWitnessInputs) {
    return WITNESS_FIELDS.map((f) => Number(values[f]) || 0).filter(Boolean);
}

// Los 4 selectores de testigos (el 3 y el 4 opcionales), con el puesto del elegido debajo
export default function ActWitnessesFields({
    control,
    registerField,
    errors,
    values,
    options,
    disabled,
}: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    control: Control<any>;
    registerField: (field: TWitnessField) => UseFormRegisterReturn;
    errors: FieldErrors<TWitnessInputs>;
    values: Partial<TWitnessInputs>;
    options: TWitnessOption[];
    disabled?: boolean;
}) {
    return (
        <Row className="g-2">
            {WITNESS_FIELDS.map((field, i) => {
                const selectedId = Number(values[field]) || 0;
                // Cada selector oculta a los que ya se escogieron en los otros
                const taken = new Set(WITNESS_FIELDS.filter((f) => f !== field).map((f) => Number(values[f]) || 0));
                const fieldOptions = options.filter((o) => o.id === selectedId || !taken.has(o.id));
                const selected = options.find((o) => o.id === selectedId);
                return (
                    <Col key={field} xs={12} md={6}>
                        <RelationField
                            label={witnessRequired(field) ? `Testigo ${i + 1}` : `Testigo ${i + 1} (opcional)`}
                            options={fieldOptions}
                            control={control}
                            register={registerField(field)}
                            callBackMode="id"
                            placeholder="Busca un empleado"
                            readonly={disabled}
                            invalid={!!errors[field]}
                            feedBack={errors[field]?.message}
                        />
                        <div className="small text-muted text-uppercase text-break ms-1" style={{ minHeight: "1.25rem" }}>
                            {selected ? selected.position || "Sin puesto registrado" : ""}
                        </div>
                    </Col>
                );
            })}
        </Row>
    );
}
