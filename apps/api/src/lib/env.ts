import { z } from "zod";

const ENV_FILE_URL = new URL("../../.env", import.meta.url);

function loadEnvFile(): void {
  try {
    process.loadEnvFile(ENV_FILE_URL);
  } catch (error) {
    // Ausente en producción, donde las variables las inyecta la plataforma. Un
    // archivo ilegible o mal formado sí es un fallo de configuración y se propaga.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  GOOGLE_BOOKS_API_KEY: z.string().min(1).optional(),
  GOOGLE_BOOKS_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),
  OPEN_LIBRARY_TIMEOUT_MS: z.coerce.number().int().positive().default(8_000),
  ISBN_RESOLUTION_DEADLINE_MS: z.coerce.number().int().positive().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
});

export type Env = z.infer<typeof envSchema>;

/** Claves en blanco del `.env` (p. ej. `PORT=`) cuentan como ausentes para respetar defaults. */
function stripEmpty(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const cleaned: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(source)) {
    cleaned[key] = typeof value === "string" && value.trim() === "" ? undefined : value;
  }
  return cleaned;
}

export function loadEnv(source?: NodeJS.ProcessEnv): Env {
  if (!source) {
    loadEnvFile();
    source = process.env;
  }

  const result = envSchema.safeParse(stripEmpty(source));

  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${issues.join("\n")}`);
  }

  return result.data;
}
