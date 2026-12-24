const env = require("./config/env");

const express = require("express");
const cors = require("cors");
const prisma = require("./config/prisma");
const { redis, checkRedisHealth } = require("./config/redis");
const { logger, requestLogger } = require("./utils/logger");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const workspaceRoutes = require("./features/taskFlows/routes/workspaceRoutes");
const roleRoutes = require("./routes/roleRoute");
const invitationRoutes = require("./routes/invitationRoute");
const notificationRoutes = require("./routes/notificationRoute");

const holidayRoutes = require("./routes/holidayRoutes");
const onboardingRoutes = require("./routes/onboardingRoutes");
const offboardingRoutes = require("./routes/offboardingRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const auditLogRoutes = require("./routes/auditLogRoutes");

const app = express();

app.use(express.json());
app.use(requestLogger);

app.use(cors({
  origin: [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
  ],
}));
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

app.use("/api/auth", authRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/audit-logs", auditLogRoutes);

// Calendar & Holidays APIs
app.use("/api/admin/holidays", holidayRoutes);

// Onboarding routes (week 2 task)
app.use("/api/onboarding", onboardingRoutes);

// Offboarding routes (week 2 task)
app.use("/api/offboarding", offboardingRoutes);

// Leave requests, balances, approvals, and calendar
app.use("/api/leaves", leaveRoutes);

// Attendance clock-in, clock-out, and history
app.use("/api/attendance", attendanceRoutes);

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