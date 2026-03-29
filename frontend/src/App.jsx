import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import "./index.css";
import { motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import { useState, useRef } from "react";

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const isSignup = location.pathname === "/signup";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // 🔥 refs for popup errors
  const emailRef = useRef();
  const passwordRef = useRef();

  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      const res = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();

      if (!res.ok) {

        // 🔥 SAME STYLE POPUPS
        if (data.message === "User not found") {
          emailRef.current.setCustomValidity("No account with this email");
          emailRef.current.reportValidity();
          return;
        }

        if (data.message === "Wrong password") {
          passwordRef.current.setCustomValidity("Incorrect password");
          passwordRef.current.reportValidity();
          return;
        }

        return;
      }

      console.log("Logged in user:", data.user);
      localStorage.setItem("userId", data.user._id);
      navigate("/dashboard");

    } catch (err) {
      emailRef.current.setCustomValidity("Server error");
      emailRef.current.reportValidity();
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

      <form onSubmit={handleLogin}>
        <motion.div
          className="login-card"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -40 }}
          transition={{ duration: 0.5 }}
        >

          <div className="subtitle">Welcome back</div>
          <div className="desc">Your pantry, optimized.</div>

          <div className="input-group">
            <label className="label">EMAIL</label>
            <input
              ref={emailRef}
              className="input"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                e.target.setCustomValidity(""); // 🔥 reset popup
              }}
            />
          </div>

          <div className="input-group">
            <label className="label">PASSWORD</label>
            <div className="password-wrapper">
              <input
                ref={passwordRef}
                className="input"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  e.target.setCustomValidity("");
                }}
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

          <button type="submit" className="login-btn">
            Sign In →
          </button>

          <div className="bottom-text">
            New here?{" "}
            <span className="link" onClick={() => navigate("/signup")}>
              Sign up
            </span>
          </div>

        </motion.div>
      </form>
    </div>
  );
}

export default App;