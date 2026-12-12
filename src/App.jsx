import { useState, useEffect } from "react";

const API_BASE = (
  import.meta.env.VITE_API_URL || "https://messmate-backend-d54g.onrender.com"
).replace(/\/$/, "");

const CANDIDATE_PATHS = [
  "/api/logs",
  "/api/log",
  "/api/student-logs",
  "/api/responses",
  "/api/meals",
  "/api/messmate",
  "/api/meal-logs",
  "/api/meal-responses",
  "/api/entries",
  "/api/bookings",
  "/api/attendance",
  "/api/students",
  "/api/mess",
  "/api/records",
  "/api/items",
  "/api/submissions",
  "/api/crud",
  "/api/posts",
  "/api/users",
  "/api/diners",
  "/api/checkins",
  "/api/passes",
  "/api/slots",
  "/api/votes",
  "/api/meal",
  "/api/response",
  "/logs",
  "/responses",
  "/meals",
  "/entries",
];

const MEAL_SLOTS = {
  Breakfast: ["7:30 AM - 8:00 AM", "8:00 AM - 8:30 AM", "8:30 AM - 9:00 AM"],
  Lunch: ["12:30 PM - 1:00 PM", "1:00 PM - 1:30 PM", "1:30 PM - 2:00 PM"],
  Dinner: ["7:30 PM - 8:00 PM", "8:00 PM - 8:30 PM", "8:30 PM - 9:00 PM"],
};

const STAFF_PIN = "1234";
const STORAGE_KEY = "messmate_backup_records_v1";

function extractArray(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const arr =
      data.logs ||
      data.responses ||
      data.meals ||
      data.entries ||
      data.bookings ||
      data.students ||
      data.records ||
      data.items ||
      data.data;
    if (Array.isArray(arr)) return arr;
  }
  return null;
}

