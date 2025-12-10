import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },

  email: {
    type: String,
    required: true,
    unique: true
  },

  password: {
    type: String,
    required: true
  },

  phone: {
    type: String
  },

  role: {
    type: String,
    enum: ["student", "professor", "hod", "admin"],
    default: "student"
  },

  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Department"   
  }
});

export default mongoose.model("User", userSchema);
