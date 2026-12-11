import { useEffect, useState } from "react";
import { BookmarkCheck, Clock, Plus } from "lucide-react";
import { api } from "../api";
import { CATEGORIES } from "../constants";

export default function RequirementsPage({ currentUser, showToast }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [item, setItem] = useState("");
  const [category, setCategory] = useState("Electronics");
  const [maxBudget, setMaxBudget] = useState("");
  const [listingType, setListingType] = useState("ANY");
  const [urgency, setUrgency] = useState("MEDIUM");
  const [saving, setSaving] = useState(false);

  const loadRequests = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getRequests();
      setRequests(data.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await api.createRequest({
        query: item,
        item,
        category,
        maxBudget: maxBudget ? Number(maxBudget) : undefined,
        listingType,
        urgency,
      });
      if (res.instantMatches?.length > 0) {
        const msg = `Saved and instantly matched with ${res.instantMatches.length} available listing(s)!`;
        setNotice(msg);
        if (showToast) {
          showToast({
            title: "Requirement Saved & Matched!",
            message: msg,
            actionLabel: "Check Notifications",
            actionPage: "notifications",
          });
        }
      } else {
        const msg = "Requirement saved as PENDING in DynamoDB. You will be notified when a matching listing is created.";
        setNotice(msg);
        if (showToast) {
          showToast({
            title: "Requirement Saved (PENDING)",
            message: msg,
          });
        }
      }
      setItem("");
      setMaxBudget("");
      await loadRequests();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>My Requirements</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
          Track pending and matched student requirements stored in DynamoDB for {currentUser.name}.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="card card-pad" style={{ marginBottom: 22 }}>
        <h3 style={{ marginBottom: 12 }}>Post a New Requirement</h3>
        <form onSubmit={handleCreate}>
          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>What do you need? *</label>
              <input
                required
                className="input"
                placeholder="e.g. Study lamp or Arduino Uno"
                value={item}
                onChange={(e) => setItem(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Category</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.filter((c) => c !== "All").map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Max Budget (₹)</label>
              <input
                type="number"
                className="input"
                placeholder="e.g. 900"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Intent & Urgency</label>
              <div style={{ display: "flex", gap: 8 }}>
                <select className="select" value={listingType} onChange={(e) => setListingType(e.target.value)}>
                  <option value="ANY">Buy/Rent</option>
                  <option value="SALE">Buy</option>
                  <option value="RENT">Rent</option>
                </select>
                <select className="select" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
            </div>
          </div>
          <button type="submit" className="btn btn-forest" disabled={saving}>
            <Plus size={16} /> {saving ? "Saving..." : "Save Requirement"}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="card card-pad">Loading requirements...</div>
      ) : requests.length === 0 ? (
        <div className="card card-pad">No requirements saved for {currentUser.name} yet.</div>
      ) : (
        <div className="grid-cards">
          {requests.map((r) => (
            <div key={r.id} className="card card-pad">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span className={`pill ${r.status === "MATCHED" ? "pill-success" : "pill-warn"}`}>
                  {r.status === "MATCHED" ? <BookmarkCheck size={12} /> : <Clock size={12} />}
                  {r.status}
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{r.urgency} Urgency</span>
              </div>
              <h3 style={{ fontSize: "1.02rem", marginBottom: 6 }}>{r.item || r.query}</h3>
              <p style={{ margin: "0 0 10px", fontSize: "0.84rem", color: "var(--text-muted)" }}>
                "{r.query}"
              </p>
              <div className="listing-meta">
                <span>Category: {r.category || "Any"}</span>
                <span>• Budget: {r.maxBudget ? `₹${r.maxBudget}` : "Flexible"}</span>
                <span>• Type: {r.listingType || "ANY"}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
