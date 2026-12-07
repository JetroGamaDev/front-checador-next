"use client";

import ConditionalRender from "@/components/ConditionalRender";
import Loading from "@/components/LoadingSpinner";
import { Entry, FieldSelect, RelationField } from "@/components/fields";
import {
  FormBook,
  FormPage,
} from "@/components/templates/FormView";
import { useModals } from "@/context/ModalContext";
import {
  Branch,
  Department,
  Employee,
  ModalBasicProps,
  Position,
} from "@/lib/definitions";

import { formatDate } from "date-fns";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Col, Form, Overlay, Row, Table } from "react-bootstrap";
import {
  SubmitErrorHandler,
  SubmitHandler,
  useFieldArray,
  useForm,
  get,
} from "react-hook-form";
import { TInputsEmployee } from "../../definition";
import { useRouter } from "next/navigation";
import { updateEmploye } from "@/app/actions/employee-actions";
import SuccessOverlay from "@/components/SuccessOverlay";
import ErrorOverlay from "@/components/ErrorOverlay";
import DatePicker from "react-datepicker";
import moment from "moment";
import { formatCreatedAt, trimFormValues, notBlank, textLength, matches, mxPhone, adultBirthDate, latestAdultBirthDate } from "@/lib/helpers";
import { formErrorsMessage, scrollToFirstError } from "@/lib/formErrors";

type FeedbackState = "loading" | "success" | "error" | null;

type ModalAction = {
  id: number;
  employee?: Employee | null;
  departments?: Department[];
  branches?: Branch[];
  employees?: Employee[];
};

function formatEmployeeValues(employee?: Employee | null): TInputsEmployee {
  return {
    name: employee?.name || "",
    lastName: employee?.lastName || "",
    emailPersonal: employee?.emailPersonal || "",
    phonePersonal: employee?.phonePersonal?.internationalNumber || "",
    idCheck: Number(employee?.idCheck) || 0,
    passwordCheck: Number(employee?.passwordCheck) || 0,
    entryOffice: employee?.scheduleOffice?.entry || "",
    entrySaturdayOffice: employee?.scheduleSaturday?.entry || "",
    exitOffice: employee?.scheduleOffice?.exit || "",
    exitSaturdayOffice: employee?.scheduleSaturday?.exit || "",
    exitLunch: employee?.scheduleLunch?.exit || "",
    entryLunch: employee?.scheduleLunch?.entry || "",
    idDepartment: employee?.department || null,
    branch: employee?.branch?.id || null,
    idPosition: employee?.position?.id || null,
    gender: employee?.gender || "MASCULINO",
    status: employee?.status || 1,
    phoneCompany: employee?.phoneCompany?.internationalNumber || "",
    phoneExtCompany: employee?.phoneExtCompany || 0,
    address: {
      street: employee?.address?.street || "",
      country: employee?.address?.country || "México",
      municipality: employee?.address?.municipality || "",
      neighborhood: employee?.address?.neighborhood || "",
      numberIn: employee?.address?.numberIn || "",
      numberOut: employee?.address?.numberOut || "",
      state: employee?.address?.state || "",
      zipCode: String(employee?.address?.zipCode || ""),
    },
    emailCompany: employee?.emailCompany || "",
    scheduleDescription: employee?.scheduleDescription || "",
    policies: employee?.policies || "",
    group: employee?.group || "",
    homePhone: employee?.homePhone?.internationalNumber || "",
    sons: employee?.sons || 0,
    daughters: employee?.daughters || 0,
    birthDate: employee?.birthDate
      ? formatDate(employee.birthDate, "yyyy-MM-dd")
      : "",
    nationality: employee?.nationality || "",
    socialSecurityNumber: employee?.socialSecurityNumber || "",
    rfc: employee?.rfc || "",
    curp: employee?.curp || "",
    // weight: employee?.weight || null, // Aviso de privacidad: ya no se captura
    // height: employee?.height || null, // Aviso de privacidad: ya no se captura
    bloodType: employee?.bloodType || "",
    // constitution: employee?.constitution || "", // Aviso de privacidad: ya no se captura
    healthStatus: employee?.healthStatus || "",
    education: employee?.education || "",
    skills: employee?.skills || "",
    comments: employee?.comments || "",
    emergencyContacts: employee?.emergencyContacts || [],
    keyAspelNOI: employee?.keyAspelNOI || "",
    keyCONTPAQi: employee?.keyCONTPAQi || "",
    admissionDate: employee?.admissionDate
      ? formatDate(employee.admissionDate, "yyyy-MM-dd")
      : "",
    anniversaryLetter: employee?.anniversaryLetter || "",
    visibleRecords: employee?.visibleRecords || false,
    dischargeDate: employee?.dischargeDate
      ? formatDate(employee.dischargeDate, "yyyy-MM-dd")
      : null,
    dischargeReason: employee?.dischargeReason || "",
    typeOfDischarge: employee?.typeOfDischarge || "",
    role: employee?.role || [],
    dailyWage: employee?.dailyWage || 0,
    foodBaucher: employee?.foodBaucher ?? {
      uiid: "",
      cardNumber: "",
    },
  };
}

