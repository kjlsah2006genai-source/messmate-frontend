import { useEffect, useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const SLOTS_BY_MEAL = {
  Breakfast: ["7:30 AM - 8:00 AM", "8:00 AM - 8:30 AM", "8:30 AM - 9:00 AM"],
  Lunch: ["12:30 PM - 1:00 PM", "1:00 PM - 1:30 PM", "1:30 PM - 2:00 PM"],
  Dinner: ["7:30 PM - 8:00 PM", "8:00 PM - 8:30 PM", "8:30 PM - 9:00 PM"],
};

export default function App() {
  const [votes, setVotes] = useState([]);
  const [stats, setStats] = useState({
    eatingCount: 0,
    skippingCount: 0,
    peakSlot: "No crowd yet",
    slotCounts: {},
  });

  const [studentName, setStudentName] = useState("");
  const [usn, setUsn] = useState("");
  const [meal, setMeal] = useState("Lunch");
  const [status, setStatus] = useState("Eating");
  const [timeSlot, setTimeSlot] = useState(SLOTS_BY_MEAL.Lunch[0]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchVotes = async () => {
    try {
      const res = await fetch(`${API_URL}/api/votes`);
      const data = await res.json();
      setVotes(data.votes || []);
      if (data.stats) setStats(data.stats);
    } catch {
      setError("Waiting for backend server connection...");
    }
  };

  useEffect(() => {
    fetchVotes();
  }, []);

  const handleMealChange = (selectedMeal) => {
    setMeal(selectedMeal);
    setTimeSlot(SLOTS_BY_MEAL[selectedMeal][0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!studentName.trim() || !usn.trim()) {
      setError("Please enter both Student Name and USN.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/votes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentName, usn, meal, status, timeSlot }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Submission failed");
      } else {
        setStudentName("");
        setUsn("");
        fetchVotes();
      }
    } catch {
      setError("Network error while saving response.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (id) => {
    await fetch(`${API_URL}/api/votes/${id}`, { method: "PUT" });
    fetchVotes();
  };

  const handleDelete = async (id) => {
    await fetch(`${API_URL}/api/votes/${id}`, { method: "DELETE" });
    fetchVotes();
  };

  return (
    <div className="container">
      <header className="header">
        <h1>MessMate</h1>
        <p>Hostel Food-Waste Reduction & Dining Crowd Predictor</p>
      </header>

      <div className="stats-grid">
        <div className="stat-card green">
          <h3>{stats.eatingCount}</h3>
          <span>Students Eating</span>
        </div>
        <div className="stat-card amber">
          <h3>{stats.skippingCount}</h3>
          <span>Meals Saved (Skipped)</span>
        </div>
        <div className="stat-card blue">
          <h3>{stats.peakSlot}</h3>
          <span>Peak Rush Slot</span>
        </div>
      </div>

      <div className="main-grid">
        <form className="card" onSubmit={handleSubmit}>
          <h2>Mark Your Meal</h2>
          {error && <div className="error-box">{error}</div>}

          <label>Student Name</label>
          <input
            type="text"
            placeholder="e.g. Kajal Sah"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
          />

          <label>USN</label>
          <input
            type="text"
            placeholder="e.g. 1AT24CS086"
            value={usn}
            onChange={(e) => setUsn(e.target.value)}
          />

          <label>Select Meal</label>
          <select value={meal} onChange={(e) => handleMealChange(e.target.value)}>
            <option value="Breakfast">Breakfast</option>
            <option value="Lunch">Lunch</option>
            <option value="Dinner">Dinner</option>
          </select>

          <label>Attendance Status</label>
          <div className="toggle-row">
            <button
              type="button"
              className={status === "Eating" ? "active-eat" : ""}
              onClick={() => setStatus("Eating")}
            >
              Eating
            </button>
            <button
              type="button"
              className={status === "Skipping" ? "active-skip" : ""}
              onClick={() => setStatus("Skipping")}
            >
              Skipping
            </button>
          </div>

          {status === "Eating" && (
            <>
              <label>Preferred Arrival Slot</label>
              <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
                {SLOTS_BY_MEAL[meal].map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </>
          )}

          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? "Saving..." : "Submit Response"}
          </button>
        </form>

        <div className="card">
          <h2>Slot Crowd Forecast ({meal})</h2>
          <div className="bars">
            {SLOTS_BY_MEAL[meal].map((slot) => {
              const count = stats.slotCounts[slot] || 0;
              const width = Math.min(count * 20, 100);
              return (
                <div key={slot} className="bar-row">
                  <div className="bar-label">
                    <span>{slot}</span>
                    <strong>{count} students</strong>
                  </div>
                  <div className="bar-bg">
                    <div className="bar-fill" style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <h2 style={{ marginTop: "24px" }}>Live Student Log (CRUD)</h2>
          <div className="table-wrap">
            <table>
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
                {votes.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center" }}>
                      No responses yet. Add the first one!
                    </td>
                  </tr>
                ) : (
                  votes.map((v) => (
                    <tr key={v._id}>
                      <td>{v.studentName}</td>
                      <td>{v.usn}</td>
                      <td>{v.meal}</td>
                      <td>
                        <span className={`badge ${v.status.toLowerCase()}`}>
                          {v.status}
                        </span>
                      </td>
                      <td>{v.timeSlot}</td>
                      <td className="actions">
                        <button onClick={() => handleToggle(v._id)}>Switch</button>
                        <button className="del" onClick={() => handleDelete(v._id)}>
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
    </div>
  );
}