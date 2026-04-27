import cluster from "node:cluster";

import "dotenv/config";

import { appConfig } from "./config/app-config";
import { createApp } from "./core/app";
import { connectRedis } from "./config/redis";

const startWorker = async () => {
  const app = createApp();

  await connectRedis();

  app.listen(appConfig.port, () => {
    console.log(`Worker ${process.pid} listening on port ${appConfig.port}`);
  });
};

const startCluster = () => {
  for (let workerIndex = 0; workerIndex < appConfig.runtime.workerCount; workerIndex += 1) {
    cluster.fork();
  }

  cluster.on("exit", () => {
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
  console.error("Failed to start service", error);
  process.exit(1);
});
