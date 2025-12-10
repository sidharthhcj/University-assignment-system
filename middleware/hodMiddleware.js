export const isHOD = (req, res, next) => {
  if (req.user.role !== "hod") {
    return res.status(403).send("Access denied. HOD only.");
  }
  next();
};
