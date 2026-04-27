import express from "express";

import { createRateLimiter } from "../middleware/rate-limiter.middleware";

export const createApp = () => {
  const app = express();
  const rateLimiter = createRateLimiter({
    algorithm: "fixed-window",
    limit: 100,
    windowMs: 60_000,
  });

  app.get("/health", (_request, response) => {
    response.status(200).json({
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use(rateLimiter);

  app.get("/", (_request, response) => {
    response.status(200).json({
      message: "High-performance rate limiter is running",
    });
  });

  return app;
};
