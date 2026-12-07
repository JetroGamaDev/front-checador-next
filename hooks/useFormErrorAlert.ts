"use client";

import { useCallback } from "react";
import { FieldErrors, FieldValues } from "react-hook-form";
import { useModals } from "@/context/ModalContext";
import { formErrorsMessage, scrollToFirstError } from "@/lib/formErrors";

// Segundo argumento de handleSubmit: si el formulario no pasa la validación, dice qué campos
// corregir y lleva la vista al primero. Sin esto el botón "Guardar" parece no hacer nada.
// Uso: const onFormError = useFormErrorAlert();  handleSubmit(onSubmit, onFormError)
export function useFormErrorAlert() {
  const { modalError } = useModals();

  return useCallback(
    <T extends FieldValues>(errors: FieldErrors<T>) => {
      scrollToFirstError(errors);
      modalError(formErrorsMessage(errors));
    },
    [modalError]
  );
}
