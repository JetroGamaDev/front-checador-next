"use client";

import {
  fetchChecadorStatus,
  fetchChecadorTypes,
} from "@/app/actions/eventos-actions";
import ConditionalRender from "@/components/ConditionalRender";
import { Entry, FieldSelect } from "@/components/fields";
import Loading from "@/components/LoadingSpinner";
import { FieldGroup, FieldGroupFluid } from "@/components/templates/FormView";
import { useModals } from "@/context/ModalContext";
import { ActionResponse, ModalBasicProps } from "@/lib/definitions";
import { useCallback, useEffect, useState } from "react";
import { Button, Form, Spinner } from "react-bootstrap";
import { useForm, SubmitHandler } from "react-hook-form";
import { trimFormValues } from "@/lib/helpers";
import { useFormErrorAlert } from "@/hooks/useFormErrorAlert";

type TInputs = {
  status: string;
  type: string;
  dateHour: string;
  minutesDifference: string;
};

type ModalAction = {
  sendData: (
    type: string,
    status: string,
    dateHour: string,
    minutesDifference: string
  ) => Promise<ActionResponse<boolean | null>>;
  status: string;
  type: string;
};

function FormUpdateEvent({
  onHide,
  sendData,
  status: currentStatus,
  type: currentType,
}: ModalBasicProps & ModalAction) {
  const {
    reset,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TInputs>();
  const onFormError = useFormErrorAlert();

  const { modalError } = useModals();

  const [checadorTypes, setChecadorTypes] = useState<string[]>([]);
  const [checadorStatus, setChecadorStatus] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const handleFetchResources = useCallback(async () => {
    setLoading(true);

    try {
      const [types, status] = await Promise.all([
        fetchChecadorTypes(),
        fetchChecadorStatus(),
      ]);

      setChecadorTypes(types);
      setChecadorStatus(status);

      reset({ status: currentStatus, type: currentType });
    } finally {
      setLoading(false);
    }
  }, [reset, currentStatus, currentType]);

  useEffect(() => {
    handleFetchResources();
  }, [handleFetchResources]);

  const onSubmit: SubmitHandler<TInputs> = async (data) => {
    const res = await sendData(
      data.type,
      data.status,
      data.dateHour,
      data.minutesDifference
    );

    if (!res.success) {
      modalError(res.message);
      return;
    }

    onHide();
  };

  return (
    <>
      <ConditionalRender cond={loading}>
        <Loading message="Cargando..." />
      </ConditionalRender>

      <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onFormError)}>
        <fieldset disabled={isSubmitting || loading}>
          <FieldGroupFluid>
            <FieldSelect
              register={register("type", { required: "Este campo es requerido" })}
              options={checadorTypes.map((t) => ({
                label: t.replace(/_/g, " ").toUpperCase(),
                value: t,
              }))}
              label="Evento:"
              invalid={!!errors.type}
              feedBack={errors.type?.message}
            />

            <FieldSelect
              register={register("status", { required: "Este campo es requerido" })}
              options={checadorStatus.map((ev) => ({
                label: ev.replace(/_/g, " ").toUpperCase(),
                value: ev,
              }))}
              label="Status:"
              invalid={!!errors.status}
              feedBack={errors.status?.message}
            />

            <Entry
              type="datetime-local"
              label="Fecha y Hora"
              register={register("dateHour")}
            />

            <Entry
              label="Diferencia"
              type="number"
              register={register("minutesDifference")}
            />

            <FieldGroup.Stack>
              <Button type="submit">
                {isSubmitting ? (
                  <>
                    <Spinner size="sm" animation="border" />
                    <span>Modificando...</span>
                  </>
                ) : (
                  <span>Modificar</span>
                )}
              </Button>

              <Button type="reset" variant="secondary" onClick={onHide}>
                Cancelar
              </Button>
            </FieldGroup.Stack>
          </FieldGroupFluid>
        </fieldset>
      </Form>
    </>
  );
}

export default FormUpdateEvent;