import { createClient } from "redis";

import { appConfig } from "./app-config";

type AppRedisClient = ReturnType<typeof createClient>;

let redisClient: AppRedisClient | undefined;

const createRedisConnection = () => {
  const client = createClient({
    url: appConfig.redisUrl,
  });

  client.on("error", (error) => {
    console.error("Redis client error", error);
  });

  client.on("reconnecting", () => {
    console.warn("Redis client reconnecting");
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
  }

  return client;
};
