// DEMO ONLY: replace with verified authentication (OIDC/JWT/session).
function requireUser(req, res, next) {
  const userId = req.header("x-user-id");
  if (!userId || userId.length > 128) {
    return res.status(401).json({ error: "Provide an authenticated user (demo: x-user-id header)" });
  }
  req.user = { id: userId };
  next();
}

module.exports = { requireUser };
