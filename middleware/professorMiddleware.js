export function isProfessor(req, res, next) {
  if (req.user.role === "professor" || req.user.role === "hod") {
    return next();
  }
  return res.status(403).send("Access Denied: Professors only");
}
