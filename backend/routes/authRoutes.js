import express from "express";
import User from "../models/User.js";

const router = express.Router();

// 🔥 SIGNUP
router.post("/signup", async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });

  if (existing) {
    return res.status(400).json({ message: "Email already registered" });
  }

  const user = new User({ name, email, password });
  await user.save();

  res.json({ message: "Account created" });
});


// 🔥 LOGIN
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (user.password !== password) {
    return res.status(400).json({ message: "Wrong password" });
  }

  res.json({ message: "Login successful", user });
});

export default router;