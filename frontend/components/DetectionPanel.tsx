"use client";

// PPE Shield — DetectionPanel Component
// Sidebar panel showing real-time detection results, counts, and raw JSON.

import { useState } from "react";
import type { DetectionResult } from "@/lib/types";
import { PPE_CLASSES, CLASS_COLORS, CLASS_ICONS } from "@/lib/types";

interface DetectionPanelProps {
  result:      DetectionResult | null;
  isDetecting: boolean;
  fps?:        number;
}

export default function DetectionPanel({
  result,
  isDetecting,
  fps,
}: DetectionPanelProps) {
  const [showJson, setShowJson] = useState(false);

  return (
    <aside className="detection-panel">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="panel-header">
        <span className="panel-title">
          <span className="panel-icon">🔍</span> Detections
        </span>
        {isDetecting && (
          <span className="live-badge">
            <span className="live-dot" />
            LIVE
          </span>
        )}
      </div>

      {/* ── Status bar ────────────────────────────────────────────────────── */}
      <div className="panel-status">
        {result ? (
          <>
            <span className="status-item">
              🕒 {result.inference_ms.toFixed(0)} ms
            </span>
            {fps && (
              <span className="status-item">
                📸 {fps} fps
              </span>
            )}
            {result._mock && (
              <span className="status-mock">⚠️ Mock</span>
            )}
          </>
        ) : (
          <span className="status-idle">
            {isDetecting ? "Waiting for first frame…" : "Detection stopped"}
          </span>
        )}
      </div>

      {/* ── Person count ──────────────────────────────────────────────────── */}
      {result && (
        <div className="person-count-card">
          <span className="person-icon">👷</span>
          <div>
            <div className="person-count-num">{result.person_count}</div>
            <div className="person-count-label">
              {result.person_count === 1 ? "Person" : "People"} detected
            </div>
          </div>
        </div>
      )}

      {/* ── PPE class counts ─────────────────────────────────────────────── */}
      <div className="ppe-grid">
        {PPE_CLASSES.map((cls) => {
          const count = result?.ppe_counts?.[cls] ?? 0;
          const color = CLASS_COLORS[cls];
          return (
            <div
              key={cls}
              className={`ppe-card ${count > 0 ? "detected" : "missing"}`}
              style={{ "--accent-color": color } as React.CSSProperties}
            >
              <span className="ppe-icon">{CLASS_ICONS[cls]}</span>
              <span className="ppe-name">{cls}</span>
              <span className="ppe-count">{count}</span>
            </div>
          );
        })}
      </div>

      {/* ── Detection list ────────────────────────────────────────────────── */}
      {result && result.detections.length > 0 && (
        <div className="detection-list">
          <div className="section-label">All Detections</div>
          {result.detections.map((det, i) => (
            <div
              key={`${det.class_name}-${i}`}
              className="detection-item"
              style={{
                borderLeftColor: CLASS_COLORS[det.class_name],
              }}
            >
              <span className="det-icon">{CLASS_ICONS[det.class_name]}</span>
              <span className="det-name">{det.class_name}</span>
              <span
                className="det-confidence"
                style={{ color: CLASS_COLORS[det.class_name] }}
              >
                {(det.confidence * 100).toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {result && result.detections.length === 0 && (
        <div className="no-detections">
          <span>🫙</span>
          <p>No PPE detected in this frame.</p>
        </div>
      )}

      {/* ── JSON toggle ───────────────────────────────────────────────────── */}
      {result && (
        <div className="json-section">
          <button
            className="json-toggle-btn"
            onClick={() => setShowJson((p) => !p)}
          >
            {showJson ? "▲ Hide" : "▼ Show"} Raw JSON
          </button>
          {showJson && (
            <pre className="json-block">
              {JSON.stringify(
                { ...result, annotated_image_b64: result.annotated_image_b64 ? "[base64]" : undefined },
                null,
                2
              )}
            </pre>
          )}
        </div>
      )}
    </aside>
  );
}
