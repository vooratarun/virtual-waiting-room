const redis = require("../redis");
const { eventKeys } = require("../lib/keys");
const { admissionCapacity, admissionTokenTtlSeconds } = require("../config");

const ADMIT_SCRIPT = `
  local queue = KEYS[1]
  local admitted = KEYS[2]
  local active = KEYS[3]

  local now = tonumber(ARGV[1])
  local capacity = tonumber(ARGV[2])
  local admitted_ttl_ms = tonumber(ARGV[3])
  local batch_limit = tonumber(ARGV[4])

  redis.call("ZREMRANGEBYSCORE", admitted, "-inf", now)
  redis.call("ZREMRANGEBYSCORE", active, "-inf", now)

  local occupied = redis.call("ZCARD", admitted) + redis.call("ZCARD", active)
  local available = capacity - occupied
  if available <= 0 then return {} end

  if available > batch_limit then available = batch_limit end
  local users = redis.call("ZRANGE", queue, 0, available - 1)
  local expiry = now + admitted_ttl_ms

  for _, user in ipairs(users) do
    redis.call("ZREM", queue, user)
    redis.call("ZADD", admitted, expiry, user)
  end

  return users
`;

async function admitBatch(eventId, batchLimit) {
  const keys = eventKeys(eventId);
  return redis.eval(
    ADMIT_SCRIPT,
    3,
    keys.queue,
    keys.admitted,
    keys.active,
    Date.now(),
    admissionCapacity,
    admissionTokenTtlSeconds * 1000,
    batchLimit
  );
}

module.exports = { admitBatch };
