import express from "express";
import verifyToken from "../middleware/authMiddleware.js";
import { isStudent } from "../middleware/studentMiddleware.js";
import Assignment from "../models/Assignment.js";
import { upload ,uploadMultiple} from "../middleware/upload.js";
const router = express.Router();
import User from "../models/User.js"; 
// ✅ Student Dashboard
router.get("/dashboard", verifyToken, isStudent, async (req, res) => {
  try {
    const studentId = req.user.id;

    // SIMPLE COUNTS
    const draft = await Assignment.countDocuments({ student: studentId, status: "draft" });
    const submitted = await Assignment.countDocuments({ student: studentId, status: "submitted" });
    const approved = await Assignment.countDocuments({ student: studentId, status: "approved" });
    const rejected = await Assignment.countDocuments({ student: studentId, status: "rejected" });

    // GET LAST 5 ASSIGNMENTS
    const recentAssignments = await Assignment.find({ student: studentId })
      .sort({ createdAt: -1 })
      .limit(5);

    res.render("student-dashboard", {
      statusCount: { draft, submitted, approved, rejected },
      recentAssignments
    });

  } catch (error) {
    console.error("Dashboard Error:", error);
    res.status(500).send("Server Error loading dashboard");
  }
});

// GET upload form
router.get("/assignments/upload", verifyToken, isStudent, (req, res) => {
  res.render("upload-assignment", { error: null, success: null });
});

// POST upload assignment
router.post(
  "/assignments/upload",
  verifyToken,
  isStudent,
  upload.single("file"),
  async (req, res) => {
    try {
      const { title, description, category } = req.body;

      if (!req.file) {
        return res.render("upload-assignment", {
          error: "PDF file is required",
          success: null
        });
      }

      await Assignment.create({
        title,
        description,
        category,
        filePath: req.file.path,
        student: req.user.id, // from JWT
        status: "draft"
      });

      res.render("upload-assignment", {
        success: "Assignment uploaded successfully!",
        error: null
      });

    } catch (error) {
      console.error(error);
      res.render("upload-assignment", {
        error: "Server error while uploading",
        success: null
      });
    }
  }
);
//bulk upload 
router.get("/assignments/bulk-upload", verifyToken, isStudent, (req, res) => {
  res.render("bulk-upload", { error: null, success: null });
});
router.post(
  "/assignments/bulk-upload",
  verifyToken,
  isStudent,
  uploadMultiple,   // multer array upload
  async (req, res) => {
    try {
      const { description, category } = req.body;
      const studentId = req.user.id;

      if (!req.files || req.files.length === 0) {
        return res.render("bulk-upload", {
          error: "Please select at least one PDF file.",
          success: null
        });
      }

      let uploadedList = [];

      for (let file of req.files) {
        const assignment = await Assignment.create({
          title: file.originalname,
          description,
          category,
          filePath: file.path,
          student: studentId,
          status: "draft",
        });

        uploadedList.push(assignment);
      }

      res.render("bulk-upload", {
        success: `${uploadedList.length} assignments uploaded successfully!`,
        error: null,
        uploadedList
      });

    } catch (error) {
      console.error("Bulk Upload Error:", error);
      res.render("bulk-upload", {
        error: "Server error while uploading files.",
        success: null
      });
    }
  }
);
//  VIEW ALL ASSIGNMENTS
//  VIEW ALL ASSIGNMENTS
router.get("/assignments", verifyToken, isStudent, async (req, res) => {
  try {
    const studentId = req.user.id;
    const statusFilter = req.query.status || ""; // draft/submitted/approved/rejected

    let query = { student: studentId };

    // Apply filter
    if (statusFilter) {
      query.status = statusFilter;
    }

    // Fetch assignments with reviewer populate
    const assignments = await Assignment.find(query)
      .populate("reviewer", "name email")
      .sort({ createdAt: -1 });

    res.render("my-assignments", {
      assignments,
      statusFilter
    });

  } catch (error) {
    console.log("Error fetching assignments:", error);
    res.status(500).send("Server Error loading assignments");
  }
});

// GET: Review Submit Form
router.get("/assignments/:id/submit", verifyToken, isStudent, async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) return res.status(404).send("Assignment not found");

    // Only draft assignment can be submitted
    if (assignment.status !== "draft") {
      return res.send("This assignment is already submitted or reviewed.");
    }

    // Fetch student's department professors
    const student = await User.findById(req.user.id);

    const professors = await User.find({
      department: student.department,
      role: { $in: ["professor", "hod"] }
    });

    res.render("submit-assignment", {
      assignment,
      professors,
      error: null,
      success: null
    });

  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error loading submit page");
  }
});
// POST: Submit Assignment for Review
router.post("/assignments/:id/submit", verifyToken, isStudent, async (req, res) => {
  try {
    const assignmentId = req.params.id;
    const { reviewerId } = req.body; // professor selected by student

    // Update assignment status
    await Assignment.findByIdAndUpdate(assignmentId, {
      status: "submitted",
      reviewer: reviewerId
    });

    // After successful submission: redirect back to all assignments
    return res.redirect("/student/assignments");

  } catch (error) {
    console.error("Submit Error:", error);
    res.status(500).send("Server Error while submitting assignment");
  }
});

// VIEW ASSIGNMENT DETAILS
router.get("/assignments/:id", verifyToken, isStudent, async (req, res) => {
  try {
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      student: req.user.id
    })
      .populate("reviewer", "name role")
      .populate("history.reviewer", "name role");

    if (!assignment) {
      return res.status(404).send("Assignment not found");
    }

    res.render("assignment-details", {
      assignment
    });

  } catch (error) {
    console.log("Error loading details:", error);
    res.status(500).send("Server Error loading assignment details");
  }
});
router.get("/assignments/:id/download", verifyToken, isStudent, async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).send("File not found");
    }

    res.download(assignment.filePath);

  } catch (error) {
    console.log(error);
    res.status(500).send("Error downloading file");
  }
});
// ✅ GET: Resubmit Assignment Page
router.get("/assignments/:id/resubmit", verifyToken, isStudent, async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate("reviewer", "name")
      .populate("history.reviewer", "name");

    if (!assignment) return res.status(404).send("Assignment not found");

    if (assignment.status !== "rejected") {
      return res.send("Only rejected assignments can be resubmitted.");
    }

    // ✔ Fetch last rejection correctly
    const lastRejection = assignment.history
      .slice()
      .reverse()
      .find(h => h.action === "rejected");

    res.render("resubmit-assignment", {
      assignment,
      lastRejection, // <-- send to EJS
      error: null,
      success: null
    });

  } catch (error) {
    console.log(error);
    res.status(500).send("Server Error loading resubmit page");
  }
});
// ✅ POST: Resubmit Assignment
router.post(
  "/assignments/:id/resubmit",
  verifyToken,
  isStudent,
  upload.single("file"),
  async (req, res) => {
    try {
      const assignmentId = req.params.id;

      if (!req.file) {
        return res.send("Please upload a new PDF file.");
      }

      // Fetch assignment to reassign to same reviewer again
      const assignment = await Assignment.findById(assignmentId);

      await Assignment.findByIdAndUpdate(assignmentId, {
        status: "submitted",
        filePath: req.file.path,

        $push: {
          history: {
            action: "resubmitted",
            remark: req.body.notes || "Resubmitted by student",
            date: new Date(),
            reviewer: assignment.reviewer // <-- old reviewer again
          }
        }
      });

      res.redirect("/student/assignments");

    } catch (error) {
      console.log("Resubmit Error:", error);
      res.status(500).send("Error during resubmission");
    }
  }
);




export default router;
