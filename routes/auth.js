import express from "express";
import { login, logout } from "../controllers/authController.js";

const router = express.Router();

// =====================
// GET Login Page
// =====================
router.get("/login", (req, res) => {
  res.render("login", { error: null });
});

// =====================
// POST Login Request
// =====================
router.post("/login", login); // ✅ calling controller function

// =====================
// Logout Route
// =====================
router.get("/logout", logout); // ✅ calling controller function

export default router;
