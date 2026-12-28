import moment from "moment-timezone";

export const hourClock = (date: Date = new Date()): string => {
  return moment(date).tz("America/Mexico_City").format("hh:mm A");
};

export const formatDatelocal = (
  date: Date | string | number | null
): string | null => {
  if (!date || date === "") return null;
  const d = new Date(date);
  const formatted = d.toLocaleDateString("es-MX", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
};

// Convierte una cadena base64 en un Blob (archivo binario)
export function base64ToBlob(base64Data: string, contentType = "image/png") {
  const byteCharacters = atob(base64Data.split(",")[1]);
  const byteArrays = [];

  for (let offset = 0; offset < byteCharacters.length; offset += 512) {
    const slice = byteCharacters.slice(offset, offset + 512);
    const byteNumbers = new Array(slice.length);
    for (let i = 0; i < slice.length; i++) {
      byteNumbers[i] = slice.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    byteArrays.push(byteArray);
  }

  return new Blob(byteArrays, { type: contentType });
}
//Esta funcion sirve para recibir horas en formato 24 ej: 18:00 y regresa en AM o PM
export function formatScheduleTime(value?: string) {
  const m = moment(String(value), "HH:mm", true);
  return m.isValid() ? m.format("hh:mm A") : "—";
};

//Esta funcion sirve para recibir fechas y horas en formato ISO, ej: 2026-07-20T17:50:52.120Z y regresa en AM o PM

export function formatCreatedAtOnlyHours(value?: string) {
  const m = moment.utc(value).tz("America/Mexico_City");
  return m.isValid() ? m.format("hh:mm A") : "—";
};

export function formatDateHours(value?: string) {
  const m = moment.utc(value).tz("America/Mexico_City");
  return m.isValid() ? m.format("DD-MM-YYYY hh:mm A") : "—";
};

// Momento real en Ciudad de México con hora de 24 h: DD/MM/YYYY HH:mm (formatos oficiales)
export function formatDateTimeMx(value?: string | null) {
  if (!value) return "—";
  const m = moment.utc(value).tz("America/Mexico_City");
  return m.isValid() ? m.format("DD/MM/YYYY HH:mm") : "—";
}

// Días de calendario (inputs de fecha, periodos, vacaciones, vencimientos): se muestran tal cual, sin cambiar de zona
export function formatCreatedAt(value?: string) {
  const m = moment.utc(value);
  return m.isValid() ? m.format("DD/MM/YYYY") : "—";
}

// Momentos reales guardados en UTC (registro de falta, createdAt, checadas, firmas): día en Ciudad de México
export function formatDateMx(value?: string) {
  const m = moment.utc(value).tz("America/Mexico_City");
  return m.isValid() ? m.format("DD/MM/YYYY") : "—";
}

// ¿La fecha cae en el día de hoy en Ciudad de México? (= isSame(currentDate, "day") del backend).
// Sirve p. ej. para los registros del checador: solo los de hoy se pueden modificar.
export function isTodayMx(value?: string | Date | null, now: Date = new Date()) {
  if (!value) return false;
  const m = moment.utc(value).tz("America/Mexico_City");
  return m.isValid() && m.isSame(moment(now).tz("America/Mexico_City"), "day");
}

// Fechas sin repetidos, de la más antigua a la más reciente, como DD/MM/YYYY en Ciudad de México.
// P. ej. los días de una penalización (dateOfAbsence): el backend los guarda a medianoche de México.
export function uniqueDatesMx(values?: (string | Date)[] | null): string[] {
  const dates = (values ?? [])
    .map((v) => moment.utc(v))
    .filter((m) => m.isValid())
    .sort((a, b) => a.valueOf() - b.valueOf());
  return [...new Set(dates.map((m) => m.tz("America/Mexico_City").format("DD/MM/YYYY")))];
}

export function formatParse(value?: string) {
  if (!value) return "—";

  const m = moment.tz(value, "DD/MM/YYYY HH:mm", "America/Mexico_City");
  return m.isValid() ? m.format("DD/MM/YYYY") : "—";
}
export function formatParseHours(value?: string) {
  if (!value) return "—";

  const m = moment.tz(value, "HH:mm", "America/Mexico_City");
  return m.isValid() ? m.format("hh:mm A") : "—";
}

// Hora de una fecha que el back manda como texto "DD/MM/YYYY HH:mm" (createdAt de usuarios).
export function formatParseTime(value?: string) {
  if (!value) return "—";
  const m = moment.tz(value, "DD/MM/YYYY HH:mm", true, "America/Mexico_City");
  return m.isValid() ? m.format("hh:mm A") : "—";
}

// Quita los espacios al inicio y al final de todos los textos de un formulario
// antes de mandarlo a la API. Recorre objetos y listas anidadas; no toca archivos,
// fechas ni números. Las contraseñas se dejan intactas porque un espacio puede ser
// parte de la contraseña real.
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

const trimValue = (value: unknown, key?: string): unknown => {
  if (typeof value === "string") {
    return key && /password/i.test(key) ? value : value.trim();
  }
  if (Array.isArray(value)) return value.map((item) => trimValue(item));
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, trimValue(v, k)]));
  }
  return value;
};

