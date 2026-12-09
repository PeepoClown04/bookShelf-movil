import { BookCommandError } from "@/features/catalog/lib/api-catalog.js";
import { REASON_ISBN_EXISTS } from "@/lib/api-reasons";

/**
 * Por qué no se pudo guardar. Un código, no un texto: la pantalla decide cómo
 * se dice, y el mismo motivo sirve para el aviso y para la accesibilidad.
 */
export type SaveFailure =
  | { kind: "storage" }
  | { kind: "invalid-draft" }
  | { kind: "duplicate" };

/** El mismo motivo sirve para el aviso y para el lector: aquí se traduce el error del API. */
export function saveFailureFrom(error: unknown): SaveFailure {
  if (error instanceof BookCommandError && error.apiCode === "ISBN_EXISTS") {
    return { kind: "duplicate" };
  }
  return { kind: "storage" };
}

export function describeSaveFailure(failure: SaveFailure): string {
  switch (failure.kind) {
    case "storage":
      return "No pudimos guardar el libro. Revisa tu conexión e intenta de nuevo.";
    case "invalid-draft":
      return "Revisa los datos del libro.";
    case "duplicate":
      return REASON_ISBN_EXISTS;
  }
}
