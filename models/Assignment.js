import mongoose from "mongoose";

const assignmentSchema = new mongoose.Schema({
  title: String,
  description: String,
  category: String,
  filePath: String,

  status: {
    type: String,
    enum: ["draft", "submitted", "approved", "rejected","forwarded"],
    default: "draft"
  },

  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  reviewer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  // ============================
  // ⭐ APPROVAL HISTORY ARRAY
  // ============================
  history: [
    {
      action: String,       // submitted / approved / rejected
      remarks: String,       // comment from reviewer
      date: { type: Date, default: Date.now },

      reviewer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      },

      signature: String     // optional text signature
    }
  ]

}, { timestamps: true });

export default mongoose.model("Assignment", assignmentSchema);
