import express from "express";
import verifyToken from "../middleware/authMiddleware.js";
import { isAdmin } from "../middleware/roleMiddleware.js";
import Department from "../models/Department.js";
import User from "../models/User.js";

const router = express.Router();

/* =====================================================
   ✅ GET: Admin Dashboard
===================================================== */
router.get("/dashboard", verifyToken, isAdmin, async (req, res) => {
  try {
    const totalDepartments = await Department.countDocuments();
    const totalStudents = await User.countDocuments({ role: "student" });
    const totalProfessors = await User.countDocuments({ role: "professor" });
    const totalHODs = await User.countDocuments({ role: "hod" });

    res.render("adminDashboard", {
      totalDepartments,
      totalStudents,
      totalProfessors,
      totalHODs,
    });
  } catch (error) {
    console.error("Error loading dashboard:", error);
    res.status(500).send("Server Error while loading dashboard");
  }
});

/* =====================================================
   ✅ GET: All Departments (Paginated + Search + Filter)
===================================================== */
router.get("/departments", verifyToken, isAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const search = req.query.search || "";
    const filterType = req.query.type || "";

    // Base query
    let query = {};

    if (search) {
      query.name = { $regex: search, $options: "i" }; // case-insensitive search
    }

    if (filterType) {
      query.programType = filterType;
    }

    // Fetch total count for pagination
    const totalDepartments = await Department.countDocuments(query);

    // Pagination logic
    const departments = await Department.find(query)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ name: 1 });

    // Count users in each department (optional feature)
    const departmentData = await Promise.all(
      departments.map(async (dept) => {
        const userCount = await User.countDocuments({ department: dept._id });
        return {
          _id: dept._id,
          name: dept.name,
          programType: dept.programType,
          address: dept.address,
          userCount,
        };
      })
    );

    const totalPages = Math.ceil(totalDepartments / limit);

    res.render("departments-list", {
      departments: departmentData,
      currentPage: page,
      totalPages,
      search,
      filterType,
    });
  } catch (error) {
    console.error("Error loading departments:", error);
    res.status(500).send("Server Error");
  }
});

/* =====================================================
   ✅ GET: Create Department Form
===================================================== */
router.get("/departments/create", verifyToken, isAdmin, (req, res) => {
  res.render("create-department", { error: null, success: null });
});

/* =====================================================
   ✅ POST: Handle Create Department Submission
===================================================== */
router.post("/departments/create", verifyToken, isAdmin, async (req, res) => {
  try {
    const { name, programType, address } = req.body;

    if (!name || !programType || !address) {
      return res.render("create-department", {
        error: "All fields are required.",
        success: null,
      });
    }

    const existing = await Department.findOne({ name });
    if (existing) {
      return res.render("create-department", {
        error: "Department already exists.",
        success: null,
      });
    }

    await Department.create({ name, programType, address });

res.redirect("/admin/dashboard?success=department_created");
//change
  } catch (error) {
    console.error("Error creating department:", error);
    res.render("create-department", {
      error: "Server error while creating department.",
      success: null,
    });
  }
});

/* =====================================================
   ✅ GET: Edit Department Form (Pre-filled)
===================================================== */
router.get("/departments/edit/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) return res.status(404).send("Department not found");

    res.render("edit-department", {
      department,
      error: null,
      success: null,
    });
  } catch (error) {
    console.error("Error loading edit form:", error);
    res.status(500).send("Server Error");
  }
});

/* =====================================================
   ✅ POST: Update Department Data
===================================================== */
router.post("/departments/edit/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const { name, programType, address } = req.body;

    const department = await Department.findById(req.params.id);
    if (!department) return res.status(404).send("Department not found");

    department.name = name;
    department.programType = programType;
    department.address = address;

    await department.save();

    res.render("edit-department", {
      department,
      success: "Department updated successfully!",
      error: null,
    });
  } catch (error) {
    console.error("Error updating department:", error);
    res.render("edit-department", {
      department: await Department.findById(req.params.id),
      error: "Server error while updating department.",
      success: null,
    });
  }
});

/* =====================================================
   ✅ GET: Delete Department
===================================================== */
router.get("/departments/delete/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    await Department.findByIdAndDelete(req.params.id);
    res.redirect("/admin/departments");
  } catch (error) {
    console.error("Error deleting department:", error);
    res.status(500).send("Server Error while deleting department.");
  }
});
///////////////////////////////////////////////////////////////////////////////////////


