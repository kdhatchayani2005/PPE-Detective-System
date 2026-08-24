// PPE Shield — Detection History (Phase 2)
// Persists frame records in localStorage. Max 500 entries (ring-buffer).

import type { DetectionResult, FrameRecord, ComplianceStats, PPEComplianceSummary, PPEClass } from "./types";
import { PPE_CLASSES } from "./types";

const STORAGE_KEY = "ppe_shield_history";
const MAX_RECORDS = 500;
const PPE_REQUIRED = ["helmet", "jacket"] as const; // minimum PPE expected

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function computeComplianceScore(result: DetectionResult): number {
  if (result.person_count === 0) return 1; // no person → N/A, treat as 100%
  if (result._mock) return -1; // sentinel: skip mock frames

  let total = 0;
  let present = 0;
  for (const item of PPE_REQUIRED) {
    total++;
    if ((result.ppe_counts?.[item] ?? 0) > 0) present++;
  }
  return total === 0 ? 1 : present / total;
}

/** Returns a list of PPE classes that are missing (person detected, PPE not) */
export function getMissingPPE(result: DetectionResult): string[] {
  if (result.person_count === 0 || result._mock) return [];
  return PPE_REQUIRED.filter((cls) => (result.ppe_counts?.[cls] ?? 0) === 0);
}

// ─── Storage ─────────────────────────────────────────────────────────────────

export function loadHistory(): FrameRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as FrameRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveRecord(result: DetectionResult): FrameRecord | null {
  if (typeof window === "undefined") return null;
  if (result._mock) return null; // don't pollute history with mock data

  const score = computeComplianceScore(result);
  const missing = getMissingPPE(result);

  const record: FrameRecord = {
    frame_id:    result.frame_id,
    timestamp:   result.timestamp,
    person_count: result.person_count,
    ppe_counts:   result.ppe_counts,
    inference_ms: result.inference_ms,
    compliance_score: score,
    missing_ppe:  missing,
    is_violation: result.person_count > 0 && missing.length > 0,
  };

  try {
    const history = loadHistory();
    history.push(record);
    // Keep only the last MAX_RECORDS
    const trimmed = history.slice(-MAX_RECORDS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage full — silently ignore
  }
  return record;
}

export function clearHistory(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

// ─── Analytics ───────────────────────────────────────────────────────────────

export function computeStats(history: FrameRecord[]): ComplianceStats {
  const real = history.filter((r) => r.compliance_score >= 0);

  if (real.length === 0) {
    return {
      totalFrames:      0,
      totalViolations:  0,
      avgCompliance:    0,
      avgInferenceMs:   0,
      byClass:          { helmet: 0, gloves: 0, boots: 0, jacket: 0, goggles: 0 },
      complianceSeries: [],
    };
  }

  const totalViolations = real.filter((r) => r.is_violation).length;
  const avgCompliance   = real.reduce((s, r) => s + r.compliance_score, 0) / real.length;
  const avgInferenceMs  = real.reduce((s, r) => s + r.inference_ms, 0) / real.length;

  const byClass: Record<PPEClass, number> = { helmet: 0, gloves: 0, boots: 0, jacket: 0, goggles: 0 };
  for (const r of real) {
    for (const cls of PPE_CLASSES) {
      byClass[cls] += r.ppe_counts?.[cls] ?? 0;
    }
  }

  // Compliance over time — group by minute (up to last 60 data-points)
  const complianceSeries = real.slice(-60).map((r) => ({
    timestamp: r.timestamp,
    value:     r.compliance_score,
  }));

  return {
    totalFrames:     real.length,
    totalViolations,
    avgCompliance,
    avgInferenceMs,
    byClass,
    complianceSeries,
  };
}

export function computePPESummary(history: FrameRecord[]): PPEComplianceSummary[] {
  const total = history.filter((r) => r.person_count > 0).length || 1;
  const classes = ["helmet", "gloves", "boots", "jacket", "goggles"] as const;
  return classes.map((cls) => ({
    cls,
    detected: history.filter((r) => (r.ppe_counts?.[cls] ?? 0) > 0).length,
    total,
    rate: history.filter((r) => (r.ppe_counts?.[cls] ?? 0) > 0).length / total,
  }));
}
