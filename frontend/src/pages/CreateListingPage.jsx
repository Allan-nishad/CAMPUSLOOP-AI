import { useState } from "react";
import { PlusCircle, Sparkles } from "lucide-react";
import { api } from "../api";
import { CATEGORIES, CONDITIONS } from "../constants";

export default function CreateListingPage({ currentUser, onCreated, showToast }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Electronics",
    price: "",
    condition: "Like New",
    listingType: "SALE",
    rentalDuration: "Per Semester",
    depositAmount: "",
    loopKit: false,
    semesterSwitch: false,
    imageUrl: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdResult, setCreatedResult] = useState(null);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setCreatedResult(null);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        depositAmount: form.listingType === "RENT" && form.depositAmount !== "" ? Number(form.depositAmount) : undefined,
      };
      const res = await api.createListing(payload);
      setCreatedResult(res);
      setForm({
        title: "",
        description: "",
        category: "Electronics",
        price: "",
        condition: "Like New",
        listingType: "SALE",
        rentalDuration: "Per Semester",
        depositAmount: "",
        loopKit: false,
        semesterSwitch: false,
        imageUrl: "",
      });
      if (onCreated) onCreated();
      if (showToast) {
        showToast({
          title: "Listing Saved to AWS DynamoDB!",
          message:
            res.autoMatchCount > 0
              ? `Published "${res.listing.title}" and auto-matched ${res.autoMatchCount} pending student requirement(s)!`
              : `Published "${res.listing.title}" to CampusLoop. Checked pending requirements (0 matches right now).`,
          actionLabel: "View in Marketplace",
          actionPage: "home",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 780, margin: "0 auto" }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>Sell or Rent an Item</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
          Publishing a listing saves it to DynamoDB and automatically checks all pending student requirements.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {createdResult && (
        <div className="alert alert-success" style={{ flexDirection: "column" }}>
          <div>
            <strong>Listing Published!</strong> (<code>{createdResult.listing.id}</code>)
          </div>
          {createdResult.autoMatchCount > 0 ? (
            <div style={{ marginTop: 4 }}>
              <Sparkles size={14} style={{ verticalAlign: "-2px" }} />{" "}
              <strong>Automatic Matching Triggered:</strong> Matched {createdResult.autoMatchCount} pending student
              requirement(s) and sent persistent notifications!
            </div>
          ) : (
            <div style={{ marginTop: 4, fontSize: "0.84rem" }}>
              Checked all pending requirements — no pending matches right now.
            </div>
          )}
        </div>
      )}

      <div className="card card-pad">
        <form onSubmit={handleSubmit}>
          <div className="form-grid" style={{ marginBottom: 14 }}>
            <div className="field">
              <label>Item Title *</label>
              <input
                required
                className="input"
                placeholder="e.g. Arduino Uno R3 Starter Kit"
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
              />
            </div>

            <div className="field">
              <label>Listing Type *</label>
              <select
                className="select"
                value={form.listingType}
                onChange={(e) => update("listingType", e.target.value)}
              >
                <option value="SALE">Sell (One-time Purchase)</option>
                <option value="RENT">Rent (LoopRent)</option>
              </select>
            </div>
          </div>

          <div className="field" style={{ marginBottom: 14 }}>
            <label>Description *</label>
            <textarea
              required
              rows={3}
              className="textarea"
              placeholder="Condition details, included accessories, pickup spot on campus..."
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
            />
          </div>

          <div className="form-grid" style={{ marginBottom: 14 }}>
            <div className="field">
              <label>Category *</label>
              <select
                className="select"
                value={form.category}
                onChange={(e) => update("category", e.target.value)}
              >
                {CATEGORIES.filter((c) => c !== "All").map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Condition *</label>
              <select
                className="select"
                value={form.condition}
                onChange={(e) => update("condition", e.target.value)}
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>{form.listingType === "RENT" ? "Rental Price (₹) *" : "Price (₹) *"}</label>
              <input
                required
                type="number"
                min="1"
                className="input"
                placeholder="e.g. 650"
                value={form.price}
                onChange={(e) => update("price", e.target.value)}
              />
            </div>
          </div>

          {form.listingType === "RENT" && (
            <div className="rent-box" style={{ marginBottom: 14, padding: 14 }}>
              <div className="form-grid">
                <div className="field">
                  <label>Rental Duration</label>
                  <select
                    className="select"
                    value={form.rentalDuration}
                    onChange={(e) => update("rentalDuration", e.target.value)}
                  >
                    <option value="Per Week">Per Week</option>
                    <option value="Per Month">Per Month</option>
                    <option value="Per Semester">Per Semester</option>
                  </select>
                </div>
                <div className="field">
                  <label>Refundable Deposit (₹) — Simulated</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    placeholder="e.g. 300"
                    value={form.depositAmount}
                    onChange={(e) => update("depositAmount", e.target.value)}
                  />
                </div>
              </div>
              <small style={{ display: "block", marginTop: 6 }}>
                Note: LoopRent deposit terms are simulated for demonstration; no real payment gateway is connected.
              </small>
            </div>
          )}

          <div className="field" style={{ marginBottom: 14 }}>
            <label>Optional Image URL</label>
            <input
              className="input"
              placeholder="https://..."
              value={form.imageUrl}
              onChange={(e) => update("imageUrl", e.target.value)}
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginBottom: 18 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.86rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.loopKit}
                onChange={(e) => update("loopKit", e.target.checked)}
              />
              Tag as LoopKit Bundle
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.86rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.semesterSwitch}
                onChange={(e) => update("semesterSwitch", e.target.checked)}
              />
              Outgoing Student / Semester Switch
            </label>
          </div>

          <button type="submit" className="btn btn-forest" disabled={submitting}>
            <PlusCircle size={16} /> {submitting ? "Publishing & Matching..." : "Publish Listing"}
          </button>
        </form>
      </div>
    </div>
  );
}
