import { useEffect, useState } from "react";
import { ShieldCheck, User } from "lucide-react";
import { api } from "../api";

export default function SettingsPage({ currentUser, showToast }) {
  const [displayName, setDisplayName] = useState(currentUser?.name || "");
  const [contact, setContact] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await api.getMe();
        if (res.user) {
          setDisplayName(res.user.name || currentUser.name);
          setContact(res.user.contact || "");
        }
      } catch (err) {
        setError(err.message);
      }
    })();
  }, [currentUser.name]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setError("");
    try {
      await api.updateMe({ name: displayName, contact });
      if (showToast) {
        showToast({ title: "Profile Updated", message: "Your CAMPUSLOOP profile has been saved." });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)", display: "flex", alignItems: "center", gap: 10 }}>
          <User size={24} /> Profile & Account
        </h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
          Manage your student display name and LoopConnect contact preferences.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card card-pad" style={{ marginBottom: 20 }}>
        <form onSubmit={handleSaveProfile} style={{ display: "grid", gap: 14 }}>
          <div className="form-grid">
            <div className="field">
              <label>Full / Display Name</label>
              <input
                required
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Verified Email</label>
              <input className="input" disabled value={currentUser.email} />
            </div>
            <div className="field">
              <label>Campus</label>
              <input className="input" disabled value={currentUser.campus} />
            </div>
            <div className="field">
              <label>LoopConnect Contact (Email / Handle — Shown Only After Unlock)</label>
              <input
                className="input"
                placeholder="e.g. campus email or preferred handle (no phone numbers)"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-forest" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>

      <div className="alert alert-info" style={{ marginBottom: 0 }}>
        <ShieldCheck size={18} style={{ flexShrink: 0 }} />
        <div style={{ fontSize: "0.84rem" }}>
          <strong>Privacy & Security:</strong> Your email and LoopConnect contact details are never displayed publicly on
          marketplace listings. Contact details are only shared with a specific buyer or seller after you unlock that
          connection.
        </div>
      </div>
    </div>
  );
}
