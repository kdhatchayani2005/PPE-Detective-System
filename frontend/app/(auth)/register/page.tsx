"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/useAuth";
import type { UserRole } from "@/lib/types";

export default function RegisterPage() {
  const { signUp, signInAsDemo } = useAuth();
  const router                   = useRouter();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [role,     setRole]     = useState<UserRole>("viewer");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      await signUp(email, password, role);
      router.push("/monitor");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Registration failed.";
      setError(
        msg.includes("email-already-in-use")
          ? "This email is already registered. Try signing in."
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      {/* ── Brand Panel ───────────────────────────────────────────────────── */}
      <div className="auth-brand">
        <div className="brand-logo">🛡️</div>
        <h1 className="brand-title">
          <span className="gradient-text">PPE Shield</span>
          <br />
          <span style={{ fontSize: "1.2rem", fontWeight: 500 }}>
            Create Account
          </span>
        </h1>
        <p className="brand-tagline">
          Join your team's safety monitoring workspace.
        </p>
        <div className="brand-features">
          {[
            ["👷", "Supervisor — manage zones & view dashboard"],
            ["👁️",  "Viewer — monitor live detection feed"],
            ["🔐", "Firebase-secured authentication"],
            ["📱", "Works on any device with a camera"],
          ].map(([icon, text]) => (
            <div key={text} className="brand-feat">
              <span>{icon}</span>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Form Panel ─────────────────────────────────────────────────────── */}
      <div className="auth-form-panel">
        <div className="auth-card glass">
          <h2 className="auth-card-title">Create account</h2>
          <p className="auth-card-subtitle">
            Set up your PPE Shield access
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label" htmlFor="reg-email">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                className="form-input"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="reg-password">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                className="form-input"
                placeholder="Min. 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="reg-confirm">
                Confirm password
              </label>
              <input
                id="reg-confirm"
                type="password"
                className="form-input"
                placeholder="Repeat password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="reg-role">
                Role
              </label>
              <select
                id="reg-role"
                className="form-input role-select"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
              >
                <option value="viewer">👁️ Viewer — Monitor feed</option>
                <option value="supervisor">👷 Supervisor — Full access</option>
              </select>
            </div>

            {error && <div className="auth-error">⚠️ {error}</div>}

            <button
              id="btn-register"
              type="submit"
              className="btn-primary"
              disabled={loading}
            >
              {loading ? "Creating account…" : "Create Account →"}
            </button>

            <button
              type="button"
              className="btn-secondary"
              style={{
                marginTop: "0.75rem",
                width: "100%",
                padding: "0.6rem",
                borderRadius: "8px",
                backgroundColor: "rgba(255, 255, 255, 0.08)",
                border: "1px solid rgba(255, 255, 255, 0.15)",
                color: "#e2e8f0",
                cursor: "pointer",
                fontWeight: 500,
              }}
              onClick={() => {
                signInAsDemo(role, email || "demo@ppeshield.com");
                router.push("/monitor");
              }}
            >
              ⚡ Instant Demo Access (Skip Firebase)
            </button>
          </form>

          <div className="auth-footer">
            Already have an account?{" "}
            <Link href="/login" className="auth-link">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
