const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const redis = require("./redis");
const { port, corsOrigin } = require("./config");
const queueRoutes = require("./routes/queue.routes");
const bookingRoutes = require("./routes/booking.routes");
const { startAdmissionWorker } = require("./workers/admission.worker");

const app = express();

app.use(cors({ origin: corsOrigin === "*" ? "*" : corsOrigin.split(",") }));
app.use(express.json({ limit: "32kb" }));
app.use(morgan("combined"));

app.get("/health", async (_req, res) => {
  try {
    await redis.ping();
    res.json({ status: "ok", redis: "connected" });
  } catch {
    res.status(503).json({ status: "degraded", redis: "unavailable" });
  }
});

app.use("/api/events/:eventId/queue", queueRoutes);
app.use("/api/events/:eventId/bookings", bookingRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(port, () => {
  console.log(`Virtual waiting room listening on :${port}`);
  startAdmissionWorker();
});

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close(async () => {
    try { await redis.quit(); } catch {}
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
