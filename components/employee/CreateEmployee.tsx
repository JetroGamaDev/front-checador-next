"use client";

import { createEmployee } from "@/app/actions/employee-actions";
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
  Position,
} from "@/lib/definitions";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm, SubmitHandler, SubmitErrorHandler, useFieldArray, get } from "react-hook-form";
import {
  Button,
  Card,
  Col,
  Container,
  Form,
  Overlay,
  Row,
  Table,
} from "react-bootstrap";
import { useSession } from "next-auth/react";
import { TInputsEmployee } from "@/app/(auth)/app/employee/definition";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import SuccessOverlay from "../SuccessOverlay";
import ErrorOverlay from "../ErrorOverlay";
import { EntryNumber } from "../fields/EntryFieldNumber";
import DatePicker from "react-datepicker";
import moment from "moment";
import { formatCreatedAt, trimFormValues, notBlank, textLength, matches, mxPhone, adultBirthDate, latestAdultBirthDate } from "@/lib/helpers";
import { formErrorsMessage, scrollToFirstError } from "@/lib/formErrors";

type FeedbackState = "loading" | "success" | "error" | null;

type Props = {
  departments: Department[];
  branches: Branch[];
  employees: Employee[];
};

const DEFAULT_VALUES: TInputsEmployee = {
  name: "",
  lastName: "",
  emailPersonal: "",
  phonePersonal: "",
  idCheck: null,
  passwordCheck: null,
  entryOffice: "",
  entrySaturdayOffice: "08:30",
  exitSaturdayOffice: "14:00",
  exitLunch: "",
  entryLunch: "",
  exitOffice: "",
  idDepartment: null,
  branch: null,
  idPosition: null,
  gender: "MASCULINO",
  status: 1,
  phoneCompany: "",
  phoneExtCompany: 0,
  address: {
    street: "",
    country: "México",
    municipality: "",
    neighborhood: "",
    numberIn: "",
    numberOut: "",
    state: "",
    zipCode: "",
  },
  emailCompany: "",
  scheduleDescription: "",
  policies: "",
  group: "",
  homePhone: "",
  sons: null,
  daughters: null,
  birthDate: "",
  nationality: "",
  socialSecurityNumber: "",
  rfc: "",
  curp: "",
  // weight: null, // Aviso de privacidad: ya no se captura
  // height: null, // Aviso de privacidad: ya no se captura
  bloodType: "",
  // constitution: "", // Aviso de privacidad: ya no se captura
  healthStatus: "",
  education: "",
  skills: "",
  comments: "",
  emergencyContacts: [],
  keyAspelNOI: "",
  keyCONTPAQi: "",
  admissionDate: "",
  anniversaryLetter: "",
  visibleRecords: false,
  dischargeDate: null,
  dischargeReason: "",
  typeOfDischarge: "",
  role: [],
  dailyWage: 0,
  foodBaucher: {
    uiid: "",
    cardNumber: "",
  }
};

