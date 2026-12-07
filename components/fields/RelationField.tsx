import React from "react";
import { Control, UseFormRegisterReturn } from "react-hook-form";

import { Form } from "react-bootstrap";
import { Many2one, Many2OneOption } from "./Many2one";

type FieldMany2oneProps = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<any>;
  register: UseFormRegisterReturn;
  options: Many2OneOption[];
  label: string;
  readonly?: boolean;
  callBackMode: "object" | "id";
  className?: string;
  invalid?: boolean;
  // Ya no se pinta: Many2one muestra el mensaje del campo (lo lee del formulario) y aquí salía duplicado.
  // Se conserva para no romper a quien ya lo pasa.
  feedBack?: React.ReactNode;
  // Texto del input vacío (por ejemplo "Sin empleado")
  placeholder?: string;
};

export function RelationField({
  control,
  register,
  label,
  options,
  callBackMode,
  readonly,
  className,
  invalid,
  placeholder,
}: FieldMany2oneProps) {
  return (
    <Form.Group className="mb-2">
      <Form.Label className="fw-semibold">{label}</Form.Label>
      <div className="position-relative">
        <Many2one
          disabled={readonly}
          options={options}
          label={placeholder}
          {...register}
          control={control}
          callBackMode={callBackMode}
          size="sm"
          className={`${className ?? ""} pe-4 no-native-invalid-icon`}
          isInvalid={invalid}
        />

        {!readonly && (
          <i
            className={`bi bi-chevron-down position-absolute ${invalid ? "text-danger" : "text-muted"}`}
            style={{
              right: "12px",
              // Centro del input "sm" (no del bloque): con el mensaje de error abajo, 50% bajaba la flecha
              top: "calc((0.875rem * 1.5 + 0.5rem + 2px) / 2)",
              transform: "translateY(-50%)",
              pointerEvents: "none",
              fontSize: "0.75rem",
            }}
          />
        )}
      </div>
    </Form.Group>
  );
}