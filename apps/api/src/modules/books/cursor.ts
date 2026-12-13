import { z } from "zod";

const cursorPayloadSchema = z.object({
  u: z.string().datetime(),
  c: z.string().uuid(),
});

export interface BookCursor {
  updatedAt: Date;
  clientId: string;
}

export function encodeBookCursor(updatedAt: Date, clientId: string): string {
  return Buffer.from(JSON.stringify({ u: updatedAt.toISOString(), c: clientId }), "utf8").toString("base64url");
}

export function decodeBookCursor(raw: string): BookCursor | null {
  try {
    const json = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as unknown;
    const parsed = cursorPayloadSchema.safeParse(json);
    if (!parsed.success) return null;
    const updatedAt = new Date(parsed.data.u);
    if (Number.isNaN(updatedAt.getTime())) return null;
    return { updatedAt, clientId: parsed.data.c };
  } catch {
    return null;
  }
}
