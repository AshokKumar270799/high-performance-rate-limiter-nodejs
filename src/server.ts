import cluster from "node:cluster";

import "dotenv/config";

import { appConfig } from "./config/app-config";
import { createApp } from "./core/app";
import { connectRedis } from "./config/redis";
import { logger } from "./utils/logger";

const startWorker = async () => {
  const app = createApp();

  await connectRedis();

  app.listen(appConfig.port, () => {
    logger.info("Worker started", {
      pid: process.pid,
      port: appConfig.port,
    });
  });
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
