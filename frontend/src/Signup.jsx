import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import { useState, useRef } from "react";

function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const isSignup = location.pathname === "/signup";

  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef();

  // ✅ NOW HANDLES FORM SUBMIT (important)
const handleSignup = async (e) => {
  e.preventDefault();
  setError("");

  try {
    const res = await fetch("http://localhost:5000/api/auth/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name, email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      // 🔥 THIS IS THE MAGIC
      if (data.message === "Email already exists") {
        emailRef.current.setCustomValidity("Email already exists");
        emailRef.current.reportValidity(); // shows popup
        return;
      }

      setError(data.message);
      return;
    }

    navigate("/");

  } catch (err) {
    setError("Something went wrong");
  }
};
  return (
    <div className="overlay">

      <motion.div
        className="main-title"
        initial={{ opacity: 0, y: -20 }}
        animate={{
          opacity: 1,
          y: isSignup ? -40 : 0
        }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
      >
        Da real Cart
      </motion.div>

      {/* ✅ FORM WRAP ADDED */}
      <form onSubmit={handleSignup}>
        <motion.div
          className="login-card"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -40 }}
          transition={{ duration: 0.5 }}
        >

          <div className="subtitle">Create account</div>
          <div className="desc">Join SmartCart AI</div>

          {/* 🔥 BACKEND ERROR BOX */}
          {error && (
            <motion.div
              className="error-box"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {error}
            </motion.div>
          )}

          <div className="input-group">
            <label className="label">NAME</label>
            <input
              className="input"
              placeholder="Your name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label className="label">EMAIL</label>
            <input
              className="input"
              type="email"                 // 🔥 IMPORTANT
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label className="label">PASSWORD</label>
            <div className="password-wrapper">
              <input
                className="input"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* ✅ submit button */}
          <button type="submit" className="login-btn">
            Sign Up →
          </button>

          <div className="bottom-text">
            Already have an account?{" "}
            <span className="link" onClick={() => navigate("/")}>
              Login
            </span>
          </div>

        </motion.div>
      </form>
    </div>
  );
}

export default Signup;