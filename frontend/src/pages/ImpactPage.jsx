import { useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { api } from "../api";

export default function ImpactPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>Campus Impact Dashboard</h1>
          <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
            Live metrics computed directly from stored DynamoDB records (no fabricated environmental estimates).
          </p>
        </div>
        <button className="btn btn-outline" onClick={loadStats} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading || !stats ? (
        <div className="card card-pad">Computing metrics from DynamoDB...</div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Active Listings</div>
              <div className="stat-value">{stats.activeListings}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                {stats.totalListings} Total Listed
              </div>
            </div>
            <div className="stat-card">
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Available for Purchase</div>
              <div className="stat-value">{stats.saleListings}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Buy listings
              </div>
            </div>
            <div className="stat-card">
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Available for Rental</div>
              <div className="stat-value">{stats.rentalListings}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                LoopRent listings
              </div>
            </div>
            <div className="stat-card">
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Pending Requirements</div>
              <div className="stat-value">{stats.pendingRequests}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                {stats.matchedRequests} Matched
              </div>
            </div>
            <div className="stat-card">
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Successful Matches</div>
              <div className="stat-value">{stats.totalMatches}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Auto & LoopMatch matches
              </div>
            </div>
            <div className="stat-card">
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Interest Requests</div>
              <div className="stat-value">{stats.totalConnections}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                {stats.unlockedConnections} Unlocked connections
              </div>
            </div>
            <div className="stat-card">
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Completed Exchanges</div>
              <div className="stat-value">{stats.completedExchanges}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Marked Sold / Completed
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <h3 style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
              <BarChart3 size={18} /> Listings by Category
            </h3>
            <div style={{ display: "grid", gap: 10 }}>
              {Object.entries(stats.categoryBreakdown || {}).map(([cat, count]) => (
                <div key={cat} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 160, fontSize: "0.88rem", fontWeight: 600 }}>{cat}</div>
                  <div style={{ flex: 1, height: 10, background: "#e8eee9", borderRadius: 999, overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${Math.min(100, (count / Math.max(1, stats.totalListings)) * 100)}%`,
                        height: "100%",
                        background: "var(--forest-800)",
                      }}
                    />
                  </div>
                  <div style={{ width: 32, textAlign: "right", fontWeight: 700 }}>{count}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
