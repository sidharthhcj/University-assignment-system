import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

// =====================
// Login Controller
// =====================
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.render("login", { error: "Invalid email or password" });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.render("login", { error: "Invalid email or password" });
    }

    // ✅ Create JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_KEY,
      { expiresIn: "1h" }
    );

    // ✅ Store JWT in cookie
    res.cookie("token", token, { httpOnly: true, secure: false });

    // ✅ Redirect based on role
    if (user.role === "admin") return res.redirect("/admin/dashboard");
    if (user.role === "student") return res.redirect("/student/dashboard");
    if (user.role === "professor") return res.redirect("/professor/dashboard");
    if (user.role === "hod") return res.redirect("/hod/dashboard");

    // ✅ fallback (just in case)
    return res.redirect("/auth/login");

  } catch (error) {
    console.error(error);
    res.render("login", { error: "Something went wrong, please try again" });
  }
};

// =====================
// Logout Controller
// =====================
export const logout = (req, res) => {
  res.clearCookie("token");
  res.redirect("/auth/login");
};
