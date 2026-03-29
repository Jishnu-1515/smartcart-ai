import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import OpenAI from "openai";
import User from "./models/User.js";

dotenv.config();
connectDB();

const openai = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1"
});

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);

/* =========================
   🧠 FALLBACK ITEMS
========================= */
function generateSmartItems() {
  return [
    { name: "Paneer", type: "DAIRY", price: 120, match: "100%", reason: "South Indian + Vegetarian", outOfGoal: false },
    { name: "Tofu", type: "PROTEIN", price: 80, match: "95%", reason: "High protein, vegetarian", outOfGoal: false },
    { name: "Curry Leaves", type: "SPICES", price: 20, match: "100%", reason: "South Indian staple", outOfGoal: false },
    { name: "Greek Yogurt", type: "DAIRY", price: 60, match: "90%", reason: "Probiotic, high protein", outOfGoal: false },
    { name: "Urad Dal", type: "GRAINS", price: 90, match: "100%", reason: "South Indian staple", outOfGoal: false },
    { name: "Spinach", type: "VEGETABLES", price: 30, match: "95%", reason: "Seasonal greens", outOfGoal: false },
    { name: "Chickpeas", type: "LEGUMES", price: 50, match: "90%", reason: "Protein-rich legume", outOfGoal: false },
    { name: "Brown Rice", type: "GRAINS", price: 80, match: "85%", reason: "Whole grain", outOfGoal: false },
    { name: "Coconut Oil", type: "OIL", price: 90, match: "95%", reason: "South Indian cooking", outOfGoal: false },
    { name: "Turmeric", type: "SPICES", price: 25, match: "100%", reason: "Anti-inflammatory spice", outOfGoal: false },
    { name: "Coriander Seeds", type: "SPICES", price: 18, match: "98%", reason: "Essential spice", outOfGoal: false },
    { name: "Mustard Seeds", type: "SPICES", price: 15, match: "98%", reason: "South Indian tempering", outOfGoal: false }
  ];
}

/* helper: clean and extract JSON from AI response */
function extractJSON(raw) {
  raw = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) return match[0];
  return raw;
}

/* =========================
   🤖 AI RECOMMEND — two parallel calls, merged for 40+ items
========================= */
app.post("/api/recommend", async (req, res) => {
  try {
    const { diet, cuisine, allergies, habits, season, location, currency, goals } = req.body;
    const currencySymbol = currency || "₹";
    const goalType = goals?.goalType || "maintain";
    const estimatedBodyFat = goals?.estimatedBodyFat;
    const currentWeight = goals?.currentWeight;
    const weightGoal = goals?.weightGoal;
    const bodyFatGoal = goals?.bodyFatGoal;

    const goalLine = goalType === "lose_weight"
      ? "Lose Weight"
      : goalType === "gain_muscle"
      ? "Gain Muscle"
      : "Maintain";

    const buildPrompt = (batchHint) => `Generate exactly 20 UNIQUE grocery items for this user. ${batchHint}

User: Diet=${diet}, Cuisine=${cuisine}, Allergies=${allergies || "none"}, Habits=${Array.isArray(habits) ? habits.join(", ") : habits}, Season=${season || "unknown"}, Location=${location || "India"}, Currency=${currencySymbol}, Goal=${goalLine}${currentWeight ? `, Weight=${currentWeight}kg` : ""}${weightGoal ? `, Target=${weightGoal}kg` : ""}${bodyFatGoal ? `, BF%Goal=${bodyFatGoal}%` : ""}${estimatedBodyFat ? `, EstBF=${estimatedBodyFat}%` : ""}

Rules: No repeats. No allergens. Seasonal. Mix categories. Realistic ${currencySymbol} prices. Every item MUST have "match" as a percentage string like "95%". If goal is Lose Weight: outOfGoal=true for high-cal/fried/sugary. If Gain Muscle: outOfGoal=true for zero-protein items. Otherwise outOfGoal=false.

Return ONLY valid JSON, nothing else:
{"items":[{"name":"Paneer","type":"DAIRY","price":120,"match":"97%","reason":"South Indian + Vegetarian","outOfGoal":false}]}`;

    const callAI = (batchHint) =>
      openai.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: "You return ONLY valid JSON. No markdown. No explanation." },
          { role: "user", content: buildPrompt(batchHint) }
        ],
      });

    const [res1, res2] = await Promise.allSettled([
      callAI("Focus on: vegetables, leafy greens, dairy, grains, lentils, flour, rice, spices, oils, herbs."),
      callAI("Focus on: fruits, nuts, proteins, eggs, snacks, beverages, condiments, sauces, dried goods, supplements.")
    ]);

    const parseItems = (settled) => {
      if (settled.status !== "fulfilled") return [];
      try {
        const raw = extractJSON(settled.value.choices[0].message.content);
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed.items) ? parsed.items : [];
      } catch (e) {
        return [];
      }
    };

    const batch1 = parseItems(res1);
    const batch2 = parseItems(res2);

    const seen = new Set();
    const merged = [...batch1, ...batch2].filter(item => {
      const key = (item.name || "").toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    if (merged.length === 0) return res.json(generateSmartItems());
    res.json(merged);

  } catch (err) {
    console.error("AI RECOMMEND ERROR:", err.message);
    res.json(generateSmartItems());
  }
});

