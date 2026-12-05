const express = require("express");
const { requireUser } = require("../middleware/auth");
const { requireAdmissionToken, requireActiveSession } = require("../middleware/tokens");
const { joinQueue, getStatus } = require("../services/queue.service");
const { claimSlot, heartbeat, releaseSlot } = require("../services/session.service");
const { signAdmissionToken, signActiveToken } = require("../lib/tokens");

const router = express.Router({ mergeParams: true });
router.use(requireUser);

router.post("/", async (req, res, next) => {
  try {
    const result = await joinQueue(req.params.eventId, req.user.id);
    res.status(200).json({
      eventId: req.params.eventId,
      userId: req.user.id,
      ...result
    });
  } catch (error) { next(error); }
});

router.get("/status", async (req, res, next) => {
  try {
    const eventId = req.params.eventId;
    const result = await getStatus(eventId, req.user.id);

    if (result.status === "ADMITTED") {
      return res.json({
        eventId,
        userId: req.user.id,
        status: "ADMITTED",
        admissionToken: signAdmissionToken(eventId, req.user.id)
      });
    }

    res.json({ eventId, userId: req.user.id, ...result });
  } catch (error) { next(error); }
});

router.post("/claim", requireAdmissionToken, async (req, res, next) => {
  try {
    const result = await claimSlot(req.params.eventId, req.user.id);
    if (!result) return res.status(409).json({ error: "Admission expired or slot already consumed" });

    const token = signActiveToken(req.params.eventId, req.user.id, result.sessionId);
    res.json({
      status: "ACTIVE",
      activeSessionToken: token,
      leaseSeconds: Number(process.env.ACTIVE_SESSION_TTL_SECONDS || 600)
    });
  } catch (error) { next(error); }
});

router.post("/heartbeat", requireActiveSession, async (req, res, next) => {
  try {
    const ok = await heartbeat(
      req.params.eventId,
      req.user.id,
      req.activeSession.sessionId
    );
    if (!ok) return res.status(409).json({ error: "Session lease could not be renewed" });
    res.json({ status: "ACTIVE", renewed: true });
  } catch (error) { next(error); }
});

router.post("/release", requireActiveSession, async (req, res, next) => {
  try {
    const released = await releaseSlot(
      req.params.eventId,
      req.user.id,
      req.activeSession.sessionId
    );
    res.json({ released });
  } catch (error) { next(error); }
});

module.exports = router;
