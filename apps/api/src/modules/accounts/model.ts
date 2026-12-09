import { model, Schema, type InferSchemaType } from "mongoose";

/**
 * Cuenta anónima: no hay correo ni contraseña, el token es la credencial.
 *
 * El token en claro no se persiste nunca: si esta colección se filtra, no hay
 * credencial que reutilizar.
 */
const accountSchema = new Schema(
  {
    accountId: { type: String, required: true },
    tokenHash: { type: String, required: true },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false, collection: "accounts" },
);

// La identidad autenticable de la colección: dos cuentas no comparten hash.
accountSchema.index({ tokenHash: 1 }, { unique: true });

export type AccountDoc = InferSchemaType<typeof accountSchema>;

export const AccountModel = model("Account", accountSchema);
