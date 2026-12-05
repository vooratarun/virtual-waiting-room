const jwt = require("jsonwebtoken");
const { jwtSecret, admissionTokenTtlSeconds, activeSessionTtlSeconds } = require("../config");

function signAdmissionToken(eventId, userId) {
  return jwt.sign(
    { eventId, userId, purpose: "admission" },
    jwtSecret,
    { expiresIn: admissionTokenTtlSeconds, subject: userId }
  );
}

function signActiveToken(eventId, userId, sessionId) {
  return jwt.sign(
    { eventId, userId, purpose: "active-session", sessionId },
    jwtSecret,
    { expiresIn: Math.max(activeSessionTtlSeconds * 6, 3600), subject: userId }
  );
}

function verifyToken(token) {
  return jwt.verify(token, jwtSecret);
}

module.exports = { signAdmissionToken, signActiveToken, verifyToken };