export const trimFormValues = <T>(data: T): T => trimValue(data) as T;

// Regla para campos de texto obligatorios: "required" deja pasar un campo lleno solo de espacios,
// que al recortarse llega vacío al back. Se usa junto a "required", con el mismo mensaje.
export const notBlank = (message = "Este campo es requerido") => (value: unknown) =>
  typeof value !== "string" || value.trim() !== "" || message;

// Reglas que replican las validaciones del back (Joi) para avisar antes de enviar.
// Revisan el valor ya recortado, que es como se manda (ver trimFormValues).
// Un campo vacío lo cubren required/notBlank, así que aquí se deja pasar.
const asText = (value: unknown): string | null => {
  // Un input con valueAsNumber vacío vale NaN: se trata como vacío
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : null;
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  return null;
};

export const textLength = (min: number, max: number) => (value: unknown) => {
  const text = asText(value);
  if (text === null) return true;
  if (text.length < min) return `Debe tener al menos ${min} caracteres`;
  if (text.length > max) return `No puede tener más de ${max} caracteres`;
  return true;
};

// Igual que el back: nombres de sucursal, departamento, puesto y usuario
export const ONLY_LETTERS = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/;

export const onlyLetters = (value: unknown) => {
  const text = asText(value);
  return text === null || ONLY_LETTERS.test(text) || "Solo se permiten letras y espacios";
};

export const matches = (regex: RegExp, message: string) => (value: unknown) => {
  const text = asText(value);
  return text === null || regex.test(text) || message;
};

// Misma regla que el back al crear un usuario (la contraseña no se recorta)
export const USER_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;

export const userPassword = (value: unknown) => {
  if (typeof value !== "string" || value === "") return true;
  if (value.length < 8) return "La contraseña debe tener al menos 8 caracteres";
  if (value.length > 128) return "La contraseña no puede tener más de 128 caracteres";
  return USER_PASSWORD.test(value)
    || "La contraseña debe tener mayúscula, minúscula, número y un símbolo (@ $ ! % * ? &)";
};

// Misma revisión que sanitizePhoneNumber (lib/sinitizePhone.ts), que corre al guardar:
// 10 dígitos, o con lada de país (52, 1 o 521). Así se avisa antes de enviar.
export const mxPhone = (value: unknown) => {
  const text = asText(value);
  if (text === null) return true;
  const digits = text.replace(/\D/g, "");
  const valid =
    digits.length === 10 ||
    (digits.length === 12 && digits.startsWith("52")) ||
    (digits.length === 11 && digits.startsWith("1")) ||
    (digits.length === 13 && digits.startsWith("521"));
  return valid || "El teléfono debe tener 10 dígitos";
};

// Fecha de nacimiento (día de calendario "YYYY-MM-DD"): el empleado debe tener al menos 18 años.
// Se compara contra hoy en la zona del negocio para no correr el día.
export const MIN_EMPLOYEE_AGE = 18;

export const latestAdultBirthDate = (): string =>
  moment.tz("America/Mexico_City").subtract(MIN_EMPLOYEE_AGE, "years").format("YYYY-MM-DD");

// required: false deja pasar el campo vacío (por ejemplo, empleados viejos sin fecha al editar)
export const adultBirthDate = (required = true) => (value: unknown) => {
  if (typeof value !== "string" || value === "") {
    return required ? "La fecha de nacimiento es requerida" : true;
  }
  if (!moment(value, "YYYY-MM-DD", true).isValid()) return "La fecha de nacimiento no es válida";
  return value <= latestAdultBirthDate() || `El empleado debe tener al menos ${MIN_EMPLOYEE_AGE} años`;
};
