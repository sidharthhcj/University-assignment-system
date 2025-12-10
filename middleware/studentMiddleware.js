export function isStudent(req, res, next) {
  if (req.user.role !== "student") {
    return res.status(403).send("Access Denied");
  }
  next();
}
