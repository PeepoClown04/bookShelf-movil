import { model, Schema, type InferSchemaType } from "mongoose";

const accountSchema = new Schema(
  {
    accountId: { type: String, required: true },
    tokenHash: { type: String, required: true },
    createdAt: { type: Date, required: true },
    deletedAt: { type: Date, default: null },
  },
  { versionKey: false, collection: "accounts" },
);

accountSchema.index({ tokenHash: 1 }, { unique: true });
accountSchema.index({ accountId: 1 }, { unique: true });

export type AccountDoc = InferSchemaType<typeof accountSchema>;

export const AccountModel = model("Account", accountSchema);