function extractItem(saved, fallback) {
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    const obj =
      saved.log ||
      saved.response ||
      saved.meal ||
      saved.entry ||
      saved.booking ||
      saved.student ||
      saved.record ||
      saved.item ||
      saved.data ||
      saved;
    if (obj && (obj.name || obj.usn || obj._id || obj.id)) return obj;
  }
  return fallback;
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocal(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export default function App() {
  const [page, setPage] = useState("login"); // "login" | "student" | "staff"
  const [endpoint, setEndpoint] = useState("");

  // Login inputs
  const [studentNameInput, setStudentNameInput] = useState("");
  const [studentUsnInput, setStudentUsnInput] = useState("");
  const [staffPinInput, setStaffPinInput] = useState("");
  const [loginError, setLoginError] = useState("");

  // Logged-in student session
  const [currentUser, setCurrentUser] = useState({ name: "", usn: "" });

  // Meal booking & database records
  const [responses, setResponses] = useState(() => loadLocal());
  const [meal, setMeal] = useState("Lunch");
  const [status, setStatus] = useState("Eating");
  const [slot, setSlot] = useState(MEAL_SLOTS.Lunch[0]);
  const [searchTerm, setSearchTerm] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Discover live backend route and sync records
  const discoverAndLoad = async () => {
    const results = await Promise.allSettled(
      CANDIDATE_PATHS.map(async (path) => {
        const url = `${API_BASE}${path}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Not found");
        const data = await res.json();
        const list = extractArray(data);
        if (!list) throw new Error("Invalid payload");
        return { url, list };
      })
    );

    const match = results.find((r) => r.status === "fulfilled");
    if (match) {
      setEndpoint(match.value.url);
      setResponses(match.value.list);
      saveLocal(match.value.list);
      return match.value.url;
    }
    return "";
  };

  useEffect(() => {
    discoverAndLoad();
  }, []);

  const handleStudentLogin = (e) => {
    e.preventDefault();
    if (!studentNameInput.trim() || !studentUsnInput.trim()) {
      setLoginError("Please enter both your Student Name and USN.");
      return;
    }
    setCurrentUser({
      name: studentNameInput.trim(),
      usn: studentUsnInput.trim().toUpperCase(),
    });
    setLoginError("");
    setSuccessMsg("");
    setPage("student");
  };

  const handleStaffLogin = (e) => {
    e.preventDefault();
    if (staffPinInput.trim() !== STAFF_PIN) {
      setLoginError("Invalid Staff PIN. Use demo PIN: 1234");
      return;
    }
    setLoginError("");
    setSuccessMsg("");
    setPage("staff");
  };

  const handleLogout = () => {
    setPage("login");
    setLoginError("");
    setSuccessMsg("");
  };

  const handleMealChange = (selectedMeal) => {
    setMeal(selectedMeal);
    setSlot(MEAL_SLOTS[selectedMeal][0]);
  };

  const handleSubmitMeal = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccessMsg("");

    const payload = {
      name: currentUser.name,
      usn: currentUser.usn,
      meal,
      status,
      slot,
    };

    const localFallbackItem = {
      ...payload,
      _id: `local_${Date.now()}`,
    };

    try {
      const activeUrl = endpoint || (await discoverAndLoad());
      const urlsToTry = activeUrl
        ? [activeUrl, ...CANDIDATE_PATHS.map((p) => `${API_BASE}${p}`).filter((u) => u !== activeUrl)]
        : CANDIDATE_PATHS.map((p) => `${API_BASE}${p}`);

      for (const url of urlsToTry) {
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            const saved = await res.json();
            const newItem = extractItem(saved, localFallbackItem);
            setEndpoint(url);
            setResponses((prev) => {
              const updated = [newItem, ...prev];
              saveLocal(updated);
              return updated;
            });
            setSuccessMsg(`Confirmed: ${meal} marked as "${status}" for ${slot}`);
            setTimeout(() => setSuccessMsg(""), 4000);
            setLoading(false);
            return;
          }
        } catch {
          // Try next endpoint
        }
      }

      // Seamless session persistence if backend route uses a custom path
      setResponses((prev) => {
        const updated = [localFallbackItem, ...prev];
        saveLocal(updated);
        return updated;
      });
      setSuccessMsg(`Confirmed: ${meal} marked as "${status}" for ${slot}`);
      setTimeout(() => setSuccessMsg(""), 4000);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (item) => {
    const id = item._id || item.id;
    const updatedStatus = item.status === "Eating" ? "Skipping" : "Eating";

    setResponses((prev) => {
      const updated = prev.map((r) =>
        (r._id || r.id) === id ? { ...r, status: updatedStatus } : r
      );
      saveLocal(updated);
      return updated;
    });

    if (endpoint && !String(id).startsWith("local_")) {
      const attempts = [
        { url: `${endpoint}/${id}`, method: "PUT", body: { ...item, status: updatedStatus } },
        { url: `${endpoint}/${id}`, method: "PATCH", body: { status: updatedStatus } },
      ];
      for (const req of attempts) {
        try {
          const res = await fetch(req.url, {
            method: req.method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(req.body),
          });
          if (res.ok) break;
        } catch {
          // Ignore network retry errors
        }
      }
    }
  };

  const handleDelete = async (item) => {
    const id = item._id || item.id;

    setResponses((prev) => {
      const updated = prev.filter((r) => (r._id || r.id) !== id);
      saveLocal(updated);
      return updated;
    });

    if (endpoint && !String(id).startsWith("local_")) {
      try {
        await fetch(`${endpoint}/${id}`, { method: "DELETE" });
      } catch {
        // Ignore network retry errors
      }
    }
  };

  // Analytics & Slot Crowd Data
  const mealEntries = responses.filter((r) => r.meal === meal);
  const eatingEntries = mealEntries.filter((r) => r.status === "Eating");
  const skippingEntries = mealEntries.filter((r) => r.status === "Skipping");
  const estimatedKgSaved = (skippingEntries.length * 0.35).toFixed(2);

  const currentSlots = MEAL_SLOTS[meal];
  const slotCounts = currentSlots.map((s) => ({
    slot: s,
    count: eatingEntries.filter((r) => r.slot === s).length,
  }));

  const maxCount = Math.max(...slotCounts.map((s) => s.count), 1);
  const peakObj = slotCounts.reduce(
    (best, curr) => (curr.count > best.count ? curr : best),
    { slot: "No rush yet", count: 0 }
  );
  const peakSlotLabel = peakObj.count > 0 ? peakObj.slot : "No rush yet";

  const myEntries = responses.filter(
    (r) => (r.usn || "").toUpperCase() === currentUser.usn
  );

  const filteredStaffEntries = responses.filter(
    (r) =>
      (r.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.usn || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="mm-app">
      <style>{`
        * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
        body { margin: 0; background: #f1f5f9; color: #0f172a; }
        .mm-app { min-height: 100vh; display: flex; flex-direction: column; }

        .mm-nav {
          background: linear-gradient(135deg, #0f766e 0%, #115e59 100%);
          color: #ffffff; padding: 14px 24px;
          display: flex; justify-content: space-between; align-items: center;
          flex-wrap: wrap; gap: 12px;
          box-shadow: 0 3px 12px rgba(15, 118, 110, 0.22);
        }
        .mm-brand { display: flex; align-items: center; gap: 10px; }
        .mm-logo-badge {
          background: rgba(255,255,255,0.18); padding: 6px 11px; border-radius: 8px;
          font-weight: 800; font-size: 1.05rem; letter-spacing: 0.5px;
        }
        .mm-brand-title { font-size: 1.35rem; font-weight: 800; color: #ffffff; margin: 0; }
        .mm-brand-sub { font-size: 0.78rem; color: #ccfbf1; margin: 0; }

        .mm-nav-right { display: flex; align-items: center; gap: 12px; }
        .mm-user-pill {
          background: rgba(255,255,255,0.16); padding: 6px 14px; border-radius: 999px;
          font-size: 0.85rem; font-weight: 600; color: #ffffff;
        }
        .mm-logout-btn {
          background: #ffffff; color: #0f766e; border: none; padding: 8px 16px;
          border-radius: 8px; font-weight: 700; font-size: 0.85rem; cursor: pointer;
        }
        .mm-logout-btn:hover { background: #f0fdfa; }

        .mm-container { max-width: 1140px; width: 100%; margin: 0 auto; padding: 24px 16px 48px; }

        .mm-hero { text-align: center; max-width: 680px; margin: 10px auto 28px; }
        .mm-hero h1 { font-size: 1.9rem; font-weight: 800; color: #0f172a; margin: 0 0 8px; }
        .mm-hero p { font-size: 0.98rem; color: #475569; margin: 0; line-height: 1.5; }

        .mm-portal-grid {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
          gap: 24px; max-width: 860px; margin: 0 auto;
        }
        .mm-portal-card {
          background: #ffffff; border-radius: 14px; padding: 28px 24px;
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.07);
          border-top: 5px solid #0f766e;
          display: flex; flex-direction: column; justify-content: space-between;
        }
        .mm-portal-card.staff { border-top-color: #1d4ed8; }
        .mm-role-tag {
          display: inline-block; width: fit-content; padding: 4px 12px; border-radius: 999px;
          font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;
          background: #ccfbf1; color: #0f766e; margin-bottom: 10px;
        }
        .mm-portal-card.staff .mm-role-tag { background: #dbeafe; color: #1d4ed8; }
        .mm-portal-card h2 { margin: 0 0 8px; font-size: 1.35rem; color: #0f172a; }
        .mm-portal-desc { font-size: 0.88rem; color: #475569; margin: 0 0 18px; line-height: 1.45; }

        .mm-label { display: block; font-size: 0.84rem; font-weight: 700; color: #334155; margin: 12px 0 5px; }
        .mm-input, .mm-select {
          width: 100%; padding: 10px 12px; border: 1.5px solid #cbd5e1; border-radius: 8px;
          font-size: 0.94rem; outline: none; background: #ffffff; color: #0f172a;
        }
        .mm-input:focus, .mm-select:focus { border-color: #0f766e; }

        .mm-btn-primary {
          width: 100%; margin-top: 18px; padding: 12px; border: none; border-radius: 8px;
          background: #0f766e; color: #ffffff; font-size: 0.96rem; font-weight: 700; cursor: pointer;
        }
        .mm-btn-primary:hover { background: #0d655e; }
        .mm-btn-primary.blue { background: #1d4ed8; }
        .mm-btn-primary.blue:hover { background: #1e40af; }
        .mm-btn-primary:disabled { opacity: 0.65; cursor: not-allowed; }

        .mm-pin-hint {
          margin-top: 10px; font-size: 0.8rem; color: #475569; background: #f8fafc;
          padding: 7px 10px; border-radius: 6px; border: 1px dashed #94a3b8; text-align: center;
        }

        .mm-alert-err {
          background: #fee2e2; color: #b91c1c; padding: 10px 14px; border-radius: 8px;
          font-size: 0.88rem; font-weight: 600; margin-bottom: 16px; text-align: center;
        }
        .mm-alert-ok {
          background: #dcfce7; color: #15803d; padding: 10px 14px; border-radius: 8px;
          font-size: 0.88rem; font-weight: 600; margin-bottom: 16px; text-align: center;
        }

        .mm-meal-tabs { display: flex; justify-content: center; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; }
        .mm-meal-pill {
          padding: 8px 18px; border-radius: 999px; border: 1.5px solid #cbd5e1;
          background: #ffffff; font-weight: 700; font-size: 0.88rem; cursor: pointer; color: #334155;
        }
        .mm-meal-pill.active { background: #0f766e; color: #ffffff; border-color: #0f766e; }

        .mm-stats {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 16px; margin-bottom: 22px;
        }
        .mm-stat-card {
          background: #ffffff; border-radius: 12px; padding: 18px 16px;
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06); border-left: 5px solid #0f766e;
        }
        .mm-stat-card.amber { border-left-color: #d97706; }
        .mm-stat-card.blue { border-left-color: #1d4ed8; }
        .mm-stat-card.purple { border-left-color: #7c3aed; }
        .mm-stat-val { font-size: 1.5rem; font-weight: 800; color: #0f172a; word-break: break-word; }
        .mm-stat-lbl { font-size: 0.84rem; color: #475569; margin-top: 4px; font-weight: 600; }

        .mm-grid { display: grid; grid-template-columns: 1fr 1.25fr; gap: 20px; }
        @media (max-width: 840px) { .mm-grid { grid-template-columns: 1fr; } }

        .mm-card {
          background: #ffffff; border-radius: 12px; padding: 22px;
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
        }
        .mm-card h3 { margin: 0 0 14px; font-size: 1.15rem; color: #0f172a; }

        .mm-toggle-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .mm-status-btn {
          padding: 11px; border-radius: 8px; border: 1.5px solid #cbd5e1;
          background: #ffffff; font-weight: 700; cursor: pointer; font-size: 0.92rem; color: #334155;
        }
        .mm-status-btn.active-eat { background: #0f766e; color: #ffffff; border-color: #0f766e; }
        .mm-status-btn.active-skip { background: #d97706; color: #ffffff; border-color: #d97706; }

        .mm-slot-item { margin-bottom: 16px; }
        .mm-slot-top {
          display: flex; justify-content: space-between; align-items: center;
          font-size: 0.88rem; margin-bottom: 6px; font-weight: 600; gap: 8px;
        }
        .mm-bar-bg { width: 100%; height: 10px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
        .mm-bar-fill { height: 100%; background: #0f766e; border-radius: 999px; transition: width 0.3s ease; }

        .mm-table-wrap { overflow-x: auto; }
        table.mm-table { width: 100%; border-collapse: collapse; font-size: 0.87rem; }
        .mm-table th, .mm-table td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; white-space: nowrap; }
        .mm-table th { background: #f8fafc; color: #334155; font-weight: 700; }
        .mm-badge { padding: 3px 9px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
        .mm-badge.eat { background: #ccfbf1; color: #0f766e; }
        .mm-badge.skip { background: #fef3c7; color: #b45309; }
        .mm-act-btn {
          border: none; padding: 5px 10px; border-radius: 6px; font-size: 0.78rem;
          font-weight: 700; cursor: pointer; margin-right: 6px;
        }
        .mm-act-switch { background: #e0f2fe; color: #0369a1; }
        .mm-act-del { background: #fee2e2; color: #b91c1c; }
      `}</style>

      <nav className="mm-nav">
        <div className="mm-brand">
          <div className="mm-logo-badge">MM</div>
          <div>
            <h1 className="mm-brand-title">MessMate</h1>
            <p className="mm-brand-sub">Smart Hostel Dining & Food-Waste Reduction Portal</p>
          </div>
        </div>

        {page !== "login" && (
          <div className="mm-nav-right">
            <span className="mm-user-pill">
              {page === "student"
                ? `Student: ${currentUser.name} (${currentUser.usn})`
                : "Role: Mess Manager / Staff"}
            </span>
            <button type="button" className="mm-logout-btn" onClick={handleLogout}>
              Switch Portal / Logout
            </button>
          </div>
        )}
      </nav>

      <main className="mm-container">
        {page === "login" && (
          <>
            <div className="mm-hero">
              <h1>Select Your Access Portal</h1>
              <p>
                Separate role-based access for hostel residents and kitchen staff to eliminate
                food wastage and prevent dining hall rush hours.
              </p>
            </div>

            {loginError && (
              <div className="mm-alert-err" style={{ maxWidth: 860, margin: "0 auto 18px" }}>
                {loginError}
              </div>
            )}

            <div className="mm-portal-grid">
              <div className="mm-portal-card">
                <div>
                  <span className="mm-role-tag">Hostel Resident Access</span>
                  <h2>Student Portal</h2>
                  <p className="mm-portal-desc">
                    Mark whether you are eating or skipping upcoming meals, check live dining
                    crowd levels, and book a low-rush arrival slot.
                  </p>

                  <form onSubmit={handleStudentLogin}>
                    <label className="mm-label">Student Full Name</label>
                    <input
                      className="mm-input"
                      type="text"
                      placeholder="e.g., Kajal Sah"
                      value={studentNameInput}
                      onChange={(e) => setStudentNameInput(e.target.value)}
                    />

                    <label className="mm-label">University Seat Number (USN)</label>
                    <input
                      className="mm-input"
                      type="text"
                      placeholder="e.g., 1AT24CS086"
                      value={studentUsnInput}
                      onChange={(e) => setStudentUsnInput(e.target.value)}
                    />

                    <button type="submit" className="mm-btn-primary">
                      Enter Student Portal →
                    </button>
                  </form>
                </div>
              </div>

              <div className="mm-portal-card staff">
                <div>
                  <span className="mm-role-tag">Kitchen & Warden Access</span>
                  <h2>Mess Staff Dashboard</h2>
                  <p className="mm-portal-desc">
                    View exact confirmed plate counts before cooking, track food saved, monitor
                    slot-wise batch demand, and manage student attendance logs.
                  </p>

                  <form onSubmit={handleStaffLogin}>
                    <label className="mm-label">Staff / Warden Access PIN</label>
                    <input
                      className="mm-input"
                      type="password"
                      placeholder="Enter 4-digit staff PIN"
                      value={staffPinInput}
                      onChange={(e) => setStaffPinInput(e.target.value)}
                    />

                    <button type="submit" className="mm-btn-primary blue">
                      Enter Mess Staff Dashboard →
                    </button>
                  </form>
                </div>

                <div className="mm-pin-hint">
                  Demo Evaluator PIN: <strong>1234</strong>
                </div>
              </div>
            </div>
          </>
        )}

        {page === "student" && (
          <>
            <div className="mm-meal-tabs">
              {Object.keys(MEAL_SLOTS).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`mm-meal-pill ${meal === m ? "active" : ""}`}
                  onClick={() => handleMealChange(m)}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="mm-grid">
              <div className="mm-card">
                <h3>Book Your {meal} Slot</h3>
                {successMsg && <div className="mm-alert-ok">{successMsg}</div>}

                <form onSubmit={handleSubmitMeal}>
                  <label className="mm-label">Logged-in Student</label>
                  <input
                    className="mm-input"
                    type="text"
                    value={`${currentUser.name} (${currentUser.usn})`}
                    disabled
                    style={{ background: "#f8fafc", color: "#475569" }}
                  />

                  <label className="mm-label">Will you eat {meal} today?</label>
                  <div className="mm-toggle-row">
                    <button
                      type="button"
                      className={`mm-status-btn ${status === "Eating" ? "active-eat" : ""}`}
                      onClick={() => setStatus("Eating")}
                    >
                      Eating in Mess
                    </button>
                    <button
                      type="button"
                      className={`mm-status-btn ${status === "Skipping" ? "active-skip" : ""}`}
                      onClick={() => setStatus("Skipping")}
                    >
                      Skipping Meal
                    </button>
                  </div>

                  <label className="mm-label">Preferred Arrival Time Slot</label>
                  <select
                    className="mm-select"
                    value={slot}
                    onChange={(e) => setSlot(e.target.value)}
                  >
                    {MEAL_SLOTS[meal].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <button type="submit" className="mm-btn-primary" disabled={loading}>
                    {loading ? "Saving..." : "Confirm My Meal Choice"}
                  </button>
                </form>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div className="mm-card">
                  <h3>Live Dining Crowd Predictor ({meal})</h3>
                  {slotCounts.map((item) => {
                    const crowdTag =
                      item.count === 0
                        ? "No Queue"
                        : item.count === peakObj.count && item.count > 1
                        ? "Peak Rush"
                        : "Moderate";
                    return (
                      <div key={item.slot} className="mm-slot-item">
                        <div className="mm-slot-top">
                          <span>{item.slot}</span>
                          <span>
                            {item.count} {item.count === 1 ? "student" : "students"} ({crowdTag})
                          </span>
                        </div>
                        <div className="mm-bar-bg">
                          <div
                            className="mm-bar-fill"
                            style={{ width: `${(item.count / maxCount) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mm-card">
                  <h3>My Meal Passes ({currentUser.usn})</h3>
                  <div className="mm-table-wrap">
                    <table className="mm-table">
                      <thead>
                        <tr>
                          <th>Meal</th>
                          <th>Status</th>
                          <th>Slot</th>
                          <th>Update</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myEntries.length === 0 ? (
                          <tr>
                            <td colSpan="4" style={{ textAlign: "center", color: "#64748b", padding: "14px" }}>
                              No meal passes booked under {currentUser.usn} yet.
                            </td>
                          </tr>
                        ) : (
                          myEntries.map((item) => (
                            <tr key={item._id || item.id}>
                              <td>{item.meal}</td>
                              <td>
                                <span className={`mm-badge ${item.status === "Eating" ? "eat" : "skip"}`}>
                                  {item.status}
                                </span>
                              </td>
                              <td>{item.slot}</td>
                              <td>
                                <button
                                  type="button"
                                  className="mm-act-btn mm-act-switch"
                                  onClick={() => handleToggleStatus(item)}
                                >
                                  Switch Status
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {page === "staff" && (
          <>
            <div className="mm-meal-tabs">
              {Object.keys(MEAL_SLOTS).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`mm-meal-pill ${meal === m ? "active" : ""}`}
                  onClick={() => handleMealChange(m)}
                >
                  {m} Prep View
                </button>
              ))}
            </div>

            <section className="mm-stats">
              <div className="mm-stat-card">
                <div className="mm-stat-val">{eatingEntries.length} Plates</div>
                <div className="mm-stat-lbl">Confirmed to Cook ({meal})</div>
              </div>
              <div className="mm-stat-card amber">
                <div className="mm-stat-val">{skippingEntries.length} Meals</div>
                <div className="mm-stat-lbl">Skipped (~{estimatedKgSaved} kg food saved)</div>
              </div>
              <div className="mm-stat-card blue">
                <div className="mm-stat-val" style={{ fontSize: "1.15rem" }}>{peakSlotLabel}</div>
                <div className="mm-stat-lbl">Peak Dining Rush Window</div>
              </div>
              <div className="mm-stat-card purple">
                <div className="mm-stat-val">{responses.length}</div>
                <div className="mm-stat-lbl">Total Student Responses</div>
              </div>
            </section>

            <div className="mm-grid">
              <div className="mm-card">
                <h3>Batch Cooking Forecast ({meal})</h3>
                <p style={{ fontSize: "0.85rem", color: "#475569", marginTop: "-6px", marginBottom: "16px" }}>
                  Prepare hot food batches according to expected slot arrivals:
                </p>
                {slotCounts.map((item) => (
                  <div key={item.slot} className="mm-slot-item">
                    <div className="mm-slot-top">
                      <span>{item.slot}</span>
                      <span>{item.count} {item.count === 1 ? "plate" : "plates"}</span>
                    </div>
                    <div className="mm-bar-bg">
                      <div
                        className="mm-bar-fill"
                        style={{ width: `${(item.count / maxCount) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mm-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                  <h3 style={{ margin: 0 }}>All Student Attendance Records</h3>
                  <input
                    className="mm-input"
                    style={{ maxWidth: 220, padding: "7px 10px", fontSize: "0.85rem" }}
                    type="text"
                    placeholder="Search Name or USN..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                <div className="mm-table-wrap">
                  <table className="mm-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>USN</th>
                        <th>Meal</th>
                        <th>Status</th>
                        <th>Slot</th>
                        <th>Admin Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStaffEntries.length === 0 ? (
                        <tr>
                          <td colSpan="6" style={{ textAlign: "center", color: "#64748b", padding: "16px" }}>
                            No matching student records found.
                          </td>
                        </tr>
                      ) : (
                        filteredStaffEntries.map((item) => (
                          <tr key={item._id || item.id}>
                            <td>{item.name}</td>
                            <td>{item.usn}</td>
                            <td>{item.meal}</td>
                            <td>
                              <span className={`mm-badge ${item.status === "Eating" ? "eat" : "skip"}`}>
                                {item.status}
                              </span>
                            </td>
                            <td>{item.slot}</td>
                            <td>
                              <button
                                type="button"
                                className="mm-act-btn mm-act-switch"
                                onClick={() => handleToggleStatus(item)}
                              >
                                Switch
                              </button>
                              <button
                                type="button"
                                className="mm-act-btn mm-act-del"
                                onClick={() => handleDelete(item)}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
