const express = require("express");
const { requireUser } = require("../middleware/auth");
const { requireActiveSession } = require("../middleware/tokens");

const router = express.Router({ mergeParams: true });
router.use(requireUser);

// Demonstration only: replace with a transactional booking workflow,
// idempotency keys, inventory/seat locking, and payment reconciliation.
router.post("/", requireActiveSession, (req, res) => {
  const { seatIds } = req.body || {};
  if (!Array.isArray(seatIds) || seatIds.length === 0) {
    return res.status(400).json({ error: "seatIds must be a non-empty array" });
  }

  res.status(202).json({
    bookingStatus: "DEMO_ACCEPTED",
    eventId: req.params.eventId,
    userId: req.user.id,
    seatIds,
    message: "Demo only: no seats were reserved and no payment was taken."
  });
});

module.exports = router;
