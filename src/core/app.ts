import express from "express";

export const createApp = () => {
  const app = express();

  app.get("/health", (_request, response) => {
    response.status(200).json({
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  return app;
};
