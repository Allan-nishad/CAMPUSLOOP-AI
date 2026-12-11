import { Bell, Check, CheckCheck, ExternalLink } from "lucide-react";
import { api } from "../api";
import { useState } from "react";

export default function NotificationsPage({ notifications, onRefresh, onViewProduct, onViewConnections }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const markOne = async (notificationId) => {
    setBusy(true);
    setError("");
    try {
      await api.markNotificationsRead({ notificationId });
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const markAll = async () => {
    setBusy(true);
    setError("");
    try {
      await api.markNotificationsRead({ markAll: true });
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>Notifications</h1>
          <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
            Scoped to your authenticated account • Automatically refreshes every 12 seconds.
          </p>
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-outline" onClick={markAll} disabled={busy}>
            <CheckCheck size={16} /> Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {notifications.length === 0 ? (
        <div className="card card-pad">
          <Bell size={20} color="var(--text-muted)" />
          <p style={{ margin: "8px 0 0", color: "var(--text-muted)" }}>
            No notifications yet.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {notifications.map((n) => (
            <div
              key={n.id}
              className="card card-pad"
              style={{
                borderLeft: n.read ? "4px solid var(--border)" : "4px solid var(--lime-500)",
                background: n.read ? "#fff" : "#f8fdf2",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span className="pill pill-soft">{n.type}</span>
                    {!n.read && <span className="pill pill-rent">NEW</span>}
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                      {n.createdAt?.slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                  <h3 style={{ fontSize: "1rem", marginBottom: 4 }}>{n.title}</h3>
                  <p style={{ margin: "0 0 8px", fontSize: "0.88rem", color: "var(--text-muted)" }}>{n.message}</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {n.listingId && onViewProduct && (
                      <button
                        className="btn btn-outline"
                        style={{ padding: "5px 10px", fontSize: "0.76rem" }}
                        onClick={() => onViewProduct(n.listingId)}
                      >
                        <ExternalLink size={12} /> View Product
                      </button>
                    )}
                    {n.connectionId && onViewConnections && (
                      <button
                        className="btn btn-outline"
                        style={{ padding: "5px 10px", fontSize: "0.76rem" }}
                        onClick={() => onViewConnections()}
                      >
                        <ExternalLink size={12} /> Open Connections
                      </button>
                    )}
                  </div>
                </div>
                {!n.read && (
                  <button
                    className="btn btn-outline"
                    style={{ padding: "6px 10px", fontSize: "0.78rem" }}
                    disabled={busy}
                    onClick={() => markOne(n.id)}
                  >
                    <Check size={14} /> Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
