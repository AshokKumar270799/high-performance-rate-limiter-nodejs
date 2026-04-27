import { createClient } from "redis";

type AppRedisClient = ReturnType<typeof createClient>;

let redisClient: AppRedisClient | undefined;

const createRedisConnection = () => {
  const client = createClient({
    url: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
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
