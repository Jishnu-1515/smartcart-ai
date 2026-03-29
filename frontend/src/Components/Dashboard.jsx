import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Zap, RefreshCw, ShoppingCart, Trash2, Plus, Save, PackagePlus, Target } from "lucide-react";
import Navbar from "./Navbar";
import "./Dashboard.css";

/* 💱 CURRENCY from location */
function getCurrency(location) {
  const loc = (location || "").toLowerCase();
  if (/india|mumbai|delhi|bangalore|chennai|hyderabad|kolkata|pune|kerala|goa|jaipur|ahmedabad|surat|lucknow|bhopal|indore/.test(loc)) return { symbol: "₹", code: "INR" };
  if (/uk|england|london|manchester|birmingham|scotland|wales/.test(loc)) return { symbol: "£", code: "GBP" };
  if (/usa|united states|new york|los angeles|chicago|houston|phoenix|san francisco|seattle|boston/.test(loc)) return { symbol: "$", code: "USD" };
  if (/canada|toronto|vancouver|montreal|calgary/.test(loc)) return { symbol: "C$", code: "CAD" };
  if (/australia|sydney|melbourne|brisbane|perth/.test(loc)) return { symbol: "A$", code: "AUD" };
  if (/japan|tokyo|osaka|kyoto/.test(loc)) return { symbol: "¥", code: "JPY" };
  if (/europe|france|paris|germany|berlin|italy|rome|spain|madrid|netherlands|amsterdam/.test(loc)) return { symbol: "€", code: "EUR" };
  if (/uae|dubai|abu dhabi/.test(loc)) return { symbol: "AED", code: "AED" };
  if (/singapore/.test(loc)) return { symbol: "S$", code: "SGD" };
  if (/pakistan|karachi|lahore/.test(loc)) return { symbol: "₨", code: "PKR" };
  if (/bangladesh|dhaka/.test(loc)) return { symbol: "৳", code: "BDT" };
  return { symbol: "₹", code: "INR" };
}

/* 🌿 SEASON from month */
function getSeason(location) {
  const month = new Date().getMonth();
  const loc = (location || "").toLowerCase();
  const isIndia = /india|mumbai|delhi|bangalore|chennai|hyderabad|kolkata|pune|kerala/.test(loc) || !location;
  if (isIndia) {
    if (month >= 2 && month <= 4) return "Summer (hot season)";
    if (month >= 5 && month <= 8) return "Monsoon (rainy season)";
    if (month >= 9 && month <= 10) return "Autumn / Post-monsoon";
    return "Winter (cool season)";
  }
  if (month >= 2 && month <= 4) return "Spring";
  if (month >= 5 && month <= 7) return "Summer";
  if (month >= 8 && month <= 10) return "Autumn";
  return "Winter";
}

/* 🏋️ BODY FAT CALCULATION — BMI estimation method */
function calculateBodyFat(weight, height, age, gender) {
  const w = parseFloat(weight);
  const h = parseFloat(height) / 100;
  const a = parseFloat(age);
  if (!w || !h || !a || h <= 0) return null;
  const bmi = w / (h * h);
  const genderFactor = gender === "male" ? 1 : 0;
  const bf = (1.2 * bmi) + (0.23 * a) - (10.8 * genderFactor) - 5.4;
  return Math.max(3, Math.min(65, bf)).toFixed(1);
}

function checkGoalCompatibility(item, goals) {
  if (!goals || !goals.goalType || goals.goalType === "maintain") return { flagged: false, reason: "" };
  if (item.outOfGoal === true) return { flagged: true, reason: item.outOfGoalReason || "This item conflicts with your current body goal." };

  // Frontend heuristic fallback (type-based)
  const type = (item.type || "").toUpperCase();
  const goal = goals.goalType;
  const highCalKeywords = ["FRIED", "DESSERT", "CAKE", "CANDY", "SWEET", "CHOCOLATE", "ICE CREAM", "DEEP-FRIED", "SUGAR", "JUNK", "CHIPS"];
  const lowProteinKeywords = ["CANDY", "JUICE", "SODA", "CHIPS", "COOKIE", "DESSERT", "SWEETS"];

  if (goal === "lose_weight") {
    const match = highCalKeywords.find(k => type.includes(k));
    if (match) return { flagged: true, reason: `High-calorie items like ${match.toLowerCase()} hold back weight loss.` };
  }
  if (goal === "gain_muscle") {
    const match = lowProteinKeywords.find(k => type.includes(k));
    if (match) return { flagged: true, reason: `Low-protein items like ${match.toLowerCase()} don't support muscle gain.` };
  }
  return { flagged: false, reason: "" };
}

