import { useEffect, useState } from "react";
import { CheckCircle2, Edit3, Lock, ShieldCheck, Unlock, Users, XCircle } from "lucide-react";
import { api } from "../api";
import { CATEGORIES, CONDITIONS } from "../constants";
import { resolveProductImage } from "../utils/productImage";

export default function MyListingsPage({ showToast }) {
  const [listings, setListings] = useState([]);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null);

  const loadSellerData = async () => {
    setLoading(true);
    setError("");
    try {
      const [lstRes, conRes] = await Promise.all([
        api.getListings({ mine: "true" }),
        api.getConnections({ role: "seller" }),
      ]);
      setListings(lstRes.listings || []);
      setConnections(conRes.connections || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellerData();
  }, []);

  const handleStatusChange = async (listing, newStatus) => {
    setBusyId(listing.id);
    setError("");
    try {
      await api.updateListing(listing.id, { status: newStatus });
      await loadSellerData();
      if (showToast) {
        showToast({
          title: "Listing Status Updated",
          message: `"${listing.title}" marked as ${newStatus}. Interested buyers have been notified.`,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setBusyId(editing.id);
    setError("");
    try {
      await api.updateListing(editing.id, {
        title: editing.title,
        description: editing.description,
        price: Number(editing.price),
        category: editing.category,
        condition: editing.condition,
      });
      setEditing(null);
      await loadSellerData();
      if (showToast) {
        showToast({ title: "Listing Updated", message: "Your changes are saved in DynamoDB." });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleUnlock = async (connId) => {
    setBusyId(connId);
    setError("");
    try {
      await api.unlockConnection({ connectionId: connId });
      await loadSellerData();
      if (showToast) {
        showToast({
          title: "Buyer Contact Unlocked (Simulated)",
          message: "Contact details for this specific buyer are now visible.",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (connId) => {
    setBusyId(connId);
    setError("");
    try {
      await api.rejectConnection({ connectionId: connId });
      await loadSellerData();
      if (showToast) {
        showToast({
          title: "Request Declined",
          message: "The buyer has been notified.",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>My Listings & Seller Dashboard</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
          Edit your listings, update availability, and unlock or decline individual buyer requests (simulated LoopConnect).
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {editing && (
        <div className="card card-pad" style={{ marginBottom: 20, border: "2px solid var(--forest-800)" }}>
          <h3 style={{ marginBottom: 12 }}>Edit Listing: {editing.title}</h3>
          <form onSubmit={handleSaveEdit} style={{ display: "grid", gap: 12 }}>
            <div className="form-grid">
              <div className="field">
                <label>Title</label>
                <input
                  required
                  className="input"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Price (₹)</label>
                <input
                  required
                  type="number"
                  min="1"
                  className="input"
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Category</label>
                <select
                  className="select"
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                >
                  {CATEGORIES.filter((c) => c !== "All").map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Condition</label>
                <select
                  className="select"
                  value={editing.condition}
                  onChange={(e) => setEditing({ ...editing, condition: e.target.value })}
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Description</label>
              <textarea
                required
                rows={2}
                className="textarea"
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="btn btn-forest" disabled={busyId === editing.id}>
                Save Changes
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="card card-pad">Loading your listings...</div>
      ) : listings.length === 0 ? (
        <div className="card card-pad">You haven't published any listings yet.</div>
      ) : (
        <div style={{ display: "grid", gap: 18 }}>
          {listings.map((l) => {
            const buyers = connections.filter((c) => c.listingId === l.id);
            const { src, fallbackSrc } = resolveProductImage(l);
            return (
              <div key={l.id} className="card card-pad">
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
                  <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                    <img
                      src={src}
                      alt={l.title}
                      loading="lazy"
                      style={{ width: 96, height: 72, objectFit: "cover", borderRadius: 10, border: "1px solid var(--border)", flexShrink: 0 }}
                      onError={(e) => {
                        if (e.currentTarget.src !== window.location.origin + fallbackSrc) {
                          e.currentTarget.src = fallbackSrc;
                        }
                      }}
                    />
                    <div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4, flexWrap: "wrap" }}>
                        <span className="pill pill-sale">{l.listingType}</span>
                        <span className={`pill ${l.status === "AVAILABLE" ? "pill-success" : "pill-warn"}`}>
                          {l.status}
                        </span>
                        <span className="pill pill-soft">
                          <Users size={12} /> {buyers.length} Interested Buyer(s)
                        </span>
                      </div>
                      <h3 style={{ fontSize: "1.12rem" }}>{l.title}</h3>
                      <div style={{ fontWeight: 700, color: "var(--forest-900)", marginTop: 2 }}>
                        ₹{Number(l.price).toLocaleString("en-IN")} • {l.category} • {l.condition}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "flex-start" }}>
                    <button className="btn btn-outline" onClick={() => setEditing(l)}>
                      <Edit3 size={14} /> Edit
                    </button>
                    {l.status !== "AVAILABLE" && (
                      <button
                        className="btn btn-outline"
                        disabled={busyId === l.id}
                        onClick={() => handleStatusChange(l, "AVAILABLE")}
                      >
                        Mark Available
                      </button>
                    )}
                    {l.status === "AVAILABLE" && (
                      <button
                        className="btn btn-outline"
                        disabled={busyId === l.id}
                        onClick={() => handleStatusChange(l, "UNAVAILABLE")}
                      >
                        Mark Unavailable
                      </button>
                    )}
                    {l.status !== "SOLD" && (
                      <button
                        className="btn btn-forest"
                        disabled={busyId === l.id}
                        onClick={() => handleStatusChange(l, "SOLD")}
                      >
                        <CheckCircle2 size={14} /> Mark Sold
                      </button>
                    )}
                  </div>
                </div>

                {buyers.length > 0 && (
                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, display: "grid", gap: 10 }}>
                    {buyers.map((b) => (
                      <div
                        key={b.id}
                        style={{
                          background: "#f8faf8",
                          border: "1px solid var(--border)",
                          borderRadius: 10,
                          padding: 12,
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                            <strong>{b.buyerName}</strong>
                            <span className={`pill ${b.unlocked ? "pill-success" : b.status === "REJECTED" ? "pill-warn" : "pill-soft"}`}>
                              {b.unlocked ? <Unlock size={11} /> : <Lock size={11} />} {b.status}
                            </span>
                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              {b.createdAt?.slice(0, 16).replace("T", " ")}
                            </span>
                          </div>
                          <div style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>"{b.message}"</div>
                          {b.unlocked && b.buyerContact && (
                            <div style={{ fontSize: "0.84rem", color: "#166534", marginTop: 4 }}>
                              <ShieldCheck size={14} style={{ verticalAlign: "-2px" }} />{" "}
                              <strong>Buyer Contact:</strong> {b.buyerContact}
                            </div>
                          )}
                        </div>

                        {!b.unlocked && b.status !== "REJECTED" && (
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              className="btn btn-lime"
                              style={{ padding: "7px 12px", fontSize: "0.8rem" }}
                              disabled={busyId === b.id}
                              onClick={() => handleUnlock(b.id)}
                            >
                              <Unlock size={14} /> Simulated Unlock
                            </button>
                            <button
                              className="btn btn-outline"
                              style={{ padding: "7px 12px", fontSize: "0.8rem", color: "var(--danger)" }}
                              disabled={busyId === b.id}
                              onClick={() => handleReject(b.id)}
                            >
                              <XCircle size={14} /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
