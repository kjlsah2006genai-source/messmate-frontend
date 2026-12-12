import { useState, useEffect } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
// Note: If your backend route uses /api/meals instead of /api/responses, update the path below:
const ENDPOINT = `${API_BASE}/api/responses`;

const MEAL_SLOTS = {
  Breakfast: ["7:30 AM - 8:00 AM", "8:00 AM - 8:30 AM", "8:30 AM - 9:00 AM"],
  Lunch: ["12:30 PM - 1:00 PM", "1:00 PM - 1:30 PM", "1:30 PM - 2:00 PM"],
  Dinner: ["7:30 PM - 8:00 PM", "8:00 PM - 8:30 PM", "8:30 PM - 9:00 PM"],
};

export default function App() {
  const [activeView, setActiveView] = useState("student"); // "student" | "staff"
  const [responses, setResponses] = useState([]);
  const [name, setName] = useState("");
  const [usn, setUsn] = useState("");
  const [meal, setMeal] = useState("Lunch");
  const [status, setStatus] = useState("Eating");
  const [slot, setSlot] = useState(MEAL_SLOTS.Lunch[0]);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchResponses = async () => {
    try {
      const res = await fetch(ENDPOINT);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setResponses(Array.isArray(data) ? data : data.responses || data.data || []);
      setError("");
    } catch {
      setError("Network error while connecting to server.");
    }
  };

  useEffect(() => {
    fetchResponses();
  }, []);

  const handleMealChange = (selectedMeal) => {
    setMeal(selectedMeal);
    setSlot(MEAL_SLOTS[selectedMeal][0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !usn.trim()) {
      setError("Please enter both Student Name and USN.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccessMsg("");

    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          usn: usn.trim().toUpperCase(),
          meal,
          status,
          slot,
        }),
      });

      if (!res.ok) throw new Error("Failed to save");
      const saved = await res.json();
      const newItem = saved.response || saved.data || saved;

      setResponses((prev) => [newItem, ...prev]);
      setName("");
      setUsn("");
      setSuccessMsg(`Meal response saved for ${meal} (${status})!`);
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch {
      setError("Network error while saving response.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (item) => {
    const id = item._id || item.id;
    const updatedStatus = item.status === "Eating" ? "Skipping" : "Eating";
    try {
      const res = await fetch(`${ENDPOINT}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...item, status: updatedStatus }),
      });
      if (!res.ok) throw new Error("Update failed");
      setResponses((prev) =>
        prev.map((r) => ((r._id || r.id) === id ? { ...r, status: updatedStatus } : r))
      );
    } catch {
      setError("Network error while updating status.");
    }
  };

  const handleDelete = async (item) => {
    const id = item._id || item.id;
    try {
      const res = await fetch(`${ENDPOINT}/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setResponses((prev) => prev.filter((r) => (r._id || r.id) !== id));
    } catch {
      setError("Network error while deleting entry.");
    }
  };

  // Calculations for the currently selected meal
  const mealEntries = responses.filter((r) => r.meal === meal);
  const eatingEntries = mealEntries.filter((r) => r.status === "Eating");
  const skippingEntries = mealEntries.filter((r) => r.status === "Skipping");

  const currentSlots = MEAL_SLOTS[meal];
  const slotCounts = currentSlots.map((s) => ({
    slot: s,
    count: eatingEntries.filter((r) => r.slot === s).length,
  }));

  const maxCount = Math.max(...slotCounts.map((s) => s.count), 1);
  const peakObj = slotCounts.reduce(
    (best, curr) => (curr.count > best.count ? curr : best),
    { slot: "No crowd yet", count: 0 }
  );
  const peakSlotLabel = peakObj.count > 0 ? peakObj.slot : "No crowd yet";

  return (
    <div className="mm-page">
      <style>{`
        * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
        body { margin: 0; background: #f1f5f9; color: #0f172a; }
        .mm-page { max-width: 1120px; margin: 0 auto; padding: 18px 16px 40px; }
        .mm-header {
          background: #0f766e; color: #fff; text-align: center;
          padding: 22px 16px; border-radius: 12px;
          box-shadow: 0 4px 12px rgba(15, 118, 110, 0.2);
        }
        .mm-header h1 { margin: 0; font-size: 2rem; font-weight: 800; letter-spacing: -0.5px; }
        .mm-header p { margin: 6px 0 0; font-size: 0.95rem; opacity: 0.92; }

        .mm-role-bar {
          display: flex; justify-content: center; align-items: center; gap: 10px;
          margin: 16px auto 20px; background: #e2e8f0; padding: 6px;
          border-radius: 10px; width: fit-content;
        }
        .mm-role-btn {
          border: none; padding: 10px 22px; border-radius: 8px; font-weight: 700;
          font-size: 0.92rem; cursor: pointer; transition: all 0.2s;
          background: transparent; color: #334155;
        }
        .mm-role-btn.active {
          background: #0f766e; color: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.12);
        }

        .mm-stats {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
          gap: 16px; margin-bottom: 20px;
        }
        .mm-stat-card {
          background: #fff; border-radius: 10px; padding: 18px; text-align: center;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06); border-left: 5px solid #0f766e;
        }
        .mm-stat-card.orange { border-left-color: #d97706; }
        .mm-stat-card.blue { border-left-color: #2563eb; }
        .mm-stat-val { font-size: 1.75rem; font-weight: 800; color: #0f172a; }
        .mm-stat-lbl { font-size: 0.88rem; color: #475569; margin-top: 4px; font-weight: 600; }

        .mm-grid { display: grid; grid-template-columns: 1fr 1.35fr; gap: 20px; }
        .mm-grid.single { grid-template-columns: 1fr; }
        @media (max-width: 820px) { .mm-grid { grid-template-columns: 1fr; } }

        .mm-card {
          background: #fff; border-radius: 12px; padding: 22px;
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
        }
        .mm-card h2 { margin: 0 0 16px; font-size: 1.2rem; text-align: center; color: #0f172a; }

        .mm-alert-err {
          background: #fee2e2; color: #b91c1c; padding: 10px 12px; border-radius: 8px;
          font-size: 0.88rem; text-align: center; margin-bottom: 14px; font-weight: 600;
        }
        .mm-alert-ok {
          background: #dcfce7; color: #15803d; padding: 10px 12px; border-radius: 8px;
          font-size: 0.88rem; text-align: center; margin-bottom: 14px; font-weight: 600;
        }

        .mm-label { display: block; font-weight: 700; font-size: 0.88rem; margin: 12px 0 6px; text-align: center; }
        .mm-input, .mm-select {
          width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px;
          font-size: 0.95rem; outline: none; background: #fff;
        }
        .mm-input:focus, .mm-select:focus { border-color: #0f766e; }

        .mm-toggle-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .mm-status-btn {
          padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1;
          background: #fff; font-weight: 700; cursor: pointer; font-size: 0.92rem;
        }
        .mm-status-btn.active { background: #0f766e; color: #fff; border-color: #0f766e; }

        .mm-submit {
          width: 100%; margin-top: 18px; padding: 12px; border: none; border-radius: 8px;
          background: #0f766e; color: #fff; font-size: 1rem; font-weight: 700; cursor: pointer;
        }
        .mm-submit:hover { background: #0d655e; }
        .mm-submit:disabled { opacity: 0.65; cursor: not-allowed; }

        .mm-slot-item { margin-bottom: 14px; }
        .mm-slot-top { display: flex; justify-content: space-between; font-size: 0.9rem; margin-bottom: 6px; font-weight: 600; }
        .mm-bar-bg { width: 100%; height: 10px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
        .mm-bar-fill { height: 100%; background: #0f766e; border-radius: 999px; transition: width 0.3s ease; }

        .mm-meal-tabs { display: flex; justify-content: center; gap: 8px; margin-bottom: 16px; }
        .mm-meal-pill {
          padding: 6px 14px; border-radius: 999px; border: 1px solid #cbd5e1;
          background: #f8fafc; font-weight: 600; font-size: 0.85rem; cursor: pointer;
        }
        .mm-meal-pill.active { background: #0f766e; color: #fff; border-color: #0f766e; }

        .mm-table-wrap { overflow-x: auto; margin-top: 10px; }
        table.mm-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
        .mm-table th, .mm-table td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; }
        .mm-table th { color: #334155; font-weight: 700; background: #f8fafc; }
        .mm-badge {
          padding: 3px 8px; border-radius: 999px; font-size: 0.78rem; font-weight: 700;
        }
        .mm-badge.eat { background: #ccfbf1; color: #0f766e; }
        .mm-badge.skip { background: #fef3c7; color: #b45309; }
        .mm-act-btn {
          border: none; padding: 5px 9px; border-radius: 6px; font-size: 0.78rem;
          font-weight: 700; cursor: pointer; margin-right: 5px;
        }
        .mm-act-switch { background: #e0f2fe; color: #0369a1; }
        .mm-act-del { background: #fee2e2; color: #b91c1c; }
      `}</style>

      <header className="mm-header">
        <h1>MessMate</h1>
        <p>Hostel Food-Waste Reduction & Dining Crowd Predictor</p>
      </header>

      {/* Role Switcher: Separates Student Portal from Mess Staff Dashboard */}
      <div className="mm-role-bar">
        <button
          type="button"
          className={`mm-role-btn ${activeView === "student" ? "active" : ""}`}
          onClick={() => setActiveView("student")}
        >
          Student View
        </button>
        <button
          type="button"
          className={`mm-role-btn ${activeView === "staff" ? "active" : ""}`}
          onClick={() => setActiveView("staff")}
        >
          Mess Staff View
        </button>
      </div>

      {/* STAFF VIEW: Kitchen Prep Stats + Crowd Forecast + Student CRUD Table */}
      {activeView === "staff" && (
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

          <section className="mm-stats">
            <div className="mm-stat-card">
              <div className="mm-stat-val">{eatingEntries.length}</div>
              <div className="mm-stat-lbl">Students Eating ({meal})</div>
            </div>
            <div className="mm-stat-card orange">
              <div className="mm-stat-val">{skippingEntries.length}</div>
              <div className="mm-stat-lbl">Meals Saved (Skipped)</div>
            </div>
            <div className="mm-stat-card blue">
              <div className="mm-stat-val" style={{ fontSize: "1.25rem" }}>{peakSlotLabel}</div>
              <div className="mm-stat-lbl">Peak Rush Slot</div>
            </div>
          </section>

          <div className="mm-grid">
            <div className="mm-card">
              <h2>Slot Crowd Forecast ({meal})</h2>
              {slotCounts.map((item) => (
                <div key={item.slot} className="mm-slot-item">
                  <div className="mm-slot-top">
                    <span>{item.slot}</span>
                    <span>{item.count} {item.count === 1 ? "student" : "students"}</span>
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
              <h2>Live Student Log (Staff CRUD)</h2>
              {error && <div className="mm-alert-err">{error}</div>}
              <div className="mm-table-wrap">
                <table className="mm-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>USN</th>
                      <th>Meal</th>
                      <th>Status</th>
                      <th>Slot</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {responses.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={{ textAlign: "center", color: "#64748b", padding: "18px" }}>
                          No responses yet. Switch to Student View to add one!
                        </td>
                      </tr>
                    ) : (
                      responses.map((item) => (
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

      {/* STUDENT VIEW: Meal Booking Form + Live Crowd Forecast (No private student logs) */}
      {activeView === "student" && (
        <div className="mm-grid">
          <div className="mm-card">
            <h2>Mark Your Meal</h2>
            {error && <div className="mm-alert-err">{error}</div>}
            {successMsg && <div className="mm-alert-ok">{successMsg}</div>}

            <form onSubmit={handleSubmit}>
              <label className="mm-label">Student Name</label>
              <input
                className="mm-input"
                type="text"
                placeholder="e.g., Kajal Sah"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />

              <label className="mm-label">USN</label>
              <input
                className="mm-input"
                type="text"
                placeholder="e.g., 1AT24CS086"
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
              />

              <label className="mm-label">Select Meal</label>
              <select
                className="mm-select"
                value={meal}
                onChange={(e) => handleMealChange(e.target.value)}
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
              </select>

              <label className="mm-label">Attendance Status</label>
              <div className="mm-toggle-row">
                <button
                  type="button"
                  className={`mm-status-btn ${status === "Eating" ? "active" : ""}`}
                  onClick={() => setStatus("Eating")}
                >
                  Eating
                </button>
                <button
                  type="button"
                  className={`mm-status-btn ${status === "Skipping" ? "active" : ""}`}
                  onClick={() => setStatus("Skipping")}
                >
                  Skipping
                </button>
              </div>

              <label className="mm-label">Preferred Arrival Slot</label>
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

              <button type="submit" className="mm-submit" disabled={loading}>
                {loading ? "Saving..." : "Submit Response"}
              </button>
            </form>
          </div>

          <div className="mm-card">
            <h2>Slot Crowd Forecast ({meal})</h2>
            <p style={{ textAlign: "center", fontSize: "0.86rem", color: "#475569", marginTop: "-8px", marginBottom: "18px" }}>
              Check live crowd levels before choosing your dining arrival slot.
            </p>
            {slotCounts.map((item) => (
              <div key={item.slot} className="mm-slot-item">
                <div className="mm-slot-top">
                  <span>{item.slot}</span>
                  <span>{item.count} {item.count === 1 ? "student" : "students"}</span>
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
        </div>
      )}
    </div>
  );
}
