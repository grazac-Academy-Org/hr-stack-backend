const Redis = require("ioredis");
const env = require("./env");

const redis = new Redis(env.REDIS_URL || "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: 3,
  enableReadyCheck: false,
  retryStrategy: (times) => Math.min(times * 500, 5000),
});

let lastErrorMessage = "";

redis.on("ready", () => {
  lastErrorMessage = "";
  console.log("[Redis] Connected and ready on 127.0.0.1:6379");
});

redis.on("error", (err) => {
  if (err.message !== lastErrorMessage) {
    lastErrorMessage = err.message;
    console.error("[Redis] Connection error:", err.message);
  }
});

async function checkRedisHealth() {
  const pong = await redis.ping();
  return pong === "PONG";
}

module.exports = { redis, checkRedisHealth };