export default function CreateEmployeeComponent({
  departments,
  branches,
}: Props) {
  const {
    watch,
    reset,
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<TInputsEmployee>({
    defaultValues: DEFAULT_VALUES,
  });

  const { data: session } = useSession();
  const { modalConfirm, modalError } = useModals();
  const router = useRouter();
  const [showCalendar, setShowCalendar] = useState(false);
  const [showCalendarRelation, setShowCalendarRelation] = useState(false);


  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const {
    append: appContacts,
    fields: fieldsContacts,
    remove: removeContacts,
  } = useFieldArray({
    control,
    name: "emergencyContacts",
  });

  const [deps] = watch(["idDepartment.id"]);
  const [puestos, setPuestos] = useState<Position[]>([]);
  const { replace } = useFieldArray({ control, name: "emergencyContacts" });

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


  useEffect(() => {
    if (deps) {
      const positions: Position[] =
        departments.find((dep) => dep.id === deps)?.positions || [];
      setPuestos(positions);
    } else {
      setPuestos([]);
    }
  }, [deps, departments]);

  const handleBack = () => {
    setFeedback("loading");
    setFeedbackMsg("Cargando...");
    router.push("/app/employee");
  };

  const handleClear = () => {
    reset(DEFAULT_VALUES);
    replace([]); // fuerza que el array visual se vacíe también
  };

  //Alerta para antes de guardar 
  const onSubmit: SubmitHandler<TInputsEmployee> = async (data) => {
    modalConfirm("¿Seguro que quieres guardar el empleado?", async () => {
      try {
        setFeedback("loading");
        setFeedbackMsg("Guardando empleado...");

        const res = await createEmployee({ data });

        if (!res.success) {
          setFeedbackMsg(res.message || "No se pudo crear al empleado");
          setFeedback("error");
          return;
        }

        setFeedbackMsg(res.message || "Empleado creado correctamente");
        setFeedback("success");
        router.push("/app/employee");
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
      <ConditionalRender cond={feedback === "loading"}>
        <Loading message={feedbackMsg || "Actualizando..."} />
      </ConditionalRender>

      <ConditionalRender cond={feedback === "success"}>
        <SuccessOverlay
          message={feedbackMsg}
          onDone={() => {
            setFeedback(null);

          }}
        />
      </ConditionalRender>

      <ConditionalRender cond={feedback === "error"}>
        <ErrorOverlay
          message={feedbackMsg}
          onDone={() => setFeedback(null)}
        />
      </ConditionalRender>

      <Container className="justify-content-between" style={{ maxWidth: "1200px" }}>
        <Row className="m-2">
          <Col xs={12} md={12} lg={12}>
            <Form onSubmit={handleSubmit((values) => onSubmit(trimFormValues(values)), onError)}>
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 mb-4">
                {/* ENCABEZADO */}
                <div>
                  <h1 className="mb-1">Crear empleado</h1>
                  <p className="text-muted mb-0">
                    Registra la información personal, laboral y de contacto.
                  </p>
                </div>

                {/* BOTONES PRINCIPALES */}
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    variant="outline-secondary"
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleBack}
                  >
                    Cancelar
                  </Button>

                  <Button
                    variant="secondary"
                    type="button"
                    onClick={handleClear}
                    disabled={isSubmitting || !isDirty}
                  >
                    Limpiar
                  </Button>

                  <Button
                    type="submit"
                    className="bg-success border-success"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Guardando..." : "Guardar"}
                  </Button>
                </div>
              </div>

              <Card className="rounded-4 shadow-sm border">
                <Card.Body className="p-3 p-md-5">
                  <FormBook dKey="personalInfo">

                    {/* ================== INFORMACION PERSONAL ======================*/}
                    <FormPage title="Información personal" eventKey="personalInfo">
                      <div className="mb-4">
                        <h5 className="fw-semibold mt-3">Información personal</h5>
                        <p className="text-muted mb-1">
                          Captura los datos generales, domicilio y documentación del empleado.
                        </p>

                        <Card className="border rounded-4 mb-3">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-person text-primary" />
                              <h6 className="mb-0 fw-bold">Información personal</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={6}>
                                <Entry
                                  register={register("name", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 100) } })}
                                  maxLength={100}
                                  label="Nombre:"
                                  invalid={!!errors.name}
                                  feedBack={errors.name?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("lastName", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 100) } })}
                                  maxLength={100}
                                  label="Apellidos:"
                                  invalid={!!errors.lastName}
                                  feedBack={errors.lastName?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("emailPersonal")}
                                  label="Correo personal:"
                                  className="border"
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

                              <Col md={6}>
                                <Entry
                                  register={register("phonePersonal", { required: "Este campo es requerido", validate: { notBlank: notBlank(), phone: mxPhone } })}
                                  label="Celular:"
                                  invalid={!!errors.phonePersonal}
                                  feedBack={errors.phonePersonal?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("homePhone", { validate: mxPhone })}
                                  label="Teléfono fijo:"
                                  invalid={!!errors.homePhone}
                                  feedBack={errors.homePhone?.message}
                                  className="border text-uppercase"
                                />
                              </Col>
                            </Row>
                          </Card.Body>
                        </Card>

                        <Card className="border rounded-4 mb-3">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-geo-alt text-success" />
                              <h6 className="mb-0 fw-bold">Domicilio</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={12}>
                                <Entry
                                  register={register("address.street", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 200) } })}
                                  maxLength={200}
                                  label="Calle:"
                                  invalid={!!errors.address?.street}
                                  feedBack={errors.address?.street?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("address.numberOut", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(0, 20) } })}
                                  maxLength={20}
                                  label="No. Exterior:"
                                  invalid={!!errors.address?.numberOut}
                                  feedBack={errors.address?.numberOut?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("address.numberIn", { validate: textLength(0, 20) })}
                                  maxLength={20}
                                  invalid={!!errors.address?.numberIn}
                                  feedBack={errors.address?.numberIn?.message}
                                  label="No. Interior:"
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("address.neighborhood", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 100) } })}
                                  maxLength={100}
                                  label="Colonia:"
                                  invalid={!!errors.address?.neighborhood}
                                  feedBack={errors.address?.neighborhood?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("address.zipCode", { required: "Este campo es requerido", validate: { notBlank: notBlank(), format: matches(/^\d{4,10}$/, "El C.P. debe tener de 4 a 10 dígitos") } })}
                                  maxLength={10}
                                  label="C.P."
                                  invalid={!!errors.address?.zipCode}
                                  feedBack={errors.address?.zipCode?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("address.municipality", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 100) } })}
                                  maxLength={100}
                                  label="Municipio:"
                                  invalid={!!errors.address?.municipality}
                                  feedBack={errors.address?.municipality?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("address.state", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 100) } })}
                                  maxLength={100}
                                  label="Estado:"
                                  invalid={!!errors.address?.state}
                                  feedBack={errors.address?.state?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("address.country", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 100) } })}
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
                              <i className="bi bi-file-earmark-text text-warning" />
                              <h6 className="mb-0 fw-bold">Datos oficiales</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={6}>
                                <Entry
                                  register={register("nationality", { required: "Este campo es requerido", validate: { notBlank: notBlank(), length: textLength(2, 50) } })}
                                  maxLength={50}
                                  label="Nacionalidad:"
                                  invalid={!!errors.nationality}
                                  feedBack={errors.nationality?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("socialSecurityNumber", { required: "El NSS debe contener exactamente 11 dígitos", validate: { notBlank: notBlank("El NSS debe contener exactamente 11 dígitos"), format: matches(/^\d{11}$/, "El NSS debe tener exactamente 11 dígitos") } })}
                                  maxLength={11}
                                  label="NSS:"
                                  invalid={!!errors.socialSecurityNumber}
                                  feedBack={errors.socialSecurityNumber?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("rfc", { required: "Este campo es requerido", validate: notBlank() })}
                                  label="R.F.C."
                                  className="border text-uppercase"
                                  invalid={!!errors.rfc}
                                  feedBack={errors.rfc?.message}
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("curp", { required: "Este campo es requerido", validate: notBlank() })}
                                  label="CURP:"
                                  className="border text-uppercase"
                                  invalid={!!errors.curp}
                                  feedBack={errors.curp?.message}
                                />
                              </Col>
                            </Row>
                          </Card.Body>
                        </Card>

                        <Card className="border rounded-4 mb-3">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-heart-pulse text-danger" />
                              <h6 className="mb-0 fw-bold">Datos físicos y de salud</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={6}>
                                <FieldSelect
                                  options={[
                                    { value: "MASCULINO", label: "MASCULINO" },
                                    { value: "FEMENINO", label: "FEMENINO" },
                                  ]}
                                  label="Género:"
                                  register={register("gender", { required: "Este campo es requerido" })}
                                  invalid={!!errors.gender}
                                  feedBack={errors.gender?.message}
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("bloodType", { required: "Este campo es requerido", validate: notBlank() })}
                                  label="Grupo sanguíneo:"
                                  className="border text-uppercase"
                                  invalid={!!errors.bloodType}
                                  feedBack={errors.bloodType?.message}
                                />
                              </Col>

                              {/* Aviso de privacidad: ya no se captura
                              <Col md={6}>
                                <Entry register={register("weight", { setValueAs: (v) => (v === "" ? null : Number(v)) })} label="Peso:" className="border text-uppercase" />
                              </Col>

                              <Col md={6}>
                                <Entry register={register("height", { setValueAs: (v) => (v === "" ? null : Number(v)) })} label="Altura:" className="border text-uppercase" />
                              </Col>

                              <Col md={6}>
                                <Entry register={register("constitution")} label="Complexión:" className="border text-uppercase" />
                              </Col>
                              */}

                              <Col md={6}>
                                <Entry register={register("healthStatus", { validate: textLength(0, 200) })} maxLength={200} invalid={!!errors.healthStatus} feedBack={errors.healthStatus?.message} label="Estado de salud:" className="border text-uppercase" />
                              </Col>
                            </Row>
                          </Card.Body>
                        </Card>

                        <Card className="border rounded-4 mb-3">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-mortarboard text-info" />
                              <h6 className="mb-0 fw-bold">Formación y familia</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={12}>
                                <Entry register={register("education", { validate: textLength(0, 300) })} maxLength={300} invalid={!!errors.education} feedBack={errors.education?.message} label="Formación académica:" className="border text-uppercase" />
                              </Col>

                              <Col md={12}>
                                <Entry register={register("skills", { validate: textLength(0, 500) })} maxLength={500} invalid={!!errors.skills} feedBack={errors.skills?.message} label="Habilidades:" className="border text-uppercase" />
                              </Col>

                              <Col md={6}>
                                <Entry register={register("sons")} label="Hijos:" className="border text-uppercase" />
                              </Col>

                              <Col md={6}>
                                <Entry register={register("daughters")} label="Hijas:" className="border text-uppercase" />
                              </Col>
                            </Row>
                          </Card.Body>
                        </Card>

                        <Card className="border rounded-4">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-chat-square-text text-secondary" />
                              <h6 className="mb-0 fw-bold">Observaciones</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={12}>
                                <Form.Group>
                                  <Form.Label className="fw-semibold">Observaciones generales:</Form.Label>
                                  <Form.Control as="textarea" {...register("comments", { validate: textLength(0, 1000) })} maxLength={1000} rows={6} className="border text-uppercase" isInvalid={!!errors.comments} />
                                  <Form.Control.Feedback type="invalid">{errors.comments?.message}</Form.Control.Feedback>
                                </Form.Group>
                              </Col>
                            </Row>
                          </Card.Body>
                        </Card>
                      </div>
                    </FormPage>

                    {/* ============= INFORMACION LABORAL =============== */}
                    <FormPage title="Información laboral" eventKey="jobInfo">
                      <div className="mb-4">
                        <h5 className="fw-semibold mt-3">Información laboral</h5>
                        <p className="text-muted mb-1">
                          Captura los datos de oficina, puesto, horario y control interno.
                        </p>

                        <Card className="border rounded-4 mb-3">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-building text-primary" />
                              <h6 className="mb-0 fw-bold">Datos laborales</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={6}>
                                <Entry
                                  register={register("phoneCompany", { validate: mxPhone })}
                                  label="Teléfono de oficina:"
                                  invalid={!!errors.phoneCompany}
                                  feedBack={errors.phoneCompany?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("phoneExtCompany")}
                                  label="Extensión:"
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("emailCompany")}
                                  label="Correo empresarial:"
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <RelationField
                                  register={register("idDepartment.id", { required: "Este campo es requerido" })}
                                  options={departments.map((d) => ({
                                    id: d.id || 0,
                                    displayName: d.nameDepartment,
                                    name: d.nameDepartment,
                                  }))}
                                  label="Departamento:"
                                  control={control}
                                  callBackMode="id"
                                  className="text-uppercase"
                                  invalid={!!errors.idDepartment}
                                  feedBack={errors.idDepartment?.id?.message}
                                />
                              </Col>

                              <Col md={6}>
                                <RelationField
                                  options={puestos.map((p) => ({
                                    id: p.id || 0,
                                    displayName: p.namePosition,
                                    name: p.namePosition,
                                  }))}
                                  register={register("idPosition", { required: "Este campo es requerido" })}
                                  control={control}
                                  callBackMode="id"
                                  label="Puesto:"
                                  className="text-uppercase"
                                  invalid={!!errors.idPosition}
                                  feedBack={errors.idPosition?.message}
                                />
                              </Col>

                              {/* <Col md={6}>
        <RelationField
          register={register("idDepartment.idLeader")}
          options={employees.map((em) => ({
            id: em.id || 0,
            displayName: `${em.name} ${em.lastName}`,
            name: `${em.name} ${em.lastName}`,
          }))}
          control={control}
          callBackMode="id"
          label="Gerente:"
          className="text-uppercase"
        />
      </Col> */}

                              <Col md={6}>
                                <RelationField
                                  control={control}
                                  register={register("branch", { required: "Este campo es requerido" })}
                                  options={branches.map((b) => ({
                                    id: b.id || 0,
                                    displayName: b.name,
                                    name: b.name,
                                  }))}
                                  callBackMode="id"
                                  label="Sucursal"
                                  className="text-uppercase"
                                  invalid={!!errors.branch}
                                  feedBack={errors.branch?.message}
                                />
                              </Col>
                            </Row>
                          </Card.Body>
                        </Card>

                        <Card className="border rounded-4 mb-3">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-clock-history text-success" />
                              <h6 className="mb-0 fw-bold">Checador y horario</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={6}>
                                <Entry
                                  register={register("idCheck", { required: "El ID de check debe ser mayor a 0", validate: notBlank("El ID de check debe ser mayor a 0") })}
                                  label="ID Checador:"
                                  invalid={!!errors.idCheck}
                                  feedBack={errors.idCheck?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("passwordCheck", { required: "El password de check debe tener al menos 4 dígitos", validate: matches(/^[1-9]\d{3}$/, "La contraseña de checador debe tener 4 dígitos y no empezar con 0") })}
                                  maxLength={4}
                                  label="Contraseña de checador:"
                                  invalid={!!errors.passwordCheck}
                                  feedBack={errors.passwordCheck?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("entryOffice", { required: "Este campo es requerido" })}
                                  label="Hora Entrada:"
                                  type="time"
                                  invalid={!!errors.entryOffice}
                                  feedBack={errors.entryOffice?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("exitOffice", { required: "Este campo es requerido" })}
                                  label="Hora Salida:"
                                  type="time"
                                  invalid={!!errors.exitOffice}
                                  feedBack={errors.exitOffice?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("entryLunch", { required: "Este campo es requerido" })}
                                  label="Hora Entrada Comedor:"
                                  type="time"
                                  invalid={!!errors.entryLunch}
                                  feedBack={errors.entryLunch?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("exitLunch", { required: "Este campo es requerido" })}
                                  label="Hora Salida Comedor:"
                                  type="time"
                                  invalid={!!errors.exitLunch}
                                  feedBack={errors.exitLunch?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("entrySaturdayOffice", { required: "Este campo es requerido" })}
                                  label="Hora Entrada sabatina:"
                                  type="time"
                                  invalid={!!errors.entrySaturdayOffice}
                                  feedBack={errors.entrySaturdayOffice?.message}
                                  className="border"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("exitSaturdayOffice", { required: "Este campo es requerido" })}
                                  label="Hora Salida sabatina:"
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

                              {session?.user?.permissions.some(
                                (p) => p.text === "visualizar_salario"
                              ) && (
                                  <Col md={6}>
                                    <EntryNumber
                                      className="border"
                                      register={register("dailyWage", { required: "Este campo es requerido" })}
                                      label="Salario diario:"
                                      invalid={!!errors.dailyWage}
                                      feedBack={errors.dailyWage?.message}
                                      prefix="$"
                                    />
                                  </Col>
                                )}
                            </Row>
                          </Card.Body>
                        </Card>

                        <Card className="border rounded-4 mb-3">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-gear text-warning" />
                              <h6 className="mb-0 fw-bold">Administración</h6>
                            </div>

                            <Row className="g-3">
                              <Col md={6}>
                                <FieldSelect
                                  register={register("anniversaryLetter")}
                                  options={[
                                    { label: "Pendiente", value: "pending" },
                                    { label: "Entregada", value: "ENTREGADA" },
                                  ]}
                                  label="Carta de aniversario:"
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <FieldSelect
                                  register={register("status")}
                                  options={[
                                    { value: 1, label: "Activo" },
                                    { label: "Baja", value: 2 },
                                  ]}
                                  label="Status:"
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry register={register("keyCONTPAQi", { validate: textLength(0, 50) })} maxLength={50} invalid={!!errors.keyCONTPAQi} feedBack={errors.keyCONTPAQi?.message} label="keyCONTPAQi:" className="border text-uppercase" />
                              </Col>

                              <Col md={6}>
                                <Entry register={register("keyAspelNOI", { validate: textLength(0, 50) })} maxLength={50} invalid={!!errors.keyAspelNOI} feedBack={errors.keyAspelNOI?.message} label="keyAspelNOI:" className="border text-uppercase" />
                              </Col>

                              {/* <Col md={12}>
                                <Entry type="hidden" register={register("dischargeReason")} label="Motivo de la baja:" className="border text-uppercase" />
                              </Col> */}
                            </Row>
                          </Card.Body>
                        </Card>

                        <Card className="border rounded-4">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-credit-card text-info" />
                              <h6 className="mb-0 fw-bold">Vale de despensa</h6>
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
                      </div>
                    </FormPage>

                    {/* ============= INFORMACION DE CONTACTOS =============== */}
                    <FormPage title="Contactos" eventKey="contacts">
                      <div className="mb-4">
                        <h5 className="fw-semibold mt-3">Contactos de emergencia</h5>
                        <p className="text-muted mb-1">
                          Agrega los contactos relacionados al empleado.
                        </p>

                        <Card className="border rounded-4 mb-3">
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
                                      <i className="bi bi-trash"></i>
                                    </th>
                                  </tr>
                                </thead>

                                <tbody>
                                  {fieldsContacts.map((contact, index) => (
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
                                          {...register(
                                            `emergencyContacts.${index}.phone.internationalNumber`,
                                            { required: "Escribe el teléfono", validate: mxPhone }
                                          )}
                                          className="border-0 shadow-none"
                                          isInvalid={!!errors.emergencyContacts?.[index]?.phone}
                                          prefix="+52"
                                        />
                                        <Form.Control.Feedback type="invalid">{get(errors, `emergencyContacts.${index}.phone.internationalNumber`)?.message}</Form.Control.Feedback>
                                      </td>

                                      <td valign="middle" className="border-bottom text-center">
                                        <Button
                                          type="button"
                                          variant="link"
                                          onClick={() => removeContacts(index)}
                                        >
                                          <i className="bi bi-trash text-danger"></i>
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
                                          appContacts({
                                            name: "",
                                            kinship: "",
                                            phone: "",
                                          })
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
                      </div>
                    </FormPage>

                    {/* ============= INFORMACION DE INGRESOS Y BAJAS =============== */}
                    <FormPage title="Ingresos y bajas" eventKey="historical">
                      <div>
                        <h5 className="fw-semibold mt-3">Ingresos y bajas</h5>
                        <p className="text-muted mb-1">
                          Captura la información de relación laboral y baja.
                        </p>

                        <Card className="border rounded-4">
                          <Card.Body>
                            <div className="d-flex align-items-center gap-2 mb-4">
                              <i className="bi bi-calendar-x text-primary" />
                              <h6 className="mb-0 fw-bold">Relación laboral</h6>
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

                              {/* <Col md={6}>
                                <Entry
                                  register={register("dischargeDate")}
                                  label="Fin de relación:"
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  register={register("typeOfDischarge")}
                                  label="Tipo de baja:"
                                  className="border text-uppercase"
                                />
                              </Col>

                              <Col md={6}>
                                <Entry
                                  label="Motivo de baja:"
                                  register={register("dischargeReason")}
                                  as="textarea"
                                  rows={1}
                                  className="border text-uppercase"
                                />
                              </Col> */}
                            </Row>
                          </Card.Body>
                        </Card>
                      </div>
                    </FormPage>
                  </FormBook>
                </Card.Body>
              </Card>
            </Form>
          </Col>
        </Row>
      </Container>
    </>
  );
}