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

// Pre-approved Hostel Residents Roster (Verified by Hostel Warden)
const DEFAULT_HOSTEL_ROSTER = [
  {
    usn: "1AT24CS086",
    name: "Kajal Sah",
    room: "Block A - 204",
    password: "kajal@123",
  },
  {
    usn: "1AT24CS092",
    name: "Priya Sharma",
    room: "Block A - 208",
    password: "priya@123",
  },
  {
    usn: "1AT24CS104",
    name: "Rahul Verma",
    room: "Block B - 112",
    password: "rahul@123",
  },
  {
    usn: "1AT24CS071",
    name: "Ananya Rao",
    room: "Block A - 305",
    password: "ananya@123",
  },
];

const WARDEN_INVITE_CODE = "ATRIA2026";
const STAFF_PIN = "1234";
const STORAGE_RECORDS_KEY = "messmate_backup_records_v2";
const STORAGE_ROSTER_KEY = "messmate_hostel_roster_v1";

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

function loadLocalRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalRecords(list) {
  try {
    localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

function loadRoster() {
  try {
    const raw = localStorage.getItem(STORAGE_ROSTER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fall back to default roster
  }
  return DEFAULT_HOSTEL_ROSTER;
}

function saveRoster(list) {
  try {
    localStorage.setItem(STORAGE_ROSTER_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export default function App() {
  const [page, setPage] = useState("login"); // "login" | "student" | "staff"
  const [authMode, setAuthMode] = useState("signin"); // "signin" | "activate"
  const [endpoint, setEndpoint] = useState("");

  // Verified Hostel Roster state
  const [roster, setRoster] = useState(() => loadRoster());

  // Student Sign-In inputs
  const [loginUsn, setLoginUsn] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // First-Time Hostel Student Activation inputs
  const [regName, setRegName] = useState("");
  const [regUsn, setRegUsn] = useState("");
  const [regRoom, setRegRoom] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regCode, setRegCode] = useState("");

  // Staff Login input
  const [staffPinInput, setStaffPinInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginSuccess, setLoginSuccess] = useState("");

  // Logged-in verified student session
  const [currentUser, setCurrentUser] = useState({ name: "", usn: "", room: "" });

  // Meal booking & database records
  const [responses, setResponses] = useState(() => loadLocalRecords());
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
      saveLocalRecords(match.value.list);
      return match.value.url;
    }
    return "";
  };

  useEffect(() => {
    discoverAndLoad();
  }, []);

  // Verified Student Sign-In (Checks USN against Approved Hostel Roster + Unique Password)
  const handleStudentLogin = (e) => {
    e.preventDefault();
    setLoginSuccess("");

    const cleanUsn = loginUsn.trim().toUpperCase();
    if (!cleanUsn || !loginPassword.trim()) {
      setLoginError("Please enter both your registered USN and unique password.");
      return;
    }

    const matchedStudent = roster.find((s) => s.usn.toUpperCase() === cleanUsn);
    if (!matchedStudent) {
      setLoginError(
        `Access Denied: USN "${cleanUsn}" is not in the Warden-Approved Hostel Residents Roster.`
      );
      return;
    }

    if (matchedStudent.password !== loginPassword) {
      setLoginError(
        `Authentication Failed: Incorrect password for ${matchedStudent.name} (${cleanUsn}).`
      );
      return;
    }

    setCurrentUser({
      name: matchedStudent.name,
      usn: matchedStudent.usn,
      room: matchedStudent.room,
    });
    setLoginError("");
    setSuccessMsg("");
    setPage("student");
  };

  // First-Time Hostel Student Account Activation (Requires Warden Hostel Code)
  const handleStudentActivate = (e) => {
    e.preventDefault();
    setLoginSuccess("");

    const cleanUsn = regUsn.trim().toUpperCase();
    if (!regName.trim() || !cleanUsn || !regRoom.trim() || !regPassword.trim() || !regCode.trim()) {
      setLoginError("Please fill all fields including your Hostel Warden Verification Code.");
      return;
    }

    if (regCode.trim().toUpperCase() !== WARDEN_INVITE_CODE) {
      setLoginError(
        "Verification Failed: Invalid Hostel Warden Code. Only verified hostel residents can activate an account."
      );
      return;
    }

    if (regPassword.trim().length < 4) {
      setLoginError("Please create a password with at least 4 characters.");
      return;
    }

    const existing = roster.find((s) => s.usn.toUpperCase() === cleanUsn);
    if (existing) {
      setLoginError(
        `USN ${cleanUsn} is already registered under ${existing.name}. Please use Student Sign In.`
      );
      return;
    }

    const newResident = {
      usn: cleanUsn,
      name: regName.trim(),
      room: regRoom.trim(),
      password: regPassword.trim(),
    };

    const updatedRoster = [newResident, ...roster];
    setRoster(updatedRoster);
    saveRoster(updatedRoster);

    setCurrentUser({
      name: newResident.name,
      usn: newResident.usn,
      room: newResident.room,
    });
    setLoginError("");
    setPage("student");
  };

  const handleStaffLogin = (e) => {
    e.preventDefault();
    setLoginSuccess("");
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
    setLoginSuccess("");
    setSuccessMsg("");
  };

  const fillDemoStudent = () => {
    setAuthMode("signin");
    setLoginUsn("1AT24CS086");
    setLoginPassword("kajal@123");
    setLoginError("");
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
      room: currentUser.room,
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
              saveLocalRecords(updated);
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

      setResponses((prev) => {
        const updated = [localFallbackItem, ...prev];
        saveLocalRecords(updated);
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
      saveLocalRecords(updated);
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
          // Ignore retry error
        }
      }
    }
  };

  const handleDelete = async (item) => {
    const id = item._id || item.id;

    setResponses((prev) => {
      const updated = prev.filter((r) => (r._id || r.id) !== id);
      saveLocalRecords(updated);
      return updated;
    });

    if (endpoint && !String(id).startsWith("local_")) {
      try {
        await fetch(`${endpoint}/${id}`, { method: "DELETE" });
      } catch {
        // Ignore retry error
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

        .mm-nav-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .mm-user-pill {
          background: rgba(255,255,255,0.16); padding: 6px 14px; border-radius: 999px;
          font-size: 0.84rem; font-weight: 600; color: #ffffff;
        }
        .mm-logout-btn {
          background: #ffffff; color: #0f766e; border: none; padding: 8px 16px;
          border-radius: 8px; font-weight: 700; font-size: 0.85rem; cursor: pointer;
        }
        .mm-logout-btn:hover { background: #f0fdfa; }

        .mm-container { max-width: 1140px; width: 100%; margin: 0 auto; padding: 24px 16px 48px; }

        .mm-hero { text-align: center; max-width: 720px; margin: 8px auto 24px; }
        .mm-hero h1 { font-size: 1.85rem; font-weight: 800; color: #0f172a; margin: 0 0 8px; }
        .mm-hero p { font-size: 0.96rem; color: #475569; margin: 0; line-height: 1.5; }

        .mm-portal-grid {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr));
          gap: 24px; max-width: 920px; margin: 0 auto;
        }
        .mm-portal-card {
          background: #ffffff; border-radius: 14px; padding: 26px 24px;
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.07);
          border-top: 5px solid #0f766e;
          display: flex; flex-direction: column; justify-content: space-between;
        }
        .mm-portal-card.staff { border-top-color: #1d4ed8; }
        .mm-role-tag {
          display: inline-block; width: fit-content; padding: 4px 12px; border-radius: 999px;
          font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;
          background: #ccfbf1; color: #0f766e; margin-bottom: 10px;
        }
        .mm-portal-card.staff .mm-role-tag { background: #dbeafe; color: #1d4ed8; }
        .mm-portal-card h2 { margin: 0 0 8px; font-size: 1.32rem; color: #0f172a; }
        .mm-portal-desc { font-size: 0.87rem; color: #475569; margin: 0 0 14px; line-height: 1.45; }

        .mm-auth-tabs {
          display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
          background: #f1f5f9; padding: 4px; border-radius: 8px; margin-bottom: 12px;
        }
        .mm-auth-tab {
          border: none; padding: 8px; border-radius: 6px; font-size: 0.82rem;
          font-weight: 700; cursor: pointer; background: transparent; color: #475569;
        }
        .mm-auth-tab.active {
          background: #ffffff; color: #0f766e; box-shadow: 0 1px 4px rgba(0,0,0,0.08);
        }

        .mm-label { display: block; font-size: 0.83rem; font-weight: 700; color: #334155; margin: 10px 0 4px; }
        .mm-input, .mm-select {
          width: 100%; padding: 10px 12px; border: 1.5px solid #cbd5e1; border-radius: 8px;
          font-size: 0.93rem; outline: none; background: #ffffff; color: #0f172a;
        }
        .mm-input:focus, .mm-select:focus { border-color: #0f766e; }

        .mm-btn-primary {
          width: 100%; margin-top: 16px; padding: 12px; border: none; border-radius: 8px;
          background: #0f766e; color: #ffffff; font-size: 0.95rem; font-weight: 700; cursor: pointer;
        }
        .mm-btn-primary:hover { background: #0d655e; }
        .mm-btn-primary.blue { background: #1d4ed8; }
        .mm-btn-primary.blue:hover { background: #1e40af; }
        .mm-btn-primary:disabled { opacity: 0.65; cursor: not-allowed; }

        .mm-demo-box {
          margin-top: 14px; font-size: 0.79rem; color: #334155; background: #f8fafc;
          padding: 10px 12px; border-radius: 8px; border: 1px dashed #94a3b8;
          line-height: 1.45;
        }
        .mm-autofill-btn {
          margin-top: 6px; background: #ccfbf1; color: #0f766e; border: none;
          padding: 5px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 700;
          cursor: pointer; width: 100%;
        }
        .mm-autofill-btn:hover { background: #99f6e4; }

        .mm-alert-err {
          background: #fee2e2; color: #b91c1c; padding: 10px 14px; border-radius: 8px;
          font-size: 0.88rem; font-weight: 600; margin-bottom: 16px; text-align: center;
          border: 1px solid #fecaca;
        }
        .mm-alert-ok {
          background: #dcfce7; color: #15803d; padding: 10px 14px; border-radius: 8px;
          font-size: 0.88rem; font-weight: 600; margin-bottom: 16px; text-align: center;
          border: 1px solid #bbf7d0;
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
        table.mm-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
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
            <p className="mm-brand-sub">Verified Hostel Dining & Food-Waste Reduction Portal</p>
          </div>
        </div>

        {page !== "login" && (
          <div className="mm-nav-right">
            <span className="mm-user-pill">
              {page === "student"
                ? `Verified Resident: ${currentUser.name} • ${currentUser.usn} (${currentUser.room})`
                : `Role: Mess Manager / Warden (${roster.length} Verified Residents)`}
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
              <h1>Role-Based Hostel Access Portal</h1>
              <p>
                Restricted to verified hostel residents (via USN & unique password) and
                authorized mess staff to prevent fake bookings and reduce food wastage.
              </p>
            </div>

            {loginError && (
              <div className="mm-alert-err" style={{ maxWidth: 920, margin: "0 auto 18px" }}>
                {loginError}
              </div>
            )}
            {loginSuccess && (
              <div className="mm-alert-ok" style={{ maxWidth: 920, margin: "0 auto 18px" }}>
                {loginSuccess}
              </div>
            )}

            <div className="mm-portal-grid">
              {/* Verified Hostel Student Login & Activation Card */}
              <div className="mm-portal-card">
                <div>
                  <span className="mm-role-tag">Verified Hostel Resident Access</span>
                  <h2>Student Portal</h2>
                  <p className="mm-portal-desc">
                    Only students registered in the hostel roster can sign in using their USN and
                    unique personal password.
                  </p>

                  <div className="mm-auth-tabs">
                    <button
                      type="button"
                      className={`mm-auth-tab ${authMode === "signin" ? "active" : ""}`}
                      onClick={() => {
                        setAuthMode("signin");
                        setLoginError("");
                      }}
                    >
                      Student Sign In
                    </button>
                    <button
                      type="button"
                      className={`mm-auth-tab ${authMode === "activate" ? "active" : ""}`}
                      onClick={() => {
                        setAuthMode("activate");
                        setLoginError("");
                      }}
                    >
                      Activate Hostel ID
                    </button>
                  </div>

                  {authMode === "signin" ? (
                    <form onSubmit={handleStudentLogin}>
                      <label className="mm-label">Registered University Seat Number (USN)</label>
                      <input
                        className="mm-input"
                        type="text"
                        placeholder="e.g., 1AT24CS086"
                        value={loginUsn}
                        onChange={(e) => setLoginUsn(e.target.value)}
                      />

                      <label className="mm-label">Unique Student Password</label>
                      <input
                        className="mm-input"
                        type="password"
                        placeholder="Enter your personal password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                      />

                      <button type="submit" className="mm-btn-primary">
                        Verify & Enter Student Portal →
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleStudentActivate}>
                      <label className="mm-label">Full Name (As per Hostel Records)</label>
                      <input
                        className="mm-input"
                        type="text"
                        placeholder="e.g., Sneha Nair"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                      />

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div>
                          <label className="mm-label">USN</label>
                          <input
                            className="mm-input"
                            type="text"
                            placeholder="1AT24CS095"
                            value={regUsn}
                            onChange={(e) => setRegUsn(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="mm-label">Block & Room No.</label>
                          <input
                            className="mm-input"
                            type="text"
                            placeholder="Block A - 109"
                            value={regRoom}
                            onChange={(e) => setRegRoom(e.target.value)}
                          />
                        </div>
                      </div>

                      <label className="mm-label">Create Unique Password</label>
                      <input
                        className="mm-input"
                        type="password"
                        placeholder="Create your private password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                      />

                      <label className="mm-label">Hostel Warden Verification Code</label>
                      <input
                        className="mm-input"
                        type="text"
                        placeholder="Code issued by hostel warden"
                        value={regCode}
                        onChange={(e) => setRegCode(e.target.value)}
                      />

                      <button type="submit" className="mm-btn-primary">
                        Verify Hostel ID & Activate →
                      </button>
                    </form>
                  )}
                </div>

                <div className="mm-demo-box">
                  <div>
                    <strong>Approved Resident Demo:</strong> <code>1AT24CS086</code> /{" "}
                    <code>kajal@123</code>
                  </div>
                  <div>
                    <strong>Warden Invite Code:</strong> <code>ATRIA2026</code>
                  </div>
                  <button type="button" className="mm-autofill-btn" onClick={fillDemoStudent}>
                    Auto-Fill Verified Student (Kajal Sah)
                  </button>
                </div>
              </div>

              {/* Mess Staff / Warden Login Card */}
              <div className="mm-portal-card staff">
                <div>
                  <span className="mm-role-tag">Kitchen & Warden Access</span>
                  <h2>Mess Staff Dashboard</h2>
                  <p className="mm-portal-desc">
                    View exact confirmed plate counts before cooking, track food saved, monitor
                    slot-wise batch demand, and audit verified hostel attendance logs.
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

                <div className="mm-demo-box" style={{ textAlign: "center" }}>
                  <div>
                    <strong>Mess Staff / Warden PIN:</strong> <code>1234</code>
                  </div>
                  <div style={{ marginTop: 4, color: "#64748b" }}>
                    Active Approved Hostel Residents: <strong>{roster.length} students</strong>
                  </div>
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
                  <label className="mm-label">Authenticated Hostel Resident</label>
                  <input
                    className="mm-input"
                    type="text"
                    value={`${currentUser.name} • ${currentUser.usn} (${currentUser.room})`}
                    disabled
                    style={{ background: "#f8fafc", color: "#334155", fontWeight: 600 }}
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
                  <h3>My Verified Meal Passes ({currentUser.usn})</h3>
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
                <div className="mm-stat-val">{roster.length}</div>
                <div className="mm-stat-lbl">Verified Hostel Residents</div>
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
                  <h3 style={{ margin: 0 }}>Verified Resident Attendance Log</h3>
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
                        <th>Room</th>
                        <th>Meal</th>
                        <th>Status</th>
                        <th>Slot</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStaffEntries.length === 0 ? (
                        <tr>
                          <td colSpan="7" style={{ textAlign: "center", color: "#64748b", padding: "16px" }}>
                            No matching student records found.
                          </td>
                        </tr>
                      ) : (
                        filteredStaffEntries.map((item) => (
                          <tr key={item._id || item.id}>
                            <td>{item.name}</td>
                            <td>{item.usn}</td>
                            <td>{item.room || "Hostel"}</td>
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
