import { FieldErrors, FieldValues } from "react-hook-form";

// Avisos cuando un formulario no se envía por errores de validación.
// Sin esto el botón "Guardar" parece no hacer nada: el campo en rojo puede quedar fuera de la vista.

type FlatError = { name: string; message: string };

// Convierte el árbol de errores de react-hook-form (address.street, contacts.0.name…) en una lista
const flattenErrors = (errors: object, prefix = ""): FlatError[] =>
  Object.entries(errors).flatMap(([key, value]) => {
    if (!value || typeof value !== "object") return [];
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof (value as { type?: unknown }).type === "string") {
      const message = (value as { message?: unknown }).message;
      return [{ name, message: typeof message === "string" ? message : "" }];
    }
    return flattenErrors(value, name);
  });

// Etiqueta que ve el usuario. Los campos del sistema usan la etiqueta como id (controlId).
const fieldLabel = (name: string): string => {
  const el = document.getElementsByName(name)[0];

  // Campos dentro de una tabla (por ejemplo contactos de emergencia): sección · columna (fila n)
  const cell = el?.closest("td");
  if (cell) {
    const column = cell.closest("table")?.querySelectorAll("thead th")[cell.cellIndex]?.textContent?.trim();
    const row = (cell.parentElement as HTMLTableRowElement).sectionRowIndex + 1;
    const section = cell.closest(".card")?.querySelector("h6")?.textContent?.trim();
    return [section, `${column || "Campo"} (fila ${row})`].filter(Boolean).join(" · ");
  }

  const label =
    (el?.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) ||
    el?.closest(".form-group, .mb-2, .mb-3, [class*='col']")?.querySelector("label")?.textContent ||
    "";
  return label.replace(/[:*]\s*$/, "").trim() || name;
};

export const formErrorsMessage = <T extends FieldValues>(errors: FieldErrors<T>, max = 8): string => {
  const list = flattenErrors(errors);
  if (!list.length) return "Revisa los campos marcados en rojo.";

  const lines = list
    .slice(0, max)
    .map(({ name, message }) => `• ${fieldLabel(name)}: ${message || "Este campo es requerido"}`);
  if (list.length > max) lines.push(`• …y ${list.length - max} más`);

  return `Revisa estos campos antes de guardar:\n${lines.join("\n")}`;
};

// Lleva la vista al primer campo con error (react-hook-form solo enfoca los que reciben ref)
export const scrollToFirstError = <T extends FieldValues>(errors: FieldErrors<T>) => {
  const first = flattenErrors(errors)[0];
  if (!first) return;
  document.getElementsByName(first.name)[0]?.scrollIntoView({ behavior: "smooth", block: "center" });
};
