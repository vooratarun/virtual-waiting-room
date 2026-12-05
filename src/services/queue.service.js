const redis = require("../redis");
const { eventKeys } = require("../lib/keys");

async function joinQueue(eventId, userId) {
  const keys = eventKeys(eventId);

  // Existing queue/admitted/active users keep their current state.
  const activeScore = await redis.zscore(keys.active, userId);
  if (activeScore !== null) return { status: "ACTIVE" };

  const admittedScore = await redis.zscore(keys.admitted, userId);
  if (admittedScore !== null) return { status: "ADMITTED" };

  const existingScore = await redis.zscore(keys.queue, userId);
  if (existingScore === null) {
    // INCR gives a monotonically increasing FIFO sequence.
    const sequence = await redis.incr(keys.sequence);
    await redis.zadd(keys.queue, "NX", sequence, userId);
  }

  const rank = await redis.zrank(keys.queue, userId);
  return { status: "WAITING", position: rank === null ? null : rank + 1 };
}

async function getStatus(eventId, userId) {
  const keys = eventKeys(eventId);

  const activeScore = await redis.zscore(keys.active, userId);
  if (activeScore !== null) return { status: "ACTIVE" };

  const admittedScore = await redis.zscore(keys.admitted, userId);
  if (admittedScore !== null) return { status: "ADMITTED" };

  const rank = await redis.zrank(keys.queue, userId);
  if (rank !== null) return { status: "WAITING", position: rank + 1 };

  return { status: "NOT_IN_QUEUE" };
}

module.exports = { joinQueue, getStatus };
