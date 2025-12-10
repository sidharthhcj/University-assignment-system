// import express from "express";
// import verifyToken from "../middleware/authMiddleware.js";
// import { isProfessor } from "../middleware/professorMiddleware.js";
// import Assignment from "../models/Assignment.js";
// import User from "../models/User.js";
// import multer from "multer";

// const router = express.Router();

// // Signature upload config
// const signatureUpload = multer({
//   storage: multer.diskStorage({
//     destination: "uploads/signatures/",
//     filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
//   })
// });

// // 📌 PROFESSOR DASHBOARD
// router.get("/dashboard", verifyToken, isProfessor, async (req, res) => {
//   try {
//     const professorId = req.user.id;

//     const pending = await Assignment.countDocuments({
//       reviewer: professorId,
//       status: "submitted",
//     });

//     const approved = await Assignment.countDocuments({
//       reviewer: professorId,
//       status: "approved"
//     });

//     const rejected = await Assignment.countDocuments({
//       reviewer: professorId,
//       status: "rejected"
//     });

//     const totalReviewed = approved + rejected;

//     const pendingAssignments = await Assignment.find({
//       reviewer: professorId,
//       status: "submitted"
//     }).populate("student", "name email");

//     res.render("professor-dashboard", {
//       stats: { pending, approved, rejected, totalReviewed },
//       pendingAssignments,
//     });

//   } catch (err) {
//     console.log("Dashboard Error:", err);
//     res.status(500).send("Server Error");
//   }
// });

// // 📌 REVIEW PAGE
// router.get("/assignments/:id/review", verifyToken, isProfessor, async (req, res) => {
//   try {
//     const assignment = await Assignment.findById(req.params.id)
//       .populate("student", "name email");

//     if (!assignment) return res.status(404).send("Assignment not found");

//     res.render("review-assignment", { assignment });

//   } catch (error) {
//     console.error(error);
//     res.status(500).send("Error loading review page");
//   }
// });

// // 📌 SIMPLE APPROVE / REJECT — NO OTP!!
// router.post(
//   "/assignments/:id/review",
//   verifyToken,
//   isProfessor,
//   signatureUpload.single("signatureFile"),
//   async (req, res) => {
//     try {
//       const assignmentId = req.params.id;
//       const professorId = req.user.id;
//       const { remarks, action } = req.body;

//       const signaturePath = req.file ? req.file.path : null;

//       const finalStatus = action === "approve" ? "approved" : "rejected";

//       await Assignment.findByIdAndUpdate(assignmentId, {
//         status: finalStatus,
//         $push: {
//           history: {
//             action: finalStatus,
//             remarks,
//             date: new Date(),
//             reviewer: professorId,
//             signature: signaturePath
//           }
//         }
//       });

//       console.log("Assignment updated:", finalStatus);

//       res.redirect("/professor/dashboard");

//     } catch (err) {
//       console.log("Simple Review Error:", err);
//       res.status(500).send("Error in approval/rejection");
//     }
//   }
// );

// export default router;
import express from "express";
import verifyToken from "../middleware/authMiddleware.js";
import { isProfessor } from "../middleware/professorMiddleware.js";
import Assignment from "../models/Assignment.js";
import User from "../models/User.js";
import multer from "multer";

const router = express.Router();

// =========================
// SIGNATURE UPLOAD CONFIG
// =========================
const signatureUpload = multer({
  storage: multer.diskStorage({
    destination: "uploads/signatures/",
    filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
  }),
});

// =========================
// PROFESSOR DASHBOARD
// =========================
router.get("/dashboard", verifyToken, isProfessor, async (req, res) => {
  try {
    const professorId = req.user.id;

    const pending = await Assignment.countDocuments({
      reviewer: professorId,
      status: { $in: ["submitted", "forwarded"] }, // forward bhi dikhe
    });

    const approved = await Assignment.countDocuments({
      reviewer: professorId,
      status: "approved",
    });

    const rejected = await Assignment.countDocuments({
      reviewer: professorId,
      status: "rejected",
    });

    const totalReviewed = approved + rejected;

    const pendingAssignments = await Assignment.find({
      reviewer: professorId,
      status: { $in: ["submitted", "forwarded"] }
    }).populate("student", "name email");

    res.render("professor-dashboard", {
      stats: { pending, approved, rejected, totalReviewed },
      pendingAssignments,
    });
  } catch (err) {
    console.log("Dashboard Error:", err);
    res.status(500).send("Server Error");
  }
});

// =========================
// REVIEW PAGE
// =========================
router.get("/assignments/:id/review", verifyToken, isProfessor, async (req, res) => {
  try {
    const professorId = req.user.id;
    const assignment = await Assignment.findById(req.params.id)
      .populate("student", "name email");

    if (!assignment) return res.status(404).send("Assignment not found");

    // Get professor info (for department)
    const professor = await User.findById(professorId);

    // Fetch all professors + HOD from same department
    const availableReviewers = await User.find({
      department: professor.department,
      role: { $in: ["professor", "hod"] },
      _id: { $ne: professorId } // exclude current professor
    });

    res.render("review-assignment", { assignment, availableReviewers });

  } catch (error) {
    console.error(error);
    res.status(500).send("Error loading review page");
  }
});


// =========================
// APPROVE / REJECT (SIMPLE)
// =========================
router.post(
  "/assignments/:id/review",
  verifyToken,
  isProfessor,
  signatureUpload.single("signatureFile"),
  async (req, res) => {
    try {
      const assignmentId = req.params.id;
      const professorId = req.user.id;
      const { remarks, action } = req.body;

      const signaturePath = req.file ? req.file.path : null;

      if (!remarks || remarks.length < 3) {
        return res.send("Remarks must be at least 3 characters.");
      }

      const finalStatus = action === "approve" ? "approved" : "rejected";

      await Assignment.findByIdAndUpdate(assignmentId, {
        status: finalStatus,
        reviewer: professorId,
        $push: {
          history: {
            action: finalStatus,
            remarks,
            date: new Date(),
            reviewer: professorId,
            signature: signaturePath,
          },
        },
      });

      res.redirect("/professor/dashboard");

    } catch (err) {
      console.log("Simple Review Error:", err);
      res.status(500).send("Error in approval/rejection");
    }
  }
);


// =========================
// FORWARD ASSIGNMENT
// =========================
router.post(
  "/assignments/:id/forward",
  verifyToken,
  isProfessor,
  async (req, res) => {
    try {
      const professorId = req.user.id;
      const assignmentId = req.params.id;
      const { newReviewer, forwardNote } = req.body;

      if (!forwardNote || forwardNote.length < 5) {
        return res.send("Forward note must be at least 5 characters.");
      }

      const assignment = await Assignment.findById(assignmentId);
      if (!assignment) return res.status(404).send("Assignment not found");

      // Update reviewer & status
      assignment.reviewer = newReviewer;
      assignment.status = "forwarded";

      assignment.history.push({
        action: "forwarded",
        remarks: forwardNote,
        reviewer: professorId,
        date: new Date(),
      });

      await assignment.save();

      console.log("Assignment forwarded →", newReviewer);

      res.redirect("/professor/dashboard");

    } catch (err) {
      console.log("Forward Error:", err);
      res.status(500).send("Error forwarding assignment");
    }
  }
);

export default router;
