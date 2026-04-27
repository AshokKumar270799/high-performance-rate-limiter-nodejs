import { createClient } from "redis";

import { appConfig } from "./app-config";
import { logger } from "../utils/logger";

type AppRedisClient = ReturnType<typeof createClient>;

let redisClient: AppRedisClient | undefined;

const createRedisConnection = () => {
  const client = createClient({
    url: appConfig.redisUrl,
  });

  client.on("error", (error) => {
    logger.error("Redis client error", {
      error: error instanceof Error ? error.message : String(error),
    });
  });

  client.on("reconnecting", () => {
    logger.warn("Redis client reconnecting");
  });

  return client;
};

export const getRedisClient = () => {
  if (!redisClient) {
    redisClient = createRedisConnection();
  }

  return redisClient;
};

export const connectRedis = async () => {
  const client = getRedisClient();

  if (!client.isOpen) {
    await client.connect();
    logger.info("Redis client connected", {
      url: appConfig.redisUrl,
    });
  }

  return client;
};

export const disconnectRedis = async () => {
  if (redisClient?.isOpen) {
    await redisClient.quit();
    logger.info("Redis client disconnected");
  }
};