export default function FormUpdateEmployee({
  onHide,
  id,
  employee,
  departments = [],
  branches = [],
}: ModalBasicProps & ModalAction) {
  const {
    reset,
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TInputsEmployee>({
    defaultValues: formatEmployeeValues(employee),
  });

  const { modalError, modalConfirm } = useModals();
  const [loading, setLoading] = useState(false);
  const [puestos, setPuestos] = useState<Position[]>([]);
  const router = useRouter();
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showCalendarRelation, setShowCalendarRelation] = useState(false);
  const [showCalendarEndRelation, setShowCalendarEndRelation] = useState(false);

  const {
    append: appendContact,
    fields: contactFields,
    remove: removeContact,
  } = useFieldArray({
    control,
    name: "emergencyContacts",
  });

  const departmentId = watch("idDepartment.id");

  useEffect(() => {
    setLoading(true);
    try {
      reset(formatEmployeeValues(employee));
    } catch {
      modalError("No se pudo cargar la información del empleado");
    } finally {
      setLoading(false);
    }
  }, [employee, reset, modalError]);

  useEffect(() => {
    if (!departmentId) {
      setPuestos([]);
      return;
    }

    const positions =
      departments.find((dep) => dep.id === departmentId)?.positions || [];
    setPuestos(positions);
  }, [departmentId, departments]);

  // const managerOptions = useMemo(
  //   () =>
  //     employees.map((em) => ({
  //       id: em.id || 0,
  //       displayName: `${em.name.toUpperCase()} ${em.lastName.toUpperCase()}`,
  //       name: `${em.name.toUpperCase} ${em.lastName.toUpperCase}`,
  //     })),
  //   [employees]
  // );


  const branchOptions = useMemo(
    () =>
      branches.map((b) => ({
        id: b.id || 0,
        displayName: `${b.name.toUpperCase()}`,
        name: `${b.name.toUpperCase()}`,
      })),
    [branches]
  );

  const departmentOptions = useMemo(
    () =>
      departments.map((d) => ({
        id: d.id || 0,
        displayName: `${d.nameDepartment.toUpperCase()}`,
        name: `${d.nameDepartment.toUpperCase()}`,
      })),
    [departments]
  );

  const positionOptions = useMemo(
    () =>
      puestos.map((p) => ({
        id: p.id || 0,
        displayName: `${p.namePosition.toUpperCase()}`,
        name: `${p.namePosition.toUpperCase()}`,
      })),
    [puestos]
  );

  //Calendario nacimiento
  const dateButtonRef = useRef(null);
  // La fecha se elige con el calendario (no hay input): se registra aquí para que tenga su validación
  useEffect(() => {
    register("birthDate", { validate: adultBirthDate() });
  }, [register]);
  const dateError = errors.birthDate?.message ?? "";
  const maxBirthDate = moment(latestAdultBirthDate(), "YYYY-MM-DD").toDate();

  const selectedDate = watch("birthDate");
  const parsedDate = selectedDate
    ? moment(selectedDate, "YYYY-MM-DD").toDate()
    : null;

  const handleDateChange = (date: Date | null) => {
    setValue("birthDate", date ? moment(date).format("YYYY-MM-DD") : "", { shouldDirty: true, shouldValidate: true });
  };

  //Calendario inicio de relacion
  const [dateErrorRelation] = useState("");
  const dateButtonRefRelation = useRef(null);

  const selectedDateRelation = watch("admissionDate");
  const parsedDateRelation = selectedDateRelation
    ? moment(selectedDateRelation, "YYYY-MM-DD").toDate()
    : null;

  const handleDateChangeRelation = (date: Date | null) => {
    setValue("admissionDate", date ? moment(date).format("YYYY-MM-DD") : "", { shouldDirty: true });
  };

  //Calendario fin de relacion
  const [dateErrorEndRelation] = useState("");
  const dateButtonRefEndRelation = useRef(null);

  const selectedDateEndRelation = watch("dischargeDate");
  const parsedDateEndRelation = selectedDateEndRelation
    ? moment(selectedDateEndRelation, "YYYY-MM-DD").toDate()
    : null;

  const handleDateChangeEndRelation = (date: Date | null) => {
    setValue("dischargeDate", date ? moment(date).format("YYYY-MM-DD") : "", { shouldDirty: true });
  };


  const onSubmit: SubmitHandler<TInputsEmployee> = async (data) => {
    modalConfirm("¿Seguro que quieres guardar el usuario?", async () => {
      try {
        setFeedback("loading");
        setFeedbackMsg("Actualizando empleado...");

        const res = await updateEmploye({ data, id });

        if (!res.success) {
          setFeedbackMsg(res.message || "No se pudo actualizar el empleado");
          setFeedback("error");
          return;
        }

        setFeedbackMsg(res.message || "Empleado actualizado correctamente");
        setFeedback("success");
        router.refresh();
      } catch {
        setFeedbackMsg("Error inesperado, intenta de nuevo");
        setFeedback("error");
      }
    });
  };

  // Si algo no pasa la validación, se dice qué y se lleva la vista al primer campo con error
  const onError: SubmitErrorHandler<TInputsEmployee> = (formErrors) => {
    scrollToFirstError(formErrors);
    modalError(formErrorsMessage(formErrors));
  };

  return (
    <>
      <ConditionalRender cond={loading || isSubmitting}>
        <Loading message={isSubmitting ? "Guardando..." : "Cargando..."} />
      </ConditionalRender>

      <ConditionalRender cond={feedback === "loading"}>
        <Loading message={feedbackMsg || "Guardando..."} />
      </ConditionalRender>

      <ConditionalRender cond={feedback === "success"}>
        <SuccessOverlay
          message={feedbackMsg}
          onDone={() => {
            setFeedback(null);
            onHide();
          }}
        />
      </ConditionalRender>

      <ConditionalRender cond={feedback === "error"}>
        <ErrorOverlay
          message={feedbackMsg}
          onDone={() => setFeedback(null)}
        />
      </ConditionalRender>

      <div className="p-2 mt-4">
        <div className="d-flex align-items-center justify-content-between mb-4">
          <div>
            <h4 className="mb-1 fw-bold">Empleado</h4>
            <p className="text-muted mb-0">
              Administra la información personal, laboral y de contacto del empleado.
            </p>
          </div>

          <span className="badge rounded-pill px-3 py-2 fw-semibold bg-info-subtle text-info-emphasis border border-info-subtle">
            Editar
          </span>
        </div>

        <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onError)}>
          <fieldset disabled={loading || isSubmitting}>
            <FormBook dKey="personalInfo">

              {/* =============== Información Personal ===================*/}
              <FormPage title="Información Personal" eventKey="personalInfo">

                <Card className="border rounded-4 mb-3 mt-1">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-person text-primary" />
                      <h6 className="mb-0 fw-bold">Datos generales</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Entry
                          register={register("name", { required: "Nombre requerido", validate: { notBlank: notBlank("Nombre requerido"), length: textLength(2, 100) } })}
                          maxLength={100}
                          label="Nombre:"
                          invalid={!!errors.name}
                          feedBack={errors.name?.message}
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("lastName", { required: "Apellidos requeridos", validate: { notBlank: notBlank("Apellidos requeridos"), length: textLength(2, 100) } })}
                          maxLength={100}
                          label="Apellidos:"
                          invalid={!!errors.lastName}
                          feedBack={errors.lastName?.message}
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("nationality", { required: "Nacionalidad requerida", validate: { notBlank: notBlank("Nacionalidad requerida"), length: textLength(2, 50) } })}
                          maxLength={50}
                          label="Nacionalidad:"
                          invalid={!!errors.nationality}
                          feedBack={errors.nationality?.message}
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={6}>
                        <FieldSelect
                          register={register("gender", { required: "Género requerido" })}
                          options={[
                            { value: "MASCULINO", label: "MASCULINO" },
                            { value: "FEMENINO", label: "FEMENINO" },
                          ]}
                          label="Género:"
                          invalid={!!errors.gender}
                          feedBack={errors.gender?.message}
                          className="border text-uppercase"
                        />
                      </Col>

                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="fw-semibold">Nacimiento:</Form.Label>
                        </Form.Group>

                        <Button
                          ref={dateButtonRef}
                          name="birthDate"
                          style={{ height: "35px" }}
                          variant="outline-secondary"
                          className={`w-100 d-flex align-items-center justify-content-between text-uppercase ${dateError ? "border-danger text-danger" : ""}`}
                          onClick={() => setShowCalendar((s) => !s)}
                        >
                          <span>{selectedDate ? formatCreatedAt(selectedDate) : "Selecciona una fecha"}</span>
                          <i className="bi bi-calendar3" />
                        </Button>

                        <ConditionalRender cond={!!dateError}>
                          <small className="text-danger d-block mt-1">{dateError}</small>
                        </ConditionalRender>

                        <Overlay
                          target={dateButtonRef.current}
                          show={showCalendar}
                          placement="bottom-start"
                          rootClose
                          container={() => document.body}
                          onHide={() => setShowCalendar(false)}
                        >
                          {({ ref, style }) => (
                            <div
                              ref={ref}
                              style={style}
                              className="date-multi-popover shadow-lg rounded-4 overflow-hidden bg-light text-capitalize"
                            >
                              <DatePicker
                                inline
                                selected={parsedDate}
                                maxDate={maxBirthDate}
                                openToDate={parsedDate ?? maxBirthDate}
                                onChange={handleDateChange}
                                shouldCloseOnSelect={false}
                                disabledKeyboardNavigation
                                monthsShown={1}
                                locale="es"
                                showMonthDropdown
                                showYearDropdown
                                dropdownMode="select"
                                yearDropdownItemNumber={10}
                                scrollableYearDropdown
                              />
                              <Col xs={12}>
                                <Button variant="primary" className="w-100" onClick={() => setShowCalendar(false)}>
                                  Aplicar
                                </Button>
                              </Col>
                            </div>
                          )}
                        </Overlay>
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-telephone text-success" />
                      <h6 className="mb-0 fw-bold">Contacto</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Entry
                          register={register("emailPersonal")}
                          label="Correo personal:"
                          invalid={!!errors.emailPersonal}
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("phonePersonal", { required: "Celular requerido", validate: { notBlank: notBlank("Celular requerido"), phone: mxPhone } })}
                          label="Celular:"
                          invalid={!!errors.phonePersonal}
                          feedBack={errors.phonePersonal?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("homePhone", { validate: mxPhone })}
                          label="Teléfono fijo:"
                          invalid={!!errors.homePhone}
                          feedBack={errors.homePhone?.message}
                          className="border"
                        />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-house text-warning" />
                      <h6 className="mb-0 fw-bold">Domicilio</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={8}>
                        <Entry
                          register={register("address.street", { required: "Calle requerida", validate: { notBlank: notBlank("Calle requerida"), length: textLength(2, 200) } })}
                          maxLength={200}
                          label="Calle:"
                          invalid={!!errors.address?.street}
                          feedBack={errors.address?.street?.message}
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={4}>
                        <Entry
                          register={register("address.numberOut", { required: "No. exterior requerido", validate: { notBlank: notBlank("No. exterior requerido"), length: textLength(0, 20) } })}
                          maxLength={20}
                          label="No. Exterior:"
                          invalid={!!errors.address?.numberOut}
                          feedBack={errors.address?.numberOut?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={4}>
                        <Entry
                          register={register("address.numberIn", { validate: textLength(0, 20) })}
                          maxLength={20}
                          invalid={!!errors.address?.numberIn}
                          feedBack={errors.address?.numberIn?.message}
                          label="No. Interior:"
                          className="border"
                        />
                      </Col>
                      <Col md={4}>
                        <Entry
                          register={register("address.neighborhood", { required: "Colonia requerida", validate: { notBlank: notBlank("Colonia requerida"), length: textLength(2, 100) } })}
                          maxLength={100}
                          label="Colonia:"
                          invalid={!!errors.address?.neighborhood}
                          feedBack={errors.address?.neighborhood?.message}
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={4}>
                        <Entry
                          register={register("address.zipCode", { required: "C.P. requerido", validate: { notBlank: notBlank("C.P. requerido"), format: matches(/^\d{4,10}$/, "El C.P. debe tener de 4 a 10 dígitos") } })}
                          maxLength={10}
                          label="C.P.:"
                          invalid={!!errors.address?.zipCode}
                          feedBack={errors.address?.zipCode?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("address.municipality", { validate: textLength(2, 100) })}
                          maxLength={100}
                          invalid={!!errors.address?.municipality}
                          feedBack={errors.address?.municipality?.message}
                          label="Municipio:"
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("address.state", { required: "Estado requerido", validate: { notBlank: notBlank("Estado requerido"), length: textLength(2, 100) } })}
                          maxLength={100}
                          label="Estado:"
                          invalid={!!errors.address?.state}
                          feedBack={errors.address?.state?.message}
                          className="border text-uppercase"
                        />
                      </Col>
                      <Col md={12}>
                        <Entry
                          register={register("address.country", { required: "País requerido", validate: { notBlank: notBlank("País requerido"), length: textLength(2, 100) } })}
                          maxLength={100}
                          label="País:"
                          invalid={!!errors.address?.country}
                          feedBack={errors.address?.country?.message}
                          className="border text-uppercase"
                        />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-card-checklist text-info" />
                      <h6 className="mb-0 fw-bold">Identificación</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Entry
                          register={register("socialSecurityNumber", { required: "NSS requerido", validate: { notBlank: notBlank("NSS requerido"), format: matches(/^\d{11}$/, "El NSS debe tener exactamente 11 dígitos") } })}
                          maxLength={11}
                          label="NSS:"
                          invalid={!!errors.socialSecurityNumber}
                          feedBack={errors.socialSecurityNumber?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={3}>
                        <Entry
                          register={register("rfc", { required: "RFC requerido", validate: notBlank("RFC requerido") })}
                          label="R.F.C.:"
                          invalid={!!errors.rfc}
                          feedBack={errors.rfc?.message}
                          className="text-uppercase border"
                        />
                      </Col>
                      <Col md={3}>
                        <Entry
                          register={register("curp", { required: "CURP requerido", validate: notBlank("CURP requerido") })}
                          label="CURP:"
                          invalid={!!errors.curp}
                          feedBack={errors.curp?.message}
                          className="text-uppercase border"
                        />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-heart-pulse text-danger" />
                      <h6 className="mb-0 fw-bold">Salud y complementarios</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={4}>
                        <Entry register={register("bloodType")} label="Grupo sanguíneo:" className="border text-uppercase" />
                      </Col>
                      {/* Aviso de privacidad: ya no se captura
                      <Col md={4}>
                        <Entry register={register("weight")} label="Peso:" className="border" />
                      </Col>
                      <Col md={4}>
                        <Entry register={register("height")} label="Altura:" className="border" />
                      </Col>
                      <Col md={6}>
                        <Entry register={register("constitution")} label="Complexión:" className="border text-uppercase" />
                      </Col>
                      */}
                      <Col md={6}>
                        <Entry register={register("healthStatus", { validate: textLength(0, 200) })} maxLength={200} invalid={!!errors.healthStatus} feedBack={errors.healthStatus?.message} label="Estado de salud:" className="border text-uppercase" />
                      </Col>
                      <Col md={6}>
                        <Entry register={register("education", { validate: textLength(0, 300) })} maxLength={300} invalid={!!errors.education} feedBack={errors.education?.message} label="Formación académica:" className="border text-uppercase" />
                      </Col>
                      <Col md={6}>
                        <Entry register={register("skills", { validate: textLength(0, 500) })} maxLength={500} invalid={!!errors.skills} feedBack={errors.skills?.message} label="Habilidades:" className="border text-uppercase" />
                      </Col>
                      <Col md={6}>
                        <Entry register={register("sons")} label="Hijos:" className="border" />
                      </Col>
                      <Col md={6}>
                        <Entry register={register("daughters")} label="Hijas:" className="border" />
                      </Col>
                      <Col xs={12}>
                        <Form.Group>
                          <Form.Label className="fw-semibold">Observaciones generales:</Form.Label>
                          <Form.Control
                            as="textarea"
                            rows={5}
                            className="border text-uppercase"
                            {...register("comments", { validate: textLength(0, 1000) })}
                            maxLength={1000}
                            isInvalid={!!errors.comments}
                          />
                          <Form.Control.Feedback type="invalid">{errors.comments?.message}</Form.Control.Feedback>
                        </Form.Group>
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>
              </FormPage>

              {/* =============== Información Laboral ===================*/}
              <FormPage title="Información Laboral" eventKey="jobInfo">

                <Card className="border rounded-4 mb-3 mt-1">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-diagram-3 text-primary" />
                      <h6 className="mb-0 fw-bold">Puesto y organización</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <RelationField
                          register={register("idDepartment.id", { required: "Departamento requerido" })}
                          options={departmentOptions}
                          label="Departamento:"
                          control={control}
                          callBackMode="id"
                          invalid={!!errors.idDepartment}
                          feedBack={errors.idDepartment?.id?.message}
                          className="text-uppercase"
                        />
                      </Col>
                      <Col md={6}>
                        <RelationField
                          register={register("idPosition", { required: "Puesto requerido" })}
                          options={positionOptions}
                          label="Puesto:"
                          control={control}
                          callBackMode="id"
                          invalid={!!errors.idPosition}
                          feedBack={errors.idPosition?.message}
                          className="text-uppercase"
                        />
                      </Col>
                      {/* <Col md={6}>
                        <RelationField
                          register={register("idDepartment.idLeader")}
                          options={managerOptions}
                          label="Líder:"
                          control={control}
                          callBackMode="id"
                          className="text-uppercase"
                        />
                      </Col> */}
                      <Col md={6}>
                        <RelationField
                          register={register("branch", { required: "Sucursal requerida" })}
                          options={branchOptions}
                          label="Sucursal:"
                          control={control}
                          callBackMode="id"
                          invalid={!!errors.branch}
                          feedBack={errors.branch?.message}
                          className="text-uppercase"
                        />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-envelope text-success" />
                      <h6 className="mb-0 fw-bold">Contacto de oficina</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={4}>
                        <Entry register={register("phoneCompany", { validate: mxPhone })} label="Teléfono de oficina:" invalid={!!errors.phoneCompany} feedBack={errors.phoneCompany?.message} className="border" />
                      </Col>
                      <Col md={4}>
                        <Entry register={register("phoneExtCompany")} label="Extensión:" className="border" />
                      </Col>
                      <Col md={4}>
                        <Entry register={register("emailCompany")} label="Correo empresarial:" className="border" />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-fingerprint text-warning" />
                      <h6 className="mb-0 fw-bold">Checador</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Entry
                          register={register("idCheck", { required: "ID checador requerido", validate: notBlank("ID checador requerido") })}
                          label="ID Checador:"
                          invalid={!!errors.idCheck}
                          feedBack={errors.idCheck?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("passwordCheck", {
                            required: "Contraseña requerida",
                            // 0 = empleado sin contraseña capturada (así llega del back): no bloquea editar sus otros datos
                            validate: (v) => Number(v) === 0
                              || matches(/^[1-9]\d{3}$/, "La contraseña de checador debe tener 4 dígitos y no empezar con 0")(v),
                          })}
                          maxLength={4}
                          label="Contraseña de checador:"
                          invalid={!!errors.passwordCheck}
                          feedBack={errors.passwordCheck?.message}
                          className="border"
                        />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-clock text-info" />
                      <h6 className="mb-0 fw-bold">Horario</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Entry
                          register={register("entryOffice", { required: "Entrada requerida" })}
                          label="Hora Entrada:"
                          type="time"
                          invalid={!!errors.entryOffice}
                          feedBack={errors.entryOffice?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("exitOffice", { required: "Salida requerida" })}
                          label="Hora Salida:"
                          type="time"
                          invalid={!!errors.exitOffice}
                          feedBack={errors.exitOffice?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("entryLunch", { required: "Entrada comedor requerida" })}
                          label="Hora Entrada Comedor:"
                          type="time"
                          invalid={!!errors.entryLunch}
                          feedBack={errors.entryLunch?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("exitLunch", { required: "Salida comedor requerida" })}
                          label="Hora Salida Comedor:"
                          type="time"
                          invalid={!!errors.exitLunch}
                          feedBack={errors.exitLunch?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("entrySaturdayOffice", { required: "Entrada sabatina requerida" })}
                          label="Hora Entrada Sabatina:"
                          type="time"
                          invalid={!!errors.entrySaturdayOffice}
                          feedBack={errors.entrySaturdayOffice?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <Entry
                          register={register("exitSaturdayOffice", { required: "Salida sabatina requerida" })}
                          label="Hora Salida Sabatina:"
                          type="time"
                          invalid={!!errors.exitSaturdayOffice}
                          feedBack={errors.exitSaturdayOffice?.message}
                          className="border"
                        />
                      </Col>
                      <Col md={12}>
                        <Entry
                          register={register("scheduleDescription", { validate: textLength(0, 500) })}
                          maxLength={500}
                          invalid={!!errors.scheduleDescription}
                          feedBack={errors.scheduleDescription?.message}
                          label="Descripción del horario:"
                          className="border"
                        />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4 mb-3">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-cash-coin text-danger" />
                      <h6 className="mb-0 fw-bold">Nómina y status</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Entry register={register("dailyWage")} label="Salario diario:" className="border" />
                      </Col>
                      <Col md={6}>
                        <FieldSelect
                          register={register("status")}
                          options={[
                            { value: 1, label: "ACTIVO" },
                            { value: 2, label: "BAJA" },
                          ]}
                          label="Status:"
                          className="border"
                        />
                      </Col>
                      <Col md={6}>
                        <FieldSelect
                          register={register("anniversaryLetter")}
                          options={[
                            { label: "PENDIENTE", value: "pending" },
                            { label: "ENTREGADA", value: "ENTREGADA" },
                          ]}
                          label="Carta de aniversario:"
                          className="border"
                        />
                      </Col>
                      {/* <Col md={6}>
                        <Entry register={register("dischargeReason")} label="Motivo de la baja:" className="border" />
                      </Col> */}
                      <Col md={6}>
                        <Entry register={register("keyCONTPAQi", { validate: textLength(0, 50) })} maxLength={50} invalid={!!errors.keyCONTPAQi} feedBack={errors.keyCONTPAQi?.message} label="keyCONTPAQi:" className="border" />
                      </Col>
                      <Col md={6}>
                        <Entry register={register("keyAspelNOI", { validate: textLength(0, 50) })} maxLength={50} invalid={!!errors.keyAspelNOI} feedBack={errors.keyAspelNOI?.message} label="keyAspelNOI:" className="border" />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>

                <Card className="border rounded-4">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-credit-card-2-front text-secondary" />
                      <h6 className="mb-0 fw-bold">Vales de despensa</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Entry register={register("foodBaucher.uiid")} label="UIID:" className="border" />
                      </Col>
                      <Col md={6}>
                        <Entry register={register("foodBaucher.cardNumber")} label="Número de tarjeta:" className="border" />
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>
              </FormPage>

              {/* =============== Contactos ===================*/}
              <FormPage title="Contactos" eventKey="contacts">

                <Card className="border rounded-4 mb-3 mt-1">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-person-lines-fill text-danger" />
                      <h6 className="mb-0 fw-bold">Contactos de emergencia</h6>
                    </div>

                    <div className="border rounded-2 overflow-hidden">
                      <Table size="sm" borderless hover responsive className="mb-0">
                        <thead>
                          <tr className="border-bottom table-active">
                            <th className="border-end">Nombre</th>
                            <th className="border-end">Parentesco</th>
                            <th className="border-end">Contacto</th>
                            <th className="border-end text-center">
                              <i className="bi bi-trash" />
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {contactFields.map((contact, index) => (
                            <tr key={contact.id}>
                              <td valign="middle" className="border-bottom">
                                <Form.Control
                                  {...register(`emergencyContacts.${index}.name`, {
                                    required: "Escribe el nombre del contacto",
                                    validate: { notBlank: notBlank("Escribe el nombre del contacto"), length: textLength(2, 100) },
                                  })}
                                  maxLength={100}
                                  className="border-0 shadow-none text-uppercase"
                                  isInvalid={!!errors.emergencyContacts?.[index]?.name}
                                />
                                <Form.Control.Feedback type="invalid">{errors.emergencyContacts?.[index]?.name?.message}</Form.Control.Feedback>
                              </td>

                              <td valign="middle" className="border-bottom">
                                <Form.Control
                                  {...register(`emergencyContacts.${index}.kinship`, {
                                    required: "Escribe el parentesco",
                                    validate: { notBlank: notBlank("Escribe el parentesco"), length: textLength(2, 50) },
                                  })}
                                  maxLength={50}
                                  className="border-0 shadow-none text-uppercase"
                                  isInvalid={!!errors.emergencyContacts?.[index]?.kinship}
                                />
                                <Form.Control.Feedback type="invalid">{errors.emergencyContacts?.[index]?.kinship?.message}</Form.Control.Feedback>
                              </td>

                              <td valign="middle" className="border-bottom">
                                <Form.Control
                                  {...register(`emergencyContacts.${index}.phone.internationalNumber`, { required: "Escribe el teléfono", validate: mxPhone })}
                                  className="border-0 shadow-none"
                                  isInvalid={!!errors.emergencyContacts?.[index]?.phone}
                                />
                                <Form.Control.Feedback type="invalid">{get(errors, `emergencyContacts.${index}.phone.internationalNumber`)?.message}</Form.Control.Feedback>
                              </td>

                              <td valign="middle" className="border-bottom text-center">
                                <Button
                                  type="button"
                                  variant="link"
                                  onClick={() => removeContact(index)}
                                >
                                  <i className="bi bi-trash text-danger" />
                                </Button>
                              </td>
                            </tr>
                          ))}

                          <tr>
                            <td colSpan={4}>
                              <Button
                                type="button"
                                variant="link"
                                onClick={() =>
                                  appendContact({
                                    name: "",
                                    kinship: "",
                                    phone: { internationalNumber: "" },
                                  } as never)
                                }
                              >
                                <i className="bi bi-plus-lg me-1" />
                                Agregar
                              </Button>
                            </td>
                          </tr>
                        </tbody>
                      </Table>
                    </div>
                  </Card.Body>
                </Card>
              </FormPage>

              {/* =============== Ingresos y Bajas ===================*/}
              <FormPage title="Ingresos y Bajas" eventKey="historical">
                <Card className="border rounded-4 mt-1">
                  <Card.Body>
                    <div className="d-flex align-items-center gap-2 mb-4">
                      <i className="bi bi-calendar-range text-warning" />
                      <h6 className="mb-0 fw-bold">Historial laboral</h6>
                    </div>

                    <Row className="g-3">
                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="fw-semibold">Inicio de relación:</Form.Label>
                        </Form.Group>

                        <Button
                          ref={dateButtonRefRelation}
                          style={{ height: "35px" }}
                          variant="outline-secondary"
                          className={`w-100 d-flex align-items-center justify-content-between text-uppercase ${dateErrorRelation ? "border-danger text-danger" : ""}`}
                          onClick={() => setShowCalendarRelation((s) => !s)}
                        >
                          <span>{selectedDateRelation ? formatCreatedAt(selectedDateRelation) : "Selecciona una fecha"}</span>
                          <i className="bi bi-calendar3" />
                        </Button>

                        <ConditionalRender cond={!dateErrorRelation}>
                          <small className="text-danger d-block mt-1">{dateErrorRelation}</small>
                        </ConditionalRender>

                        <Overlay
                          target={dateButtonRefRelation.current}
                          show={showCalendarRelation}
                          placement="bottom-start"
                          rootClose
                          container={() => document.body}
                          onHide={() => setShowCalendarRelation(false)}
                        >
                          {({ ref, style }) => (
                            <div
                              ref={ref}
                              style={style}
                              className="date-multi-popover shadow-lg rounded-4 overflow-hidden bg-light text-capitalize"
                            >
                              <DatePicker
                                inline
                                selected={parsedDateRelation}
                                onChange={handleDateChangeRelation}
                                shouldCloseOnSelect={false}
                                disabledKeyboardNavigation
                                monthsShown={1}
                                locale="es"
                                showMonthDropdown
                                showYearDropdown
                                dropdownMode="select"
                                yearDropdownItemNumber={10}
                                scrollableYearDropdown
                              />
                              <Col xs={12}>
                                <Button variant="primary" className="w-100" onClick={() => setShowCalendarRelation(false)}>
                                  Aplicar
                                </Button>
                              </Col>
                            </div>
                          )}
                        </Overlay>
                      </Col>

                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="fw-semibold">Fin de relación:</Form.Label>
                        </Form.Group>

                        <Button
                          ref={dateButtonRefEndRelation}
                          style={{ height: "35px" }}
                          variant="outline-secondary"
                          className={`w-100 d-flex align-items-center justify-content-between text-uppercase ${dateErrorEndRelation ? "border-danger text-danger" : ""}`}
                          onClick={() => setShowCalendarEndRelation((s) => !s)}
                        >
                          <span>{selectedDateEndRelation ? formatCreatedAt(selectedDateEndRelation) : "Selecciona una fecha"}</span>
                          <i className="bi bi-calendar3" />
                        </Button>

                        <ConditionalRender cond={!dateErrorEndRelation}>
                          <small className="text-danger d-block mt-1">{dateErrorEndRelation}</small>
                        </ConditionalRender>

                        <Overlay
                          target={dateButtonRefEndRelation.current}
                          show={showCalendarEndRelation}
                          placement="bottom-start"
                          rootClose
                          container={() => document.body}
                          onHide={() => setShowCalendarEndRelation(false)}
                        >
                          {({ ref, style }) => (
                            <div
                              ref={ref}
                              style={style}
                              className="date-multi-popover shadow-lg rounded-4 overflow-hidden bg-light text-capitalize"
                            >
                              <DatePicker
                                inline
                                selected={parsedDateEndRelation}
                                onChange={handleDateChangeEndRelation}
                                shouldCloseOnSelect={false}
                                disabledKeyboardNavigation
                                monthsShown={1}
                                locale="es"
                                showMonthDropdown
                                showYearDropdown
                                dropdownMode="select"
                                yearDropdownItemNumber={10}
                                scrollableYearDropdown
                              />
                              <Col xs={12}>
                                <Button variant="primary" className="w-100" onClick={() => setShowCalendarEndRelation(false)}>
                                  Aplicar
                                </Button>
                              </Col>
                            </div>
                          )}
                        </Overlay>
                      </Col>

                      <Col md={12}>
                        <Entry register={register("typeOfDischarge")} label="Tipo de baja:" className="border text-uppercase" />
                      </Col>
                      <Col xs={12}>
                        <Form.Group>
                          <Form.Label className="fw-semibold">Motivo / detalle de baja:</Form.Label>
                          <Form.Control
                            as="textarea"
                            rows={4}
                            className="border text-uppercase"
                            {...register("dischargeReason")}
                          />
                        </Form.Group>
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>
              </FormPage>
            </FormBook>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={onHide}
                disabled={loading || isSubmitting}
              >
                Cancelar
              </Button>

              <Button type="submit" variant="success" disabled={loading || isSubmitting}>
                {isSubmitting ? "Actualizando..." : "Actualizar"}
              </Button>
            </div>

          </fieldset>
        </Form>
      </div>
    </>
  )
}