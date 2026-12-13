import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadEnv } from "./lib/env.js";
import { logger } from "./lib/logger.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main(): Promise<void> {
  const env = loadEnv();

  mongoose.connection.on("error", (error: unknown) => {
    logger.error(`mongo error: ${error instanceof Error ? error.message : String(error)}`);
  });
  mongoose.connection.on("disconnected", () => {
    logger.error("mongo disconnected");
  });

  await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
  });
  logger.info(`mongo connected to ${mongoose.connection.name}`);

  const app = createApp(env);
  const server = app.listen(env.PORT, () => {
    logger.info(`listening on http://localhost:${env.PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`received ${signal}, shutting down`);

    const forceTimer = setTimeout(() => {
      logger.error("forced shutdown after timeout");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    server.close((closeError) => {
      if (closeError) {
        logger.error(`http close failed: ${closeError.message}`);
      }
      void mongoose
        .disconnect()
        .then(() => {
          clearTimeout(forceTimer);
          process.exit(closeError ? 1 : 0);
        })
        .catch((disconnectError: unknown) => {
          logger.error(
            `mongo disconnect failed: ${disconnectError instanceof Error ? disconnectError.message : String(disconnectError)}`,
          );
          clearTimeout(forceTimer);
          process.exit(1);
        });
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((error: unknown) => {
  logger.error("the server could not start:");
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
