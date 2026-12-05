const crypto = require("crypto");
const redis = require("../redis");
const { eventKeys } = require("../lib/keys");
const { activeSessionTtlSeconds } = require("../config");

const CLAIM_SCRIPT = `
  local admitted = KEYS[1]
  local active = KEYS[2]
  local user = ARGV[1]
  local now = tonumber(ARGV[2])
  local expiry = tonumber(ARGV[3])
  local session_id = ARGV[4]

  redis.call("ZREMRANGEBYSCORE", admitted, "-inf", now)
  redis.call("ZREMRANGEBYSCORE", active, "-inf", now)

  if redis.call("ZSCORE", active, user) then
    return {2, redis.call("HGET", active .. ":sessions", user) or ""}
  end

  if not redis.call("ZSCORE", admitted, user) then
    return {0, ""}
  end

  redis.call("ZREM", admitted, user)
  redis.call("ZADD", active, expiry, user)
  redis.call("HSET", active .. ":sessions", user, session_id)
  return {1, session_id}
`;

const HEARTBEAT_SCRIPT = `
  local active = KEYS[1]
  local user = ARGV[1]
  local now = tonumber(ARGV[2])
  local expiry = tonumber(ARGV[3])
  local session_id = ARGV[4]

  redis.call("ZREMRANGEBYSCORE", active, "-inf", now)
  if not redis.call("ZSCORE", active, user) then return 0 end

  local stored = redis.call("HGET", active .. ":sessions", user)
  if stored ~= session_id then return 0 end

  redis.call("ZADD", active, expiry, user)
  return 1
`;

const RELEASE_SCRIPT = `
  local active = KEYS[1]
  local user = ARGV[1]
  local session_id = ARGV[2]

  local stored = redis.call("HGET", active .. ":sessions", user)
  if stored ~= session_id then return 0 end

  redis.call("ZREM", active, user)
  redis.call("HDEL", active .. ":sessions", user)
  return 1
`;

async function claimSlot(eventId, userId) {
  const keys = eventKeys(eventId);
  const sessionId = crypto.randomUUID();
  const result = await redis.eval(
    CLAIM_SCRIPT, 2, keys.admitted, keys.active,
    userId, Date.now(),
    Date.now() + activeSessionTtlSeconds * 1000,
    sessionId
  );

  if (Number(result[0]) === 0) return null;
  return { sessionId: result[1] || sessionId, alreadyActive: Number(result[0]) === 2 };
}

async function heartbeat(eventId, userId, sessionId) {
  const keys = eventKeys(eventId);
  return Number(await redis.eval(
    HEARTBEAT_SCRIPT, 1, `${keys.active}`,
    userId, Date.now(),
    Date.now() + activeSessionTtlSeconds * 1000,
    sessionId
  )) === 1;
}

async function releaseSlot(eventId, userId, sessionId) {
  const keys = eventKeys(eventId);
  return Number(await redis.eval(
    RELEASE_SCRIPT, 1, keys.active,
    userId, sessionId
  )) === 1;
}

async function isActiveSession(eventId, userId, sessionId) {
  const keys = eventKeys(eventId);
  const [score, storedSessionId] = await Promise.all([
    redis.zscore(keys.active, userId),
    redis.hget(`${keys.active}:sessions`, userId)
  ]);
  return score !== null && storedSessionId === sessionId && Number(score) > Date.now();
}

module.exports = { claimSlot, heartbeat, releaseSlot, isActiveSession };
