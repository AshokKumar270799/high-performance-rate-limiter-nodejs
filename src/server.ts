import { createApp } from "./core/app";
import { connectRedis } from "./config/redis";

const DEFAULT_PORT = 3000;

const startServer = async () => {
  const port = Number(process.env.PORT ?? DEFAULT_PORT);
  const app = createApp();

  await connectRedis();

  app.listen(port, () => {
    console.log(`Rate limiter service listening on port ${port}`);
  });
};

startServer().catch((error) => {
  console.error("Failed to start service", error);
  process.exit(1);
});
