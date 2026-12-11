import { useEffect, useState } from "react";
import { Lock, Unlock, ShieldCheck, XCircle } from "lucide-react";
import { api } from "../api";

export default function ConnectionsPage({ currentUser, showToast }) {
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const conRes = await api.getConnections();
      setConnections(conRes.connections || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUnlock = async (connId) => {
    setBusyId(connId);
    setError("");
    try {
      const res = await api.unlockConnection({ connectionId: connId });
      await loadData();
      if (showToast) {
        showToast({
          title: "LoopConnect Contact Unlocked!",
          message: res.simulatedNote || "Contact details are now visible for this connection.",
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
      await loadData();
      if (showToast) {
        showToast({ title: "Request Declined", message: "The buyer has been notified." });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const incoming = connections.filter((c) => c.sellerId === currentUser.userId);
  const outgoing = connections.filter((c) => c.buyerId === currentUser.userId);

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>My Connections (LoopConnect)</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
          Unlock individual buyer requests or view unlocked seller contacts. Unlocking one buyer never unlocks others.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card card-pad">Loading connections...</div>
      ) : (
        <div style={{ display: "grid", gap: 26 }}>
          <section>
            <h2 style={{ fontSize: "1.15rem", marginBottom: 12 }}>
              Incoming Buyer Requests ({incoming.length})
            </h2>
            {incoming.length === 0 ? (
              <div className="card card-pad">No buyer requests for your listings yet.</div>
            ) : (
              <div className="grid-cards">
                {incoming.map((c) => (
                  <div key={c.id} className="card card-pad">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <span className={`pill ${c.unlocked ? "pill-success" : "pill-warn"}`}>
                        {c.unlocked ? <Unlock size={12} /> : <Lock size={12} />} {c.status}
                      </span>
                      <span style={{ fontWeight: 700, color: "var(--forest-900)" }}>₹{c.listingPrice}</span>
                    </div>
                    <h3 style={{ fontSize: "1rem", marginBottom: 4 }}>{c.listingTitle}</h3>
                    <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", margin: "0 0 10px" }}>
                      Buyer: <strong>{c.buyerName}</strong> — "{c.message}"
                    </p>
                    {c.unlocked ? (
                      <div className="alert alert-success" style={{ marginBottom: 0, padding: 10 }}>
                        <div>
                          <ShieldCheck size={14} style={{ verticalAlign: "-2px" }} />{" "}
                          <strong>Buyer Contact:</strong>
                          <div style={{ fontSize: "0.82rem", marginTop: 2 }}>{c.buyerContact}</div>
                        </div>
                      </div>
                    ) : c.status !== "REJECTED" ? (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          className="btn btn-lime"
                          disabled={busyId === c.id}
                          onClick={() => handleUnlock(c.id)}
                        >
                          <Unlock size={15} /> Simulated Unlock (₹0 Demo)
                        </button>
                        <button
                          className="btn btn-outline"
                          disabled={busyId === c.id}
                          onClick={() => handleReject(c.id)}
                        >
                          <XCircle size={15} /> Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 style={{ fontSize: "1.15rem", marginBottom: 12 }}>
              My Sent Interests ({outgoing.length})
            </h2>
            {outgoing.length === 0 ? (
              <div className="card card-pad">You haven't expressed interest in any listings yet.</div>
            ) : (
              <div className="grid-cards">
                {outgoing.map((c) => (
                  <div key={c.id} className="card card-pad">
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                      <span className={`pill ${c.unlocked ? "pill-success" : "pill-soft"}`}>
                        {c.unlocked ? "SELLER UNLOCKED" : c.status}
                      </span>
                      <span style={{ fontWeight: 700 }}>₹{c.listingPrice}</span>
                    </div>
                    <h3 style={{ fontSize: "1rem", marginBottom: 4 }}>{c.listingTitle}</h3>
                    <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", margin: "0 0 10px" }}>
                      Seller: <strong>{c.sellerName}</strong>
                    </p>
                    {c.unlocked ? (
                      <div className="alert alert-success" style={{ marginBottom: 0, padding: 10 }}>
                        <div>
                          <strong>Seller Contact:</strong>
                          <div style={{ fontSize: "0.82rem", marginTop: 2 }}>{c.sellerContact}</div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        <Lock size={13} style={{ verticalAlign: "-2px" }} /> Contact hidden until seller unlocks.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
