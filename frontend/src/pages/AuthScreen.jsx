import { useState } from "react";
import { KeyRound, LogIn, MailCheck, Recycle, ShieldAlert, UserPlus } from "lucide-react";
import {
  confirmResetPassword,
  confirmSignUp,
  getCognitoConfig,
  resendSignUpCode,
  resetPassword,
  signIn,
  signUp,
} from "../auth/cognito";

export default function AuthScreen({ onAuthenticated }) {
  const cognitoCfg = getCognitoConfig();
  const [view, setView] = useState("login"); // login | register | verify | forgot | reset
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await signIn({ email, password });
      if (!res.isSignedIn) {
        if (res.nextStep?.signInStep === "CONFIRM_SIGN_UP") {
          setNotice("Please verify your email address first using the verification code sent to your inbox.");
          setView("verify");
        } else {
          setError(`Additional step required: ${res.nextStep?.signInStep || "Unknown"}`);
        }
        return;
      }
      onAuthenticated(res.session);
    } catch (err) {
      if (err?.name === "UserNotConfirmedException") {
        setNotice("Please verify your email address first using the verification code sent to your inbox.");
        setView("verify");
      } else {
        setError(err?.message || "Login failed.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      const res = await signUp({ fullName, email, password });
      if (res.userConfirmed) {
        setNotice("Account created! You can now sign in.");
        setView("login");
      } else {
        setNotice(`Verification code sent to ${res.username}. Enter the code below to activate your account.`);
        setView("verify");
      }
    } catch (err) {
      setError(err?.message || "Registration failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await confirmSignUp({ email, code });
      setNotice("Email verified! You can now log in with your password.");
      setCode("");
      setView("login");
    } catch (err) {
      setError(err?.message || "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await resendSignUpCode(email);
      setNotice(`A fresh verification code has been sent to ${email}.`);
    } catch (err) {
      setError(err?.message || "Could not resend code.");
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await resetPassword(email);
      setNotice(`Password reset code sent to ${email}.`);
      setView("reset");
    } catch (err) {
      setError(err?.message || "Could not initiate password reset.");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await confirmResetPassword({ email, code, newPassword: password });
      setNotice("Password updated! Sign in with your new password.");
      setCode("");
      setPassword("");
      setConfirmPassword("");
      setView("login");
    } catch (err) {
      setError(err?.message || "Password reset failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "var(--bg-page)" }}>
      <div style={{ width: "100%", maxWidth: 460 }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "var(--forest-950)",
              color: "var(--lime-400)",
              display: "inline-grid",
              placeItems: "center",
              marginBottom: 10,
            }}
          >
            <Recycle size={28} />
          </div>
          <h1 style={{ fontSize: "1.65rem", color: "var(--forest-950)" }}>CAMPUSLOOP AI</h1>
          <p style={{ color: "var(--text-muted)", margin: "4px 0 0", fontSize: "0.9rem" }}>
            Your campus. Your resources. One intelligent loop.
          </p>
        </div>

        {!cognitoCfg.configured && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            <ShieldAlert size={20} style={{ flexShrink: 0 }} />
            <div style={{ fontSize: "0.84rem" }}>
              <strong>Cognito Not Configured:</strong> Set <code>VITE_COGNITO_USER_POOL_ID</code> and{" "}
              <code>VITE_COGNITO_CLIENT_ID</code> in <code>frontend/.env</code> (Region:{" "}
              <code>{cognitoCfg.region}</code>) and rebuild/restart.
            </div>
          </div>
        )}

        <div className="card card-pad">
          <div style={{ display: "flex", gap: 6, marginBottom: 18 }}>
            <button
              type="button"
              className={`btn ${view === "login" ? "btn-forest" : "btn-outline"}`}
              style={{ flex: 1 }}
              onClick={() => {
                setError("");
                setNotice("");
                setView("login");
              }}
            >
              <LogIn size={15} /> Login
            </button>
            <button
              type="button"
              className={`btn ${view === "register" ? "btn-forest" : "btn-outline"}`}
              style={{ flex: 1 }}
              onClick={() => {
                setError("");
                setNotice("");
                setView("register");
              }}
            >
              <UserPlus size={15} /> Register
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {notice && <div className="alert alert-success">{notice}</div>}

          {view === "login" && (
            <form onSubmit={handleLogin} style={{ display: "grid", gap: 12 }}>
              <div className="field">
                <label>University Email</label>
                <input
                  required
                  type="email"
                  className="input"
                  placeholder="student@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Password</label>
                <input
                  required
                  type="password"
                  className="input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-lime" disabled={busy || !cognitoCfg.configured}>
                {busy ? "Signing in..." : "Sign In"}
              </button>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setView("forgot")}
                  style={{ background: "none", border: "none", color: "var(--forest-800)", cursor: "pointer", padding: 0, fontWeight: 600 }}
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => setView("verify")}
                  style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 0 }}
                >
                  Verify email code
                </button>
              </div>
            </form>
          )}

          {view === "register" && (
            <form onSubmit={handleRegister} style={{ display: "grid", gap: 12 }}>
              <div className="field">
                <label>Full Name</label>
                <input
                  required
                  className="input"
                  placeholder="Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Email</label>
                <input
                  required
                  type="email"
                  className="input"
                  placeholder="student@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Password (min 8 chars)</label>
                <input
                  required
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Confirm Password</label>
                <input
                  required
                  type="password"
                  className="input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-forest" disabled={busy || !cognitoCfg.configured}>
                {busy ? "Creating Account..." : "Create Account"}
              </button>
            </form>
          )}

          {view === "verify" && (
            <form onSubmit={handleVerify} style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "var(--forest-900)" }}>
                <MailCheck size={18} /> Email Verification
              </div>
              <div className="field">
                <label>Email</label>
                <input
                  required
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Verification Code</label>
                <input
                  required
                  className="input"
                  placeholder="6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-lime" disabled={busy || !cognitoCfg.configured}>
                {busy ? "Verifying..." : "Verify Email"}
              </button>
              <button type="button" className="btn btn-outline" onClick={handleResend} disabled={busy || !email}>
                Resend Verification Code
              </button>
            </form>
          )}

          {view === "forgot" && (
            <form onSubmit={handleForgot} style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "var(--forest-900)" }}>
                <KeyRound size={18} /> Forgot Password
              </div>
              <div className="field">
                <label>Registered Email</label>
                <input
                  required
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-forest" disabled={busy || !cognitoCfg.configured}>
                {busy ? "Sending Code..." : "Send Reset Code"}
              </button>
            </form>
          )}

          {view === "reset" && (
            <form onSubmit={handleReset} style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "var(--forest-900)" }}>
                <KeyRound size={18} /> Reset Password
              </div>
              <div className="field">
                <label>Email</label>
                <input required type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="field">
                <label>Reset Code</label>
                <input required className="input" value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
              <div className="field">
                <label>New Password</label>
                <input required type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="field">
                <label>Confirm New Password</label>
                <input required type="password" className="input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-lime" disabled={busy || !cognitoCfg.configured}>
                {busy ? "Updating..." : "Reset Password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
