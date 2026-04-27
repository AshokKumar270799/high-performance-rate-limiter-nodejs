import { availableParallelism } from "node:os";

import type { RateLimitAlgorithm } from "../core/strategy-factory";

const SUPPORTED_ALGORITHMS: RateLimitAlgorithm[] = [
  "fixed-window",
  "sliding-window",
  "token-bucket",
];

const parseNumber = (value: string | undefined, fallback: number) => {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return fallback;
  }

  return parsedValue;
};

const parseAlgorithm = (value: string | undefined): RateLimitAlgorithm => {
  if (value && SUPPORTED_ALGORITHMS.includes(value as RateLimitAlgorithm)) {
    return value as RateLimitAlgorithm;
  }

  return "fixed-window";
};

export const appConfig = {
  port: parseNumber(process.env.PORT, 3000),
  redisUrl: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  rateLimit: {
    algorithm: parseAlgorithm(process.env.RATE_LIMIT_STRATEGY),
    limit: parseNumber(process.env.RATE_LIMIT_LIMIT, 100),
    windowMs: parseNumber(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  },
  runtime: {
    enableCluster: process.env.ENABLE_CLUSTER !== "false",
    workerCount: parseNumber(process.env.WORKER_COUNT, availableParallelism()),
  },
};
