import { useEffect, useState } from "react";
import { Lock, Unlock, ExternalLink } from "lucide-react";
import { api } from "../api";

export default function MyInterestsPage({ onViewDetails }) {
  const [interests, setInterests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.getConnections({ role: "buyer" });
        setInterests(res.connections || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>My Interests</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
          Listings you have expressed interest in. Seller contact details appear once the seller unlocks your connection.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card card-pad">Loading your interests...</div>
      ) : interests.length === 0 ? (
        <div className="card card-pad">You haven't expressed interest in any listings yet.</div>
      ) : (
        <div className="grid-cards">
          {interests.map((c) => (
            <div key={c.id} className="card card-pad">
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span className={`pill ${c.unlocked ? "pill-success" : c.status === "REJECTED" ? "pill-warn" : "pill-soft"}`}>
                  {c.unlocked ? <Unlock size={12} /> : <Lock size={12} />} {c.status}
                </span>
                <span style={{ fontWeight: 700 }}>₹{c.listingPrice}</span>
              </div>
              <h3 style={{ fontSize: "1rem", marginBottom: 4 }}>{c.listingTitle}</h3>
              <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", margin: "0 0 8px" }}>
                Seller: <strong>{c.sellerName}</strong> • "{c.message}"
              </p>
              {c.unlocked && c.sellerContact ? (
                <div className="alert alert-success" style={{ marginBottom: 10, padding: 10 }}>
                  <div>
                    <strong>Seller Contact:</strong>
                    <div style={{ fontSize: "0.82rem", marginTop: 2 }}>{c.sellerContact}</div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: 10 }}>
                  {c.status === "REJECTED"
                    ? "Seller declined this request."
                    : "Waiting for seller to unlock contact details."}
                </div>
              )}
              {onViewDetails && (
                <button
                  className="btn btn-outline"
                  style={{ alignSelf: "flex-start", padding: "6px 10px", fontSize: "0.78rem" }}
                  onClick={() => onViewDetails(c.listingId)}
                >
                  <ExternalLink size={13} /> View Product
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
