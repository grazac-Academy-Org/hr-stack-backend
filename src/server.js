const env = require("./config/env");

const express = require("express");
const cors = require("cors");
const prisma = require("./config/prisma");
const { redis, checkRedisHealth } = require("./config/redis");
const { logger, requestLogger } = require("./utils/logger");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");
const authRoutes = require("./routes/authRoutes");

const app = express();

app.use(express.json());
app.use(requestLogger);

app.use(cors({
  origin: [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
  ],
}));

// Root status route
app.get("/", (_req, res) => {
  res.status(200).json({
    message: "HRStack Backend API is running",
  });
});

// Infrastructure health check (PostgreSQL + Redis)
app.get("/health", async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const redisConnected = await checkRedisHealth();

    res.status(200).json({
      success: true,
      service: "hrstack-backend",
      dependencies: {
        postgres: "connected",
        redis: redisConnected ? "connected" : "degraded",
      },
    });
  } catch (error) {
    next(error);
  }
});

// Baseline authentication routes (PR #3)
app.use("/api/auth", authRoutes);

// 404 & centralized JSON error handling (must remain last)
app.use(notFoundHandler);
app.use(errorHandler);

let server;

async function startServer() {
  try {
    await prisma.$connect();
    logger.info("Database connected successfully");

    server = app.listen(env.PORT, () => {
      logger.info(`Server is running on port ${env.PORT}`);
    });
  } catch (error) {
    logger.error("Database connection failed", { error: error.message });
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info(`${signal} received, shutting down gracefully`);
  if (server) {
    server.close(async () => {
      await Promise.allSettled([redis.quit(), prisma.$disconnect()]);
      process.exit(0);
    });
  } else {
    await Promise.allSettled([redis.quit(), prisma.$disconnect()]);
    process.exit(0);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer();