import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadEnv } from "./lib/env.js";
import { logger } from "./lib/logger.js";

async function main(): Promise<void> {
  const env = loadEnv();

  await mongoose.connect(env.MONGO_URI);
  logger.info(`mongo connected to ${mongoose.connection.name}`);

  const app = createApp(env);
  app.listen(env.PORT, () => {
    logger.info(`listening on http://localhost:${env.PORT}`);
  });
}

main().catch((error: unknown) => {
  logger.error("the server could not start:");
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
