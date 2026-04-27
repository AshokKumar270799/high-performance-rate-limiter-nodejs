import type { NextFunction, Request, RequestHandler, Response } from "express";

import {
  getRateLimitStrategy,
  type RateLimitAlgorithm,
} from "../core/strategy-factory";

export type RateLimiterOptions = {
  algorithm: RateLimitAlgorithm;
  limit: number;
  windowMs: number;
  keyGenerator?: (request: Request) => string;
};

const defaultKeyGenerator = (request: Request) => {
  return request.ip || request.socket.remoteAddress || "anonymous";
};

const applyRateLimitHeaders = (
  response: Response,
  options: RateLimiterOptions,
  decision: {
    limit: number;
    remaining: number;
    resetAt: number;
    retryAfterMs: number;
  },
) => {
  response.setHeader("X-RateLimit-Limit", decision.limit.toString());
  response.setHeader("X-RateLimit-Remaining", decision.remaining.toString());
  response.setHeader("X-RateLimit-Reset", Math.ceil(decision.resetAt / 1000).toString());
  response.setHeader("X-RateLimit-Policy", `${options.limit};w=${Math.ceil(options.windowMs / 1000)}`);

  if (decision.retryAfterMs > 0) {
    response.setHeader("Retry-After", Math.ceil(decision.retryAfterMs / 1000).toString());
  }
};

export const createRateLimiter = (options: RateLimiterOptions): RequestHandler => {
  const strategy = getRateLimitStrategy(options.algorithm);
  const keyGenerator = options.keyGenerator ?? defaultKeyGenerator;

  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      const decision = await strategy.consume({
        identifier: keyGenerator(request),
        limit: options.limit,
        windowMs: options.windowMs,
      });

      applyRateLimitHeaders(response, options, decision);

      if (!decision.allowed) {
        response.status(429).json({
          error: "Too Many Requests",
          retryAfterMs: decision.retryAfterMs,
        });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
