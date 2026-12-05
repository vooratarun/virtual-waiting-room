const { verifyToken } = require("../lib/tokens");
const { isActiveSession } = require("../services/session.service");

function readBearer(req) {
  const header = req.header("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

function requireAdmissionToken(req, res, next) {
  try {
    const token = readBearer(req);
    if (!token) return res.status(401).json({ error: "Admission bearer token required" });

    const payload = verifyToken(token);
    if (
      payload.purpose !== "admission" ||
      payload.eventId !== req.params.eventId ||
      payload.userId !== req.user.id
    ) {
      return res.status(403).json({ error: "Admission token does not match this user/event" });
    }

    req.admission = payload;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired admission token" });
  }
}

async function requireActiveSession(req, res, next) {
  try {
    const token = readBearer(req);
    if (!token) return res.status(401).json({ error: "Active session bearer token required" });

    const payload = verifyToken(token);
    if (
      payload.purpose !== "active-session" ||
      payload.eventId !== req.params.eventId ||
      payload.userId !== req.user.id
    ) {
      return res.status(403).json({ error: "Active session token does not match this user/event" });
    }

    const active = await isActiveSession(payload.eventId, payload.userId, payload.sessionId);
    if (!active) return res.status(403).json({ error: "Active booking lease is missing or expired" });

    req.activeSession = payload;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired active session token" });
  }
}

module.exports = { requireAdmissionToken, requireActiveSession };
