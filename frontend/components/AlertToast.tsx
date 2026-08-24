"use client";

// PPE Shield — AlertToast Component (Phase 2)
// Stack of PPE violation alerts that auto-dismiss after 6 seconds.

import { useEffect, useRef } from "react";
import type { ViolationAlert } from "@/lib/types";
import { CLASS_ICONS } from "@/lib/types";

interface AlertToastProps {
  alerts: ViolationAlert[];
  onDismiss: (id: string) => void;
}

export default function AlertToast({ alerts, onDismiss }: AlertToastProps) {
  // Auto-dismiss each alert after 6 s
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    for (const alert of alerts) {
      if (!timers.current.has(alert.id)) {
        const t = setTimeout(() => {
          onDismiss(alert.id);
          timers.current.delete(alert.id);
        }, 6000);
        timers.current.set(alert.id, t);
      }
    }
    // Clear timers for dismissed alerts
    for (const [id, t] of timers.current) {
      if (!alerts.find((a) => a.id === id)) {
        clearTimeout(t);
        timers.current.delete(id);
      }
    }
  }, [alerts, onDismiss]);

  // Cleanup on unmount
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
  }, []);

  if (alerts.length === 0) return null;

  return (
    <div className="alert-stack" aria-live="assertive">
      {alerts.map((alert) => (
        <div key={alert.id} className="alert-toast" role="alert">
          <div className="alert-toast-icon">⚠️</div>
          <div className="alert-toast-body">
            <p className="alert-toast-title">
              PPE Violation — {alert.person_count}{" "}
              {alert.person_count === 1 ? "person" : "people"} detected
            </p>
            <p className="alert-toast-desc">
              Missing:{" "}
              {alert.missing_ppe.map((cls) => (
                <span key={cls} className="alert-missing-tag">
                  {CLASS_ICONS[cls as keyof typeof CLASS_ICONS] ?? "❓"} {cls}
                </span>
              ))}
            </p>
          </div>
          <button
            className="alert-dismiss-btn"
            onClick={() => onDismiss(alert.id)}
            aria-label="Dismiss"
          >
            ✕
          </button>
          {/* Progress bar */}
          <div className="alert-progress" />
        </div>
      ))}
    </div>
  );
}
