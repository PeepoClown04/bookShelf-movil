import { z } from "zod";

const ENV_FILE_URL = new URL("../../.env", import.meta.url);

// Node no lee el .env por su cuenta: sin esto loadEnv() solo ve el entorno del
// proceso y la configuración del archivo queda ignorada en silencio.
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
  // Opcional a propósito: sin clave el servidor arranca y /isbn responde el
  // error de dominio de proveedor en vez de impedir el arranque.
  GOOGLE_BOOKS_API_KEY: z.string().min(1).optional(),
  GOOGLE_BOOKS_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),
  OPEN_LIBRARY_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
});

export type Env = z.infer<typeof envSchema>;

/** Lanza con las claves que fallan, en vez de fallar después como conexión rota. */
export function loadEnv(source?: NodeJS.ProcessEnv): Env {
  if (!source) {
    loadEnvFile();
    source = process.env;
  }

  const result = envSchema.safeParse(source);

  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${issues.join("\n")}`);
  }

  return result.data;
}
