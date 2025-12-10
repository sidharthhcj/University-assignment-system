import express from "express";
import verifyToken from "../middleware/authMiddleware.js";
import { isHOD } from "../middleware/hodMiddleware.js";
import Assignment from "../models/Assignment.js";
import User from "../models/User.js";

const router = express.Router();

// 📌 HOD DASHBOARD
router.get("/dashboard", verifyToken, isHOD, async (req, res) => {
  try {
    const department = req.user.department;

    const pending = await Assignment.countDocuments({
      status: "forwarded",
      department
    });

    const total = await Assignment.countDocuments({ department });

    const assignments = await Assignment.find({
      department,
      status: "forwarded"
    }).populate("student reviewer");

    res.render("hod-dashboard", {
      stats: { pending, total },
      assignments
    });

  } catch (err) {
    console.log(err);
    res.status(500).send("HOD Dashboard error");
  }
});


// 📌 HOD REVIEW PAGE
router.get("/assignments/:id/review", verifyToken, isHOD, async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate("student", "name email")
      .populate("reviewer", "name role");

    if (!assignment) return res.status(404).send("Assignment not found");

    const hod = await User.findById(req.user.id);

    const professors = await User.find({
      department: hod.department,
      role: "professor"
    });

    res.render("hod-review", { assignment, professors });

  } catch (error) {
    console.error(error);
    res.status(500).send("Error loading HOD review page");
  }
});


router.post("/assignments/:id/forward", verifyToken, isHOD, async (req, res) => {
  try {
    const assignmentId = req.params.id;
    const { newReviewerId, note } = req.body;
    const hodId = req.user.id;

    await Assignment.findByIdAndUpdate(assignmentId, {
      status: "submitted",   // forwarded = submitted for new professor
      reviewer: newReviewerId,
      $push: {
        history: {
          action: "forwarded by hod",
          remarks: note,
          date: new Date(),
          reviewer: hodId
        }
      }
    });

    res.redirect("/hod/dashboard");

  } catch (err) {
    console.log("Forward Error:", err);
    res.status(500).send("Error forwarding assignment");
  }
});


// 📌 HOD REASSIGN / FORWARD
router.post("/assignments/:id/decision", verifyToken, isHOD, async (req, res) => {
  const { action, remarks } = req.body;
  const assignmentId = req.params.id;
  const hodId = req.user.id;

  const newStatus = action === "approve" ? "approved" : "rejected";

  await Assignment.findByIdAndUpdate(assignmentId, {
    status: newStatus,
    reviewer: hodId,
    $push: {
      history: {
        action: `hod_${newStatus}`,
        remarks,
        date: new Date(),
        reviewer: hodId
      }
    }
  });

  res.redirect("/hod/dashboard");
});


export default router;