/* =========================
   🍔 FAST FOOD — two parallel calls, merged for 40+ items
========================= */
app.post("/api/fastfood", async (req, res) => {
  try {
    const { cuisine, diet, allergies, location, season, currency, goals } = req.body;
    const currencySymbol = currency || "₹";
    const goalType = goals?.goalType || "maintain";
    const estimatedBodyFat = goals?.estimatedBodyFat;
    const weightGoal = goals?.weightGoal;
    const bodyFatGoal = goals?.bodyFatGoal;

    const goalLine = goalType === "lose_weight"
      ? "Lose Weight"
      : goalType === "gain_muscle"
      ? "Gain Muscle"
      : "Maintain";

    const buildPrompt = (batchHint) => `Generate exactly 20 UNIQUE fast food / restaurant items for this user. ${batchHint}

User: Cuisine=${cuisine}, Diet=${diet}, Allergies=${allergies || "none"}, Location=${location || "India"}, Season=${season || "unknown"}, Currency=${currencySymbol}, Goal=${goalLine}${weightGoal ? `, Target=${weightGoal}kg` : ""}${bodyFatGoal ? `, BF%Goal=${bodyFatGoal}%` : ""}${estimatedBodyFat ? `, EstBF=${estimatedBodyFat}%` : ""}

Rules: No repeats. Respect diet+allergies. Mix: burgers, wraps, rolls, biryanis, pizzas, sandwiches, noodles, street food. Realistic ${currencySymbol} prices. Every item MUST have "match" as percentage string like "96%". If Lose Weight: outOfGoal=true for fried/creamy/heavy. If Gain Muscle: outOfGoal=true for zero-protein. Otherwise outOfGoal=false.

Return ONLY valid JSON, nothing else:
{"items":[{"name":"Paneer Tikka Wrap","type":"WRAP","price":180,"match":"96%","reason":"North Indian + Vegetarian","outOfGoal":false}]}`;

    const callAI = (batchHint) =>
      openai.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: "You return ONLY valid JSON. No markdown. No explanation." },
          { role: "user", content: buildPrompt(batchHint) }
        ],
      });

    const [res1, res2] = await Promise.allSettled([
      callAI("Focus on: burgers, pizzas, wraps, rolls, sandwiches, pasta, continental items."),
      callAI("Focus on: biryanis, street food, noodles, momos, chaat, dosa, local specialties, desserts.")
    ]);

    const parseItems = (settled) => {
      if (settled.status !== "fulfilled") return [];
      try {
        const raw = extractJSON(settled.value.choices[0].message.content);
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed.items) ? parsed.items : [];
      } catch (e) {
        return [];
      }
    };

    const batch1 = parseItems(res1);
    const batch2 = parseItems(res2);

    const seen = new Set();
    const merged = [...batch1, ...batch2].filter(item => {
      const key = (item.name || "").toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    if (merged.length === 0) return res.status(500).json({ error: "No items generated" });
    res.json(merged);

  } catch (err) {
    console.error("FASTFOOD ERROR:", err.message);
    res.status(500).json({ error: "Fast food fetch failed" });
  }
});

/* =========================
   🗓 MEAL PLAN
========================= */
app.post("/api/mealplan", async (req, res) => {
  try {
    const { diet, cuisine, allergies, habits, season, location } = req.body;

    const response = await openai.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: "Return ONLY valid JSON. No explanations. No markdown." },
        {
          role: "user",
          content: `
Generate a 7-day meal plan for this user.

User Profile:
Diet: ${diet}
Cuisine: ${cuisine}
Allergies: ${allergies}
Habits: ${habits}
Current Season: ${season || "unknown"}
Location: ${location || "India"}

Rules:
- All meals must respect diet and allergies strictly
- Use seasonal ingredients where possible
- Meals should reflect cuisine background
- Vary meals across days (no repetition)
- Each day must have exactly 3 meals: breakfast, lunch, dinner
- Ingredients list should be flat, grocery-ready items (no quantities)

Return format:
{
  "plan": [
    {
      "day": "Monday",
      "breakfast": "Masala Dosa",
      "lunch": "Sambar Rice with Papad",
      "dinner": "Paneer Butter Masala with Roti",
      "ingredients": ["Dosa batter", "Potato", "Mustard seeds", "Sambar powder", "Paneer", "Butter", "Roti flour"]
    }
  ]
}
`
        }
      ],
    });

    let raw = extractJSON(response.choices[0].message.content);
    let parsed;
    try { parsed = JSON.parse(raw); } catch (e) {
      return res.status(500).json({ error: "Failed to parse meal plan" });
    }
    if (!parsed.plan) return res.status(500).json({ error: "No plan generated" });
    res.json(parsed);

  } catch (err) {
    console.error("MEAL PLAN ERROR:", err.message);
    res.status(500).json({ error: "Meal plan generation failed" });
  }
});

/* =========================
   💾 SAVE PROFILE
========================= */
app.post("/api/profile/save", async (req, res) => {
  try {
    const { userId, profile } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "Missing userId" });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { profile },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user.profile);

  } catch (err) {
    console.error("SAVE ERROR:", err);
    res.status(500).json({ error: "Failed to save profile" });
  }
});

/* =========================
   📥 LOAD PROFILE
========================= */
app.get("/api/profile/:userId", async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user.profile || {});

  } catch (err) {
    console.error("LOAD ERROR:", err);
    res.status(500).json({ error: "Failed to load profile" });
  }
});

/* =========================
   🏠 ROOT
========================= */
app.get("/", (req, res) => {
  res.send("API running 🚀");
});

/* =========================
   🚀 SERVER
========================= */
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});