const DEFAULT_GOALS = {
  goalType: "maintain",
  currentWeight: "",
  weightGoal: "",
  bodyFatGoal: "",
  height: "",
  age: "",
  gender: "male"
};

function Dashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("dashboard");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recommendKey, setRecommendKey] = useState(0);

  const [fastFoodItems, setFastFoodItems] = useState([]);
  const [fastFoodLoading, setFastFoodLoading] = useState(false);
  const [fastFoodFetched, setFastFoodFetched] = useState(false);

  const [selectedItems, setSelectedItems] = useState([]);
  const [groceryList, setGroceryList] = useState([]);

  const [toast, setToast] = useState(null);
  const [toastHide, setToastHide] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalText, setModalText] = useState("Adding item...");

  const userId = localStorage.getItem("userId");

  const [profile, setProfile] = useState({
    culture: ["South Indian"],
    diet: ["Vegetarian"],
    allergies: [],
    habits: ["paneer tikka", "dosa"],
    goals: { ...DEFAULT_GOALS }
  });

  const [savedProfile, setSavedProfile] = useState(profile);

  /* ——— helpers ——— */
  const showToast = (icon, title, sub, duration = 3000) => {
    setToastHide(false);
    setToast({ icon, title, sub, duration });
    setTimeout(() => {
      setToastHide(true);
      setTimeout(() => setToast(null), 350);
    }, duration);
  };

  const toggleProfile = (field, value) => {
    setProfile((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((v) => v !== value) : [...prev[field], value]
      };
    });
  };

  const updateGoal = (field, value) => {
    setProfile(prev => {
      const g = { ...(prev.goals || DEFAULT_GOALS), [field]: value };
      
      const cw = parseFloat(g.currentWeight);
      const estBf = parseFloat(calculateBodyFat(cw, g.height, g.age, g.gender));

      if (cw > 0 && !isNaN(estBf) && estBf > 0 && estBf < 100) {
        const lbm = cw * (1 - estBf / 100);

        if (field === "bodyFatGoal") {
          const gbf = parseFloat(value);
          if (gbf > 0 && gbf < 100) {
            g.weightGoal = (lbm / (1 - gbf / 100)).toFixed(1);
          } else if (value === "") {
            g.weightGoal = "";
          }
        } 
        else if (field === "weightGoal") {
          const gw = parseFloat(value);
          if (gw > 0) {
            const calcBf = (1 - lbm / gw) * 100;
            g.bodyFatGoal = Math.max(0.1, calcBf).toFixed(1); // floor to 0.1% if mathematically negative
          } else if (value === "") {
            g.bodyFatGoal = "";
          }
        }
        else if (["currentWeight", "height", "age", "gender"].includes(field)) {
          if (parseFloat(g.bodyFatGoal) > 0 && parseFloat(g.bodyFatGoal) < 100) {
             g.weightGoal = (lbm / (1 - parseFloat(g.bodyFatGoal) / 100)).toFixed(1);
          } else if (parseFloat(g.weightGoal) > 0) {
             const calcBf = (1 - lbm / parseFloat(g.weightGoal)) * 100;
             g.bodyFatGoal = Math.max(0.1, calcBf).toFixed(1);
          }
        }
      }

      return {
        ...prev,
        goals: g
      };
    });
  };

  /* currency & season from saved profile */
  const currency = getCurrency(savedProfile.location);
  const season = getSeason(savedProfile.location);

  /* 🔥 AI RECOMMEND — refetches whenever savedProfile changes */
  useEffect(() => {
    setLoading(true);
    const cur = getCurrency(savedProfile.location);
    const seas = getSeason(savedProfile.location);
    const goals = savedProfile.goals || DEFAULT_GOALS;
    const bodyFat = calculateBodyFat(goals.currentWeight, goals.height, goals.age, goals.gender);

    fetch("http://localhost:5000/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: savedProfile.diet.join(", "),
        cuisine: savedProfile.culture.join(", "),
        allergies: savedProfile.allergies.join(", "),
        habits: savedProfile.habits,
        season: seas,
        location: savedProfile.location || "India",
        currency: cur.symbol,
        goals: {
          goalType: goals.goalType,
          currentWeight: goals.currentWeight,
          weightGoal: goals.weightGoal,
          bodyFatGoal: goals.bodyFatGoal,
          estimatedBodyFat: bodyFat
        }
      }),
    })
      .then((res) => res.json())
      .then((data) => { setItems(Array.isArray(data) ? data : []); setLoading(false); })
      .catch((err) => { console.error(err); setLoading(false); });
  }, [savedProfile, recommendKey]);

  /* 🍔 FAST FOOD FETCH */
  useEffect(() => { setFastFoodFetched(false); }, [savedProfile]);

  useEffect(() => {
    if (tab !== "fastfood" || fastFoodFetched) return;
    setFastFoodLoading(true);
    setFastFoodItems([]);
    const cur = getCurrency(savedProfile.location);
    const seas = getSeason(savedProfile.location);
    const goals = savedProfile.goals || DEFAULT_GOALS;
    const bodyFat = calculateBodyFat(goals.currentWeight, goals.height, goals.age, goals.gender);

    fetch("http://localhost:5000/api/fastfood", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cuisine: savedProfile.culture.join(", "),
        diet: savedProfile.diet.join(", "),
        allergies: savedProfile.allergies.join(", "),
        location: savedProfile.location || "India",
        season: seas,
        currency: cur.symbol,
        goals: {
          goalType: goals.goalType,
          currentWeight: goals.currentWeight,
          weightGoal: goals.weightGoal,
          bodyFatGoal: goals.bodyFatGoal,
          estimatedBodyFat: bodyFat
        }
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setFastFoodItems(data);
        else if (data?.items && Array.isArray(data.items)) setFastFoodItems(data.items);
        else setFastFoodItems([]);
        setFastFoodLoading(false);
        setFastFoodFetched(true);
      })
      .catch((err) => {
        console.error("FastFood fetch failed:", err);
        setFastFoodLoading(false);
        setFastFoodFetched(true);
      });
  }, [tab, fastFoodFetched]);

  /* 📥 LOAD PROFILE ON MOUNT */
  useEffect(() => {
    if (!userId) return;
    fetch(`http://localhost:5000/api/profile/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Object.keys(data).length > 0) {
          const merged = {
            culture: ["South Indian"],
            diet: ["Vegetarian"],
            allergies: [],
            habits: [],
            goals: { ...DEFAULT_GOALS },
            ...data,
            goals: { ...DEFAULT_GOALS, ...(data.goals || {}) }
          };
          setProfile(merged);
          setSavedProfile(merged); // 🔑 this triggers AI re-fetch with correct saved data
        }
      })
      .catch((err) => console.error(err));
  }, []);

  /* cart helpers */
  const addToGrocery = (item) => {
    setShowModal(true);
    setModalText(`Adding ${item.name}...`);
    setTimeout(() => {
      if (!groceryList.find((i) => i.name === item.name)) {
        setGroceryList([...groceryList, item]);
        setModalText(`${item.name} added successfully`);
      } else {
        setModalText(`${item.name} already in list`);
      }
    }, 1200);
  };

  const removeFromGrocery = (name) => {
    setGroceryList(groceryList.filter((item) => item.name !== name));
    showToast("🗑️", `${name} removed`, "Item taken off your grocery list");
  };

  const toggleSelect = (item) => {
    if (selectedItems.find((i) => i.name === item.name))
      setSelectedItems(selectedItems.filter((i) => i.name !== item.name));
    else setSelectedItems([...selectedItems, item]);
  };

  const addMultipleToGrocery = () => {
    setShowModal(true);
    setModalText(`Adding ${selectedItems.length} items...`);
    setTimeout(() => {
      const newItems = selectedItems.filter((item) => !groceryList.find((i) => i.name === item.name));
      setGroceryList([...groceryList, ...newItems]);
      setModalText(`${newItems.length} items added successfully`);
      setSelectedItems([]);
    }, 1200);
  };

  const handleLogout = () => {
    localStorage.removeItem("userId");
    navigate("/");
  };

  /* computed live body fat for profile display */
  const g = profile.goals || DEFAULT_GOALS;
  const estimatedBodyFat = calculateBodyFat(g.currentWeight, g.height, g.age, g.gender);

  /* ——— RENDER ——— */
  return (
    <div className="dashboard-bg">
      <Navbar tab={tab} setTab={setTab} />

      {/* TOAST */}
      {toast && (
        <div className={`toast ${toastHide ? "hide" : ""}`}>
          <div className="toast-icon">{toast.icon}</div>
          <div className="toast-body">
            <div className="toast-title">{toast.title}</div>
            <div className="toast-sub">{toast.sub}</div>
          </div>
          <div className="toast-progress">
            <div className="toast-progress-fill" style={{ "--duration": `${(toast.duration || 3000)}ms` }} />
          </div>
        </div>
      )}

      {/* MODAL */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header">
              <h2>Add to Grocery</h2>
              <span onClick={() => setShowModal(false)}>✕</span>
            </div>
            <p className="modal-status">{modalText}</p>
            <div className="progress-bar"><div className="progress-fill"></div></div>
            <div className="modal-steps">
              <p>Processing item...</p>
              <p>Updating list...</p>
              <p className="success">✔ Completed</p>
            </div>
            <button className="done-btn" onClick={() => setShowModal(false)}>Done</button>
          </div>
        </div>
      )}

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {/* ====== DASHBOARD TAB ====== */}
        {tab === "dashboard" && (
          <div className="content-wrap">
            <div className="hero">
              <div>
                <p className="tag">✨ PERSONALIZED FOR YOU</p>
                <h1>Your pantry, optimized.</h1>
                <p className="sub">AI-powered recommendations based on your preferences.</p>
              </div>
              <button className="connect-btn" onClick={() => setRecommendKey(k => k + 1)}><RefreshCw size={15} /> Refresh Picks</button>
            </div>

            <div className="section-header">
              <div>
                <h2>Recommended for You</h2>
                <p>Based on your culture, diet, and recent habits</p>
              </div>
              <span className="view-all">View all →</span>
            </div>

            {selectedItems.length > 0 && (
              <button className="bulk-btn" onClick={addMultipleToGrocery}>
                <PackagePlus size={16} /> Add {selectedItems.length} Items
              </button>
            )}

            <div className="grid">
              {loading && (
                <div className="ff-loading">
                  <div className="ff-spinner" style={{ borderTopColor: "#ef4444" }}></div>
                  <p>AI is generating your recommendations...</p>
                </div>
              )}
              {!loading && items.length === 0 && (
                <p style={{ color: "#666", padding: "20px 0" }}>No recommendations yet. Save your profile to get started.</p>
              )}
              {!loading && items.map((item, i) => {
                const goalStatus = checkGoalCompatibility(item, savedProfile.goals);
                const flagged = goalStatus.flagged;
                return (
                  <div
                    className={`card ${selectedItems.find((x) => x.name === item.name) ? "selected" : ""} ${flagged ? "goal-warning" : ""}`}
                    key={i}
                    onClick={() => toggleSelect(item)}
                  >
                    <div className="badge">{item.match} MATCH</div>
                    {flagged && <div className="out-of-goal-badge" data-reason={goalStatus.reason}>⚠️ May not suit your goal</div>}
                    <h3>{item.name}</h3>
                    <p className="type">{item.type}</p>
                    <p className="desc">Matches: {profile.culture.join(", ")} · {profile.diet.join(", ")}</p>
                    <div className="bottom">
                      <span className="price">{currency.symbol}{item.price}</span>
                      <button onClick={(e) => { e.stopPropagation(); addToGrocery(item); }}>
                        <ShoppingCart size={13} /> Add to List
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ====== GROCERY TAB ====== */}
        {tab === "grocery" && (
          <div className="content-wrap">
            <div className="section-header">
              <h2>Your Grocery List</h2>
              {groceryList.length > 0 && (
                <span className="grocery-total">
                  Total: {currency.symbol}{groceryList.reduce((sum, i) => sum + Number(i.price || 0), 0).toFixed(2)}
                </span>
              )}
            </div>
            <div className="grocery-grid">
              {groceryList.length === 0 && <p style={{ color: "#666" }}>No items added yet. Go to Dashboard to add items.</p>}
              {groceryList.map((item, i) => (
                <div className="grocery-card" key={i}>
                  <h3>{item.name}</h3>
                  <p className="type">{item.type}</p>
                  <div className="bottom">
                    <span className="price">{currency.symbol}{item.price}</span>
                    <button onClick={() => removeFromGrocery(item.name)}>
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ====== FAST FOOD TAB ====== */}
        {tab === "fastfood" && (
          <div className="content-wrap">
            <div className="hero">
              <div>
                <p className="tag">🍔 AI-POWERED FAST FOOD</p>
                <h1>Cravings, sorted.</h1>
                <p className="sub">Personalized fast food picks based on your cuisine & location.</p>
              </div>
              <button className="connect-btn" onClick={() => { setFastFoodFetched(false); }}>
                <RefreshCw size={15} /> Refresh Picks
              </button>
            </div>

            <div className="section-header">
              <div>
                <h2>Fast Food & Street Eats</h2>
                <p>Tailored to your taste — {savedProfile.culture.join(", ")} · {season}</p>
              </div>
            </div>

            {selectedItems.length > 0 && (
              <button className="bulk-btn" onClick={addMultipleToGrocery}>
                <PackagePlus size={16} /> Add {selectedItems.length} Items
              </button>
            )}

            <div className="grid">
              {fastFoodLoading && (
                <div className="ff-loading">
                  <div className="ff-spinner"></div>
                  <p>AI is picking your fast food...</p>
                </div>
              )}
              {!fastFoodLoading && fastFoodItems.length === 0 && (
                <p style={{ color: "#666", padding: "20px 0" }}>No items found. Try saving your profile first.</p>
              )}
              {!fastFoodLoading && fastFoodItems.map((item, i) => {
                const goalStatus = checkGoalCompatibility(item, savedProfile.goals);
                const flagged = goalStatus.flagged;
                return (
                  <div
                    className={`card ${selectedItems.find(x => x.name === item.name) ? "selected" : ""} ${flagged ? "goal-warning" : ""}`}
                    key={i}
                    onClick={() => toggleSelect(item)}
                  >
                    <div className="badge" style={{ background: "rgba(255,140,0,0.15)", color: "#ff8c00" }}>{item.match} MATCH</div>
                    {flagged && <div className="out-of-goal-badge" data-reason={goalStatus.reason}>⚠️ May not suit your goal</div>}
                    <h3>{item.name}</h3>
                    <p className="type">{item.type}</p>
                    {item.reason && <p className="desc">✦ {item.reason}</p>}
                    <div className="bottom">
                      <span className="price">{currency.symbol}{item.price}</span>
                      <button onClick={(e) => { e.stopPropagation(); addToGrocery(item); }}>
                        <ShoppingCart size={13} /> Add to List
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ====== PROFILE TAB ====== */}
        {tab === "profile" && (
          <div className="profile-wrapper">
            <div className="profile-header">
              <h1 className="profile-title">Profile</h1>
              <button className="logout-btn" onClick={handleLogout}>
                <LogOut size={15} /> Logout
              </button>
            </div>

            {/* BASIC INFO */}
            <div className="profile-card">
              <p className="section-title">BASIC INFORMATION</p>
              <div className="row">
                <input
                  placeholder="Name"
                  value={profile.name || ""}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
                <input
                  placeholder="Location"
                  value={profile.location || ""}
                  onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                />
              </div>
            </div>

            {/* ====== BODY GOALS ====== */}
            <div className="profile-card">
              <div className="row-between" style={{ marginBottom: "16px" }}>
                <p className="section-title" style={{ marginBottom: 0 }}>BODY GOALS</p>
                {estimatedBodyFat && (
                  <div className="body-fat-badge">
                    <Target size={12} />
                    <span>Est. Body Fat: <strong>{estimatedBodyFat}%</strong></span>
                  </div>
                )}
              </div>

              {/* Goal Type Dropdown */}
              <div className="goals-field" style={{ marginBottom: "16px" }}>
                <label className="goals-label">Goal Type</label>
                <select
                  className="goals-select"
                  value={(profile.goals || DEFAULT_GOALS).goalType}
                  onChange={(e) => updateGoal("goalType", e.target.value)}
                >
                  <option value="lose_weight">🔥 Lose Weight</option>
                  <option value="gain_muscle">💪 Gain Muscle</option>
                  <option value="maintain">⚖️ Maintain</option>
                </select>
              </div>

              {/* Physical Stats Row */}
              <div className="goals-grid">
                <div className="goals-field">
                  <label className="goals-label">Current Weight (kg)</label>
                  <input
                    className="goals-input"
                    type="number"
                    min="1"
                    placeholder="e.g. 72"
                    value={(profile.goals || DEFAULT_GOALS).currentWeight}
                    onChange={(e) => updateGoal("currentWeight", e.target.value)}
                  />
                </div>
                <div className="goals-field">
                  <label className="goals-label">Height (cm)</label>
                  <input
                    className="goals-input"
                    type="number"
                    min="1"
                    placeholder="e.g. 175"
                    value={(profile.goals || DEFAULT_GOALS).height}
                    onChange={(e) => updateGoal("height", e.target.value)}
                  />
                </div>
                <div className="goals-field">
                  <label className="goals-label">Age</label>
                  <input
                    className="goals-input"
                    type="number"
                    min="1"
                    placeholder="e.g. 25"
                    value={(profile.goals || DEFAULT_GOALS).age}
                    onChange={(e) => updateGoal("age", e.target.value)}
                  />
                </div>
                <div className="goals-field">
                  <label className="goals-label">Gender</label>
                  <select
                    className="goals-select"
                    value={(profile.goals || DEFAULT_GOALS).gender}
                    onChange={(e) => updateGoal("gender", e.target.value)}
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
              </div>

              {/* Goal Targets Row */}
              <div className="goals-grid" style={{ marginTop: "12px" }}>
                <div className="goals-field">
                  <label className="goals-label">Weight Goal (kg)</label>
                  <input
                    className="goals-input"
                    type="number"
                    min="1"
                    placeholder="e.g. 65"
                    value={(profile.goals || DEFAULT_GOALS).weightGoal}
                    onChange={(e) => updateGoal("weightGoal", e.target.value)}
                  />
                </div>
                <div className="goals-field">
                  <label className="goals-label">Body Fat % Goal</label>
                  <input
                    className="goals-input"
                    type="number"
                    min="1"
                    max="60"
                    placeholder="e.g. 18"
                    value={(profile.goals || DEFAULT_GOALS).bodyFatGoal}
                    onChange={(e) => updateGoal("bodyFatGoal", e.target.value)}
                  />
                </div>
              </div>

              {estimatedBodyFat && (
                <p className="body-fat-note">
                  * This is a generic calculation based on BMI and may vary from exact results.
                </p>
              )}
            </div>

            {/* CULTURE */}
            <div className="profile-card">
              <p className="section-title">CULTURE / CUISINE BACKGROUND</p>
              <div className="chips">
                {[
                  "South Indian", "North Indian", "Bengali", "Punjabi", "Gujarati",
                  "Rajasthani", "Maharashtrian", "Goan", "Kashmiri", "Bihari",
                  "Hyderabadi", "Chettinad", "Kerala",
                  "East Asian", "Chinese", "Japanese", "Korean", "Thai",
                  "Vietnamese", "Filipino", "Indonesian", "Malaysian",
                  "Mediterranean", "Middle Eastern", "Lebanese", "Turkish",
                  "Moroccan", "Ethiopian", "West African",
                  "Mexican", "Latin American", "Italian", "French",
                  "American", "British", "Greek"
                ].map((c) => (
                  <span
                    key={c}
                    className={`chip ${profile.culture.includes(c) ? "active" : ""}`}
                    onClick={() => toggleProfile("culture", c)}
                  >{c}</span>
                ))}
                {profile.culture
                  .filter(c => !["South Indian", "North Indian", "Bengali", "Punjabi", "Gujarati", "Rajasthani", "Maharashtrian", "Goan", "Kashmiri", "Bihari", "Hyderabadi", "Chettinad", "Kerala", "East Asian", "Chinese", "Japanese", "Korean", "Thai", "Vietnamese", "Filipino", "Indonesian", "Malaysian", "Mediterranean", "Middle Eastern", "Lebanese", "Turkish", "Moroccan", "Ethiopian", "West African", "Mexican", "Latin American", "Italian", "French", "American", "British", "Greek"].includes(c))
                  .map((c) => (
                    <span key={c} className="chip active" onClick={() => toggleProfile("culture", c)}>{c} ✕</span>
                  ))}
              </div>
              <div className="habit-input" style={{ marginTop: "12px" }}>
                <input
                  placeholder="Add your own cuisine (e.g. Sindhi, Persian)..."
                  value={profile.cultureInput || ""}
                  onChange={(e) => setProfile({ ...profile, cultureInput: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && profile.cultureInput?.trim())
                      setProfile({ ...profile, culture: [...profile.culture, profile.cultureInput.trim()], cultureInput: "" });
                  }}
                />
                <button onClick={() => {
                  if (profile.cultureInput?.trim())
                    setProfile({ ...profile, culture: [...profile.culture, profile.cultureInput.trim()], cultureInput: "" });
                }}><Plus size={15} /></button>
              </div>
            </div>

            {/* DIET */}
            <div className="profile-card">
              <p className="section-title">DIETARY PREFERENCES</p>
              <div className="chips">
                {[
                  "No restriction", "Vegetarian", "Vegan", "Eggetarian", "Pescatarian",
                  "Keto", "Low-carb", "High-protein", "Paleo", "Whole30",
                  "Intermittent Fasting", "Mediterranean", "DASH",
                  "Gluten-free", "Dairy-free", "Halal", "Kosher", "Jain",
                  "Low-calorie", "Low-sodium", "Diabetic-friendly", "Raw food"
                ].map((d) => (
                  <span
                    key={d}
                    className={`chip ${profile.diet.includes(d) ? "active" : ""}`}
                    onClick={() => toggleProfile("diet", d)}
                  >{d}</span>
                ))}
                {profile.diet
                  .filter(d => !["No restriction", "Vegetarian", "Vegan", "Eggetarian", "Pescatarian", "Keto", "Low-carb", "High-protein", "Paleo", "Whole30", "Intermittent Fasting", "Mediterranean", "DASH", "Gluten-free", "Dairy-free", "Halal", "Kosher", "Jain", "Low-calorie", "Low-sodium", "Diabetic-friendly", "Raw food"].includes(d))
                  .map((d) => (
                    <span key={d} className="chip active" onClick={() => toggleProfile("diet", d)}>{d} ✕</span>
                  ))}
              </div>
              <div className="habit-input" style={{ marginTop: "12px" }}>
                <input
                  placeholder="Add custom preference (e.g. Sattvic, Low-FODMAP)..."
                  value={profile.dietInput || ""}
                  onChange={(e) => setProfile({ ...profile, dietInput: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && profile.dietInput?.trim())
                      setProfile({ ...profile, diet: [...profile.diet, profile.dietInput.trim()], dietInput: "" });
                  }}
                />
                <button onClick={() => {
                  if (profile.dietInput?.trim())
                    setProfile({ ...profile, diet: [...profile.diet, profile.dietInput.trim()], dietInput: "" });
                }}><Plus size={15} /></button>
              </div>
            </div>

            {/* ALLERGIES */}
            <div className="profile-card">
              <p className="section-title">ALLERGIES & INTOLERANCES</p>
              <div className="chips">
                {[
                  "Peanuts", "Tree-nuts", "Dairy", "Eggs",
                  "Gluten / Wheat", "Soy", "Shellfish", "Fish",
                  "Sesame", "Mustard", "Celery", "Lupin",
                  "Molluscs", "Sulphites", "Corn", "Nightshades",
                  "Artificial colours", "Preservatives"
                ].map((a) => (
                  <span
                    key={a}
                    className={`chip ${profile.allergies.includes(a) ? "active danger" : ""}`}
                    onClick={() => toggleProfile("allergies", a)}
                  >{a}</span>
                ))}
                {profile.allergies
                  .filter(a => !["Peanuts", "Tree-nuts", "Dairy", "Eggs", "Gluten / Wheat", "Soy", "Shellfish", "Fish", "Sesame", "Mustard", "Celery", "Lupin", "Molluscs", "Sulphites", "Corn", "Nightshades", "Artificial colours", "Preservatives"].includes(a))
                  .map((a) => (
                    <span key={a} className="chip active danger" onClick={() => toggleProfile("allergies", a)}>{a} ✕</span>
                  ))}
              </div>
              <div className="habit-input" style={{ marginTop: "12px" }}>
                <input
                  placeholder="Add custom allergy (e.g. Mango, Onion, MSG)..."
                  value={profile.allergyInput || ""}
                  onChange={(e) => setProfile({ ...profile, allergyInput: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && profile.allergyInput?.trim())
                      setProfile({ ...profile, allergies: [...profile.allergies, profile.allergyInput.trim()], allergyInput: "" });
                  }}
                />
                <button onClick={() => {
                  if (profile.allergyInput?.trim())
                    setProfile({ ...profile, allergies: [...profile.allergies, profile.allergyInput.trim()], allergyInput: "" });
                }}>+</button>
              </div>
            </div>

            {/* HABITS */}
            <div className="profile-card">
              <div className="row-between">
                <p className="section-title">RECENT FOOD HABITS</p>
                <span className="connect-link"><Zap size={13} /> Connect Apps</span>
              </div>
              <div className="chips">
                {profile.habits.map((h, i) => (
                  <span
                    key={i}
                    className="chip active"
                    onClick={() => setProfile({ ...profile, habits: profile.habits.filter((x) => x !== h) })}
                  >{h} ✕</span>
                ))}
              </div>
              <div className="habit-input">
                <input
                  placeholder="Add items (comma-separated: dosa, idli, upma)..."
                  value={profile.input || ""}
                  onChange={(e) => setProfile({ ...profile, input: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && profile.input?.trim()) {
                      const newHabits = profile.input.split(",").map((h) => h.trim()).filter(Boolean);
                      setProfile({ ...profile, habits: [...profile.habits, ...newHabits], input: "" });
                    }
                  }}
                />
                <button onClick={() => {
                  if (profile.input?.trim()) {
                    const newHabits = profile.input.split(",").map((h) => h.trim()).filter(Boolean);
                    setProfile({ ...profile, habits: [...profile.habits, ...newHabits], input: "" });
                  }
                }}><Plus size={15} /></button>
              </div>
            </div>

            {/* SAVE */}
            <button
              className="save-profile"
              onClick={() => {
                if (!userId) {
                  showToast("⚠️", "Not logged in", "Please log in to save your profile");
                  return;
                }
                fetch("http://localhost:5000/api/profile/save", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    userId,
                    profile: {
                      culture: profile.culture,
                      diet: profile.diet,
                      allergies: profile.allergies,
                      habits: profile.habits,
                      name: profile.name,
                      location: profile.location,
                      goals: profile.goals || DEFAULT_GOALS
                    }
                  }),
                })
                  .then((res) => res.json())
                  .then(() => {
                    setSavedProfile(profile);
                    showToast("✅", "Profile saved!", "AI is refreshing your recommendations...", 3500);
                  })
                  .catch((err) => {
                    console.error(err);
                    showToast("❌", "Save failed", "Couldn't reach the server. Try again.");
                  });
              }}
            >
              <Save size={16} /> Save Profile
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

export default Dashboard;