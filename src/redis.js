const Redis = require("ioredis");
const { redisUrl } = require("./config");

const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false
});

redis.on("error", (error) => {
  console.error("[redis]", error.message);
});

module.exports = redis;
