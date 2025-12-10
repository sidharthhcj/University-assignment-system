import express from "express";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import path from "path";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin.js";
import studentRoutes from "./routes/student.js";
import professorRoutes from "./routes/professor.js";
import hodRoutes from "./routes/hod.js";

import { fileURLToPath } from "url";
import dotenv from "dotenv";
import connectDB from "./db.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

 // default layout file




const app = express();

// ====== Middleware ======
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Set EJS as the view engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// ====== Static Files ======
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static("uploads"));
// ====== MongoDB Connection ======
connectDB();

// ====== Routes ======
app.use("/auth", authRoutes);
app.use("/admin", adminRoutes);
app.use("/student", studentRoutes);
app.use("/professor", professorRoutes);
app.use("/hod", hodRoutes);
// Root Route (Login Page)
app.get("/", (req, res) => {
  res.redirect("/auth/login");
});

// ====== Server Start ======
const PORT = process.env.PORT;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
