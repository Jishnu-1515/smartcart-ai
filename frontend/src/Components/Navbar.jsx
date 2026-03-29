import { LayoutDashboard, ShoppingCart, Utensils, User } from "lucide-react";

function Navbar({ tab, setTab }) {
  return (
    <div className="navbar">

      <div className="logo">🛒 SmartCart AI</div>

      <div className="nav-center">
        <button
          className={`nav-item ${tab === "dashboard" ? "active" : ""}`}
          onClick={() => setTab("dashboard")}
        >
          <LayoutDashboard size={15} />
          Dashboard
        </button>

        <button
          className={`nav-item ${tab === "grocery" ? "active" : ""}`}
          onClick={() => setTab("grocery")}
        >
          <ShoppingCart size={15} />
          Grocery List
        </button>

        <button
          className={`nav-item ${tab === "fastfood" ? "active" : ""}`}
          onClick={() => setTab("fastfood")}
        >
          <Utensils size={15} />
          Fast Food
        </button>

        <button
          className={`nav-item ${tab === "profile" ? "active" : ""}`}
          onClick={() => setTab("profile")}
        >
          <User size={15} />
          Profile
        </button>
      </div>

    </div>
  );
}

export default Navbar;