// GET: Create User Form
router.get("/users/create", verifyToken, isAdmin, async (req, res) => {
  try {
    const departments = await Department.find().sort({ name: 1 });

    res.render("create-user", {
      departments,
      error: null,
      success: null,
    });

  } catch (error) {
    console.error("Error loading create-user form:", error);
    res.status(500).send("Server Error");
  }
});
import bcrypt from "bcrypt";

// POST: Create User
router.post("/users/create", verifyToken, isAdmin, async (req, res) => {
  try {
    let { name, email, password, phone, department, role } = req.body;

    const departments = await Department.find().sort({ name: 1 });

    // Required fields validation
    if (!name || !email || !department || !role) {
      return res.render("create-user", {
        error: "Name, Email, Department & Role are required.",
        success: null,
        departments
      });
    }

    // Email format validation
    const emailReg = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailReg.test(email)) {
      return res.render("create-user", {
        error: "Invalid email format.",
        success: null,
        departments
      });
    }

    // Email uniqueness check
    const already = await User.findOne({ email });
    if (already) {
      return res.render("create-user", {
        error: "Email already registered.",
        success: null,
        departments
      });
    }

    // Default Password (if empty)
    if (!password || password.trim() === "") {
      password = "Default@123";  // default password
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role,
      department    // storing reference to Department _id
    });

    // Success
res.redirect("/admin/dashboard?success=user_created");


  } catch (error) {
    console.error("Error creating user:", error);

    const departments = await Department.find().sort({ name: 1 });

    res.render("create-user", {
      error: "Server error while creating user.",
      success: null,
      departments
    });
  }
});

// ===========================================
// ✅ GET: View All Users (Paginated + Filters)
// ===========================================
router.get("/users", verifyToken, isAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 20;

    const search = req.query.search || "";
    const role = req.query.role || "";
    const departmentFilter = req.query.department || "";

    // Load department list for filters
    const departments = await Department.find().sort({ name: 1 });

    let matchQuery = {};

    // Search by name or email
    if (search.trim() !== "") {
      matchQuery.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } }
      ];
    }

    // Filter by role
    if (role) {
      matchQuery.role = role;
    }

    // Filter by department
    if (departmentFilter) {
      matchQuery.department = departmentFilter;
    }

    // COUNT total users matching filter
    const totalUsers = await User.countDocuments(matchQuery);

    // PAGINATION + POPULATE department name
    const users = await User.find(matchQuery)
      .populate("department", "name")  // populate department name
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ name: 1 });

    const totalPages = Math.ceil(totalUsers / limit);

    res.render("users-list", {
      users,
      currentPage: page,
      totalPages,
      search,
      role,
      departmentFilter,
      departments
    });

  } catch (error) {
    console.error("Error loading users:", error);
    res.status(500).send("Server Error");
  }
});
// ✅ GET: Load Edit User Form
router.get("/users/edit/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    const departments = await Department.find().sort({ name: 1 });

    if (!user) return res.status(404).send("User not found");

    res.render("edit-user", {
      user,
      departments,
      error: null,
      success: null
    });

  } catch (error) {
    console.error("Error loading edit-user form:", error);
    res.status(500).send("Server Error");
  }
});
// ✅ POST: Update User Details
router.post("/users/edit/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const { name, email, phone, department, password } = req.body;

    const user = await User.findById(req.params.id);
    const departments = await Department.find().sort({ name: 1 });

    if (!user) {
      return res.render("edit-user", {
        error: "User not found",
        success: null,
        user: null,
        departments
      });
    }

    // ✅ Check email uniqueness but exclude current user
    const exists = await User.findOne({ email, _id: { $ne: user._id } });
    if (exists) {
      return res.render("edit-user", {
        error: "Email already in use.",
        success: null,
        user,
        departments
      });
    }

    // ✅ Update fields
    user.name = name;
    user.email = email;
    user.phone = phone;
    user.department = department;

    // ✅ Update password only if provided
    if (password && password.trim() !== "") {
      user.password = await bcrypt.hash(password, 10);
    }

    await user.save();

    res.render("edit-user", {
      success: "User updated successfully!",
      error: null,
      user,
      departments
    });

  } catch (error) {
    console.error("Error updating user:", error);

    const departments = await Department.find().sort({ name: 1 });

    res.render("edit-user", {
      error: "Server error while updating user.",
      success: null,
      user: await User.findById(req.params.id),
      departments
    });
  }
});
// ✅ DELETE USER
// ✅ SAFE DELETE USER (no assignment check for now)
router.get("/users/delete/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const userId = req.params.id;

    await User.findByIdAndDelete(userId);

    return res.redirect("/admin/users?success=1");

  } catch (error) {
    console.error("Error deleting user:", error);
    return res.status(500).send("Server Error while deleting user");
  }
});

export default router;
