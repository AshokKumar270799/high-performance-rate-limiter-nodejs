import cluster from "node:cluster";
import type { Server } from "node:http";

import "dotenv/config";

import { appConfig } from "./config/app-config";
import { createApp } from "./core/app";
import { connectRedis, disconnectRedis } from "./config/redis";
import { logger } from "./utils/logger";

const startWorker = async () => {
  const app = createApp();

  await connectRedis();

  const server = app.listen(appConfig.port, () => {
    logger.info("Worker started", {
      pid: process.pid,
      port: appConfig.port,
    });
  });

  const shutdown = async (signal: string) => {
    logger.warn("Worker shutdown requested", {
      pid: process.pid,
      signal,
    });

    server.close(async () => {
      await disconnectRedis();
      process.exit(0);
    });
  };

  registerShutdownHandlers(server, shutdown);
};

const startCluster = () => {
  for (let workerIndex = 0; workerIndex < appConfig.runtime.workerCount; workerIndex += 1) {
    cluster.fork();
  }

  logger.info("Primary process bootstrapped cluster", {
    pid: process.pid,
    workers: appConfig.runtime.workerCount,
  });

  cluster.on("exit", (worker, code, signal) => {
    logger.warn("Worker exited, respawning replacement", {
      workerPid: worker.process.pid,
      code,
      signal,
    });
    cluster.fork();
  });
};

const registerShutdownHandlers = (
  server: Server,
  shutdown: (signal: string) => Promise<void>,
) => {
  const createHandler = (signal: string) => {
    let isShuttingDown = false;

    return async () => {
      if (isShuttingDown) {
        return;
      }

      isShuttingDown = true;
      await shutdown(signal);
    };
  };

  const sigintHandler = createHandler("SIGINT");
  const sigtermHandler = createHandler("SIGTERM");

  process.on("SIGINT", sigintHandler);
  process.on("SIGTERM", sigtermHandler);
  server.on("close", () => {
    process.off("SIGINT", sigintHandler);
    process.off("SIGTERM", sigtermHandler);
  });
};

const bootstrap = async () => {
  if (appConfig.runtime.enableCluster && cluster.isPrimary) {
    startCluster();
    return;
  }

  await startWorker();
};

bootstrap().catch((error) => {
  logger.error("Failed to start service", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
