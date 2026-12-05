require("dotenv").config();

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

module.exports = {
  port: numberFromEnv("PORT", 3000),
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  jwtSecret: process.env.JWT_SECRET || "development-only-change-me",
  admissionCapacity: numberFromEnv("ADMISSION_CAPACITY", 500),
  admissionTokenTtlSeconds: numberFromEnv("ADMISSION_TOKEN_TTL_SECONDS", 120),
  activeSessionTtlSeconds: numberFromEnv("ACTIVE_SESSION_TTL_SECONDS", 600),
  workerIntervalMs: numberFromEnv("WORKER_INTERVAL_MS", 1000),
  workerBatchLimit: numberFromEnv("WORKER_BATCH_LIMIT", 500),
  corsOrigin: process.env.CORS_ORIGIN || "*"
};
