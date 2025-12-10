import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  programType: {
    type: String,
    enum: ["UG", "PG", "Research"],
    required: true
  },
  address: {
    type: String,
    required: true
  },

});


const Department = mongoose.model("Department", departmentSchema);
export default Department;
