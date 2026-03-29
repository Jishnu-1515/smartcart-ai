import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: String,
  email: {
    type: String,
    unique: true
  },
  password: String,

  profile: {
    culture: [String],
    diet: [String],
    allergies: [String],
    habits: [String],
    name: String,
    location: String,
    goals: {
      goalType: String,       // "lose_weight" | "gain_muscle" | "maintain"
      currentWeight: Number,  // kg
      weightGoal: Number,     // kg
      bodyFatGoal: Number,    // %
      height: Number,         // cm
      age: Number,
      gender: String          // "male" | "female"
    }
  }

}, { timestamps: true });

export default mongoose.model("User", userSchema);