const { admitBatch } = require("../services/admission.service");
const { workerIntervalMs, workerBatchLimit } = require("../config");

// In a real system, events should be loaded from durable configuration/database.
// This demo uses EVENT_IDS="movie-123,concert-456".
const eventIds = (process.env.EVENT_IDS || "movie-123")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

let running = false;

async function tick() {
  if (running) return;
  running = true;

  try {
    for (const eventId of eventIds) {
      const admitted = await admitBatch(eventId, workerBatchLimit);
      if (admitted.length > 0) {
        console.log(`[admission] event=${eventId} admitted=${admitted.length}`);
      }
    }
  } catch (error) {
    console.error("[admission-worker]", error.message);
  } finally {
    running = false;
  }
}

function startAdmissionWorker() {
  tick();
  return setInterval(tick, workerIntervalMs);
}

module.exports = { startAdmissionWorker };
