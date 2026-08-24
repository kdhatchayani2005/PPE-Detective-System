"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/useAuth";
import type { Metadata } from "next";

export default function LoginPage() {
  const { signIn, signInAsDemo } = useAuth();
  const router                   = useRouter();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signIn(email, password);
      router.push("/monitor");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sign in failed.";
      setError(
        msg.includes("invalid-credential") || msg.includes("wrong-password")
          ? "Invalid email or password."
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
            AI Safety Monitor
          </span>
        </h1>
        <p className="brand-tagline">
          Real-time PPE detection powered by YOLOv8. Keep your workforce safe.
        </p>
        <div className="brand-features">
          {[
            ["⛑️", "5 PPE classes detected"],
            ["🎯", "YOLOv8 real-time inference"],
            ["📊", "Live annotated video feed"],
            ["🔒", "Zone-based safety rules"],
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
          <h2 className="auth-card-title">Welcome back 👋</h2>
          <p className="auth-card-subtitle">
            Sign in to your PPE Shield account
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label" htmlFor="email">Email address</label>
              <input
                id="email"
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
              <label className="form-label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            {error && <div className="auth-error">⚠️ {error}</div>}

            <button
              id="btn-login"
              type="submit"
              className="btn-primary"
              disabled={loading}
            >
              {loading ? "Signing in…" : "Sign In →"}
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
                signInAsDemo("supervisor", email || "supervisor@ppeshield.com");
                router.push("/monitor");
              }}
            >
              ⚡ Instant Demo Access (Skip Firebase)
            </button>
          </form>

          <div className="auth-footer">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="auth-link">
              Create one
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
