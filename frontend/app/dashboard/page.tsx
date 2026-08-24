"use client";

// PPE Shield — Analytics Dashboard (Phase 2)
// Shows detection history, compliance charts, PPE frequency, and violation log.

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import AuthGuard from "@/components/AuthGuard";
import ComplianceChart from "@/components/ComplianceChart";
import {
  loadHistory,
  clearHistory,
  computeStats,
  computePPESummary,
} from "@/lib/history";
import type { FrameRecord, ComplianceStats, PPEComplianceSummary } from "@/lib/types";
import { CLASS_COLORS, CLASS_ICONS, PPE_CLASSES } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();

  const [history,  setHistory]  = useState<FrameRecord[]>([]);
  const [stats,    setStats]    = useState<ComplianceStats | null>(null);
  const [summary,  setSummary]  = useState<PPEComplianceSummary[]>([]);
  const [tab,      setTab]      = useState<"overview" | "violations" | "history">("overview");

  const refresh = useCallback(() => {
    const h = loadHistory();
    setHistory(h);
    setStats(computeStats(h));
    setSummary(computePPESummary(h));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleClear = () => {
    clearHistory();
    refresh();
  };

  const violations = history.filter((r) => r.is_violation).reverse();

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <AuthGuard>
      <div className="dash-shell">

        {/* ── Top Nav ───────────────────────────────────────────────────────── */}
        <nav className="navbar">
          <div className="nav-brand">
            <span className="nav-logo">🛡️</span>
            <span className="gradient-text">PPE Shield</span>
            <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 400 }}>
              Analytics
            </span>
          </div>
          <div className="nav-right">
            <button className="btn-signout" onClick={() => router.push("/monitor")}>
              ← Live Monitor
            </button>
            <button className="btn-signout" style={{ color: "var(--rose)", borderColor: "rgba(244,63,94,0.3)" }} onClick={handleClear}>
              🗑 Clear History
            </button>
          </div>
        </nav>

        {/* ── Stat Cards ────────────────────────────────────────────────────── */}
        <div className="dash-kpi-row">
          <KpiCard
            icon="📸"
            label="Frames Analysed"
            value={stats?.totalFrames ?? 0}
            sub="total processed"
          />
          <KpiCard
            icon="⚠️"
            label="Violations"
            value={stats?.totalViolations ?? 0}
            sub="PPE violations detected"
            danger={true}
          />
          <KpiCard
            icon="✅"
            label="Avg Compliance"
            value={`${Math.round((stats?.avgCompliance ?? 0) * 100)}%`}
            sub="helmet + jacket present"
            good={(stats?.avgCompliance ?? 0) >= 0.7}
          />
          <KpiCard
            icon="⚡"
            label="Avg Inference"
            value={`${Math.round(stats?.avgInferenceMs ?? 0)} ms`}
            sub="per frame"
          />
        </div>

        {/* ── Tabs ──────────────────────────────────────────────────────────── */}
        <div className="dash-tabs">
          {(["overview", "violations", "history"] as const).map((t) => (
            <button
              key={t}
              className={`dash-tab ${tab === t ? "active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t === "overview" ? "📊 Overview" : t === "violations" ? "⚠️ Violations" : "📋 Frame Log"}
            </button>
          ))}
        </div>

        {/* ── Tab Panels ────────────────────────────────────────────────────── */}
        <div className="dash-content">

          {tab === "overview" && (
            <div className="dash-grid">

              {/* Compliance chart */}
              <section className="dash-card dash-card-wide">
                <div className="dash-card-header">
                  <h2 className="dash-card-title">Compliance Over Time</h2>
                  <span className="dash-card-sub">{stats?.complianceSeries.length ?? 0} data points</span>
                </div>
                <div style={{ padding: "0.5rem 1rem 1rem" }}>
                  <ComplianceChart
                    series={stats?.complianceSeries ?? []}
                    height={180}
                  />
                </div>
              </section>

              {/* PPE detection frequency */}
              <section className="dash-card">
                <div className="dash-card-header">
                  <h2 className="dash-card-title">PPE Detection Rate</h2>
                  <span className="dash-card-sub">across all frames</span>
                </div>
                <div className="ppe-bar-list">
                  {summary.map((s) => (
                    <div key={s.cls} className="ppe-bar-row">
                      <span className="ppe-bar-icon">{CLASS_ICONS[s.cls]}</span>
                      <span className="ppe-bar-label">{s.cls}</span>
                      <div className="ppe-bar-track">
                        <div
                          className="ppe-bar-fill"
                          style={{
                            width:      `${Math.round(s.rate * 100)}%`,
                            background: CLASS_COLORS[s.cls],
                          }}
                        />
                      </div>
                      <span className="ppe-bar-pct">{Math.round(s.rate * 100)}%</span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Total detections by class */}
              <section className="dash-card">
                <div className="dash-card-header">
                  <h2 className="dash-card-title">Total Detections</h2>
                  <span className="dash-card-sub">cumulative count</span>
                </div>
                <div className="ppe-count-grid">
                  {PPE_CLASSES.map((cls) => (
                    <div
                      key={cls}
                      className="ppe-count-chip"
                      style={{ "--chip-color": CLASS_COLORS[cls] } as React.CSSProperties}
                    >
                      <span className="ppe-count-chip-icon">{CLASS_ICONS[cls]}</span>
                      <span className="ppe-count-chip-val">{stats?.byClass?.[cls] ?? 0}</span>
                      <span className="ppe-count-chip-label">{cls}</span>
                    </div>
                  ))}
                </div>
              </section>

            </div>
          )}

          {tab === "violations" && (
            <div style={{ padding: "1.5rem" }}>
              {violations.length === 0 ? (
                <EmptyState icon="✅" title="No violations recorded" sub="Start detecting — violations appear here when PPE is missing." />
              ) : (
                <div className="violations-table-wrap">
                  <table className="violations-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>People</th>
                        <th>Missing PPE</th>
                        <th>Compliance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {violations.map((v) => (
                        <tr key={v.frame_id} className="violation-row">
                          <td className="vt-time">{new Date(v.timestamp).toLocaleTimeString()}</td>
                          <td className="vt-people">{v.person_count} 👷</td>
                          <td className="vt-missing">
                            {v.missing_ppe.map((cls) => (
                              <span key={cls} className="missing-chip">
                                {CLASS_ICONS[cls as keyof typeof CLASS_ICONS] ?? "❓"} {cls}
                              </span>
                            ))}
                          </td>
                          <td className="vt-score" style={{ color: "var(--rose)" }}>
                            {Math.round(v.compliance_score * 100)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === "history" && (
            <div style={{ padding: "1.5rem" }}>
              {history.length === 0 ? (
                <EmptyState icon="📋" title="No history yet" sub="Frames will appear here as you run detections." />
              ) : (
                <div className="violations-table-wrap">
                  <table className="violations-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>People</th>
                        <th>Compliance</th>
                        <th>Inference</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...history].reverse().map((r) => (
                        <tr key={r.frame_id}>
                          <td className="vt-time">{new Date(r.timestamp).toLocaleTimeString()}</td>
                          <td className="vt-people">{r.person_count} 👷</td>
                          <td className="vt-score" style={{
                            color: r.compliance_score >= 0.8
                              ? "var(--emerald)"
                              : r.compliance_score >= 0.5
                              ? "var(--amber)"
                              : "var(--rose)",
                          }}>
                            {Math.round(r.compliance_score * 100)}%
                          </td>
                          <td style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                            {r.inference_ms.toFixed(0)} ms
                          </td>
                          <td>
                            {r.is_violation
                              ? <span className="status-chip violation">⚠️ Violation</span>
                              : <span className="status-chip ok">✅ OK</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </AuthGuard>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function KpiCard({
  icon,
  label,
  value,
  sub,
  danger,
  good,
}: {
  icon: string;
  label: string;
  value: string | number;
  sub: string;
  danger?: boolean;
  good?: boolean;
}) {
  return (
    <div className={`kpi-card glass ${danger ? "kpi-danger" : ""} ${good ? "kpi-good" : ""}`}>
      <span className="kpi-icon">{icon}</span>
      <div>
        <div className="kpi-value">{value}</div>
        <div className="kpi-label">{label}</div>
        <div className="kpi-sub">{sub}</div>
      </div>
    </div>
  );
}

function EmptyState({ icon, title, sub }: { icon: string; title: string; sub: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <p className="empty-title">{title}</p>
      <p className="empty-sub">{sub}</p>
    </div>
  );
}
