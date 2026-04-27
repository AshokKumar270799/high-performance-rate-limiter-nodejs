import "dotenv/config";

import { appConfig } from "./config/app-config";
import { createApp } from "./core/app";
import { connectRedis } from "./config/redis";

const startServer = async () => {
  const app = createApp();

  await connectRedis();

  app.listen(appConfig.port, () => {
    console.log(`Rate limiter service listening on port ${appConfig.port}`);
  });
};

startServer().catch((error) => {
  console.error("Failed to start service", error);
  process.exit(1);
});
