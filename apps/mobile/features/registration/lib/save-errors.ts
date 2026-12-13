import { BookCommandError } from "@/lib/offline/api-catalog.js";
import { REASON_ISBN_EXISTS, reasonFor } from "@/lib/api-reasons";

export type SaveFailure =
  | { kind: "storage" }
  | { kind: "invalid-draft" }
  | { kind: "duplicate" }
  | { kind: "rejected"; message: string };

export function saveFailureFrom(error: unknown): SaveFailure {
  if (error instanceof BookCommandError) {
    if (error.apiCode === "ISBN_EXISTS") return { kind: "duplicate" };
    const message = reasonFor(error.apiCode);
    if (message !== null) return { kind: "rejected", message };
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
    case "rejected":
      return failure.message;
  }
}
