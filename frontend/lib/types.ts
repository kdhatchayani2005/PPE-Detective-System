// PPE Shield — Shared TypeScript Types (Phase 1)
// All backend response shapes are mirrored here for end-to-end type safety.

// ─── PPE Classes ─────────────────────────────────────────────────────────────

export const PPE_CLASSES = ["helmet", "gloves", "boots", "jacket", "goggles"] as const;
export type PPEClass = (typeof PPE_CLASSES)[number];
export type DetectionClass = PPEClass | "person";

// ─── Bounding Box ─────────────────────────────────────────────────────────────

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  confidence: number;
  class_id: number;
  class_name: DetectionClass;
}

// ─── Detection Result ─────────────────────────────────────────────────────────

export interface DetectionResult {
  frame_id: string;
  timestamp: string;
  detections: BoundingBox[];
  inference_ms: number;
  person_count: number;
  ppe_counts: Record<PPEClass, number>;
  frame_width: number;
  frame_height: number;
  /** Base64-encoded annotated JPEG — present when return_annotated=true */
  annotated_image_b64?: string;
  /** True when model weights are missing and mock data is returned */
  _mock?: boolean;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export type UserRole = "supervisor" | "viewer";

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: UserRole;
}

// ─── UI helpers ───────────────────────────────────────────────────────────────

export type InputMode = "webcam" | "upload";

/** Colour map for bounding box drawing (CSS / canvas colours) */
export const CLASS_COLORS: Record<DetectionClass, string> = {
  helmet:  "#22c55e",  // green
  gloves:  "#f97316",  // orange
  boots:   "#38bdf8",  // sky-blue
  jacket:  "#22d3ee",  // cyan
  goggles: "#a855f7",  // violet
  person:  "#94a3b8",  // slate
};

export const CLASS_ICONS: Record<DetectionClass, string> = {
  helmet:  "⛑️",
  gloves:  "🧤",
  boots:   "👢",
  jacket:  "🦺",
  goggles: "🥽",
  person:  "🧑",
};

// ─── Phase 2 — History & Analytics ────────────────────────────────────────────

/** Persisted record of a single processed frame */
export interface FrameRecord {
  frame_id:         string;
  timestamp:        string;
  person_count:     number;
  ppe_counts:       Record<PPEClass, number>;
  inference_ms:     number;
  /** 0–1 fraction of required PPE present; -1 = skip (mock) */
  compliance_score: number;
  missing_ppe:      string[];
  is_violation:     boolean;
}

/** Aggregated compliance statistics over a set of FrameRecords */
export interface ComplianceStats {
  totalFrames:     number;
  totalViolations: number;
  avgCompliance:   number;   // 0–1
  avgInferenceMs:  number;
  byClass:         Record<PPEClass, number>;  // total detections per class
  complianceSeries: Array<{ timestamp: string; value: number }>;
}

export interface PPEComplianceSummary {
  cls:      PPEClass;
  detected: number;
  total:    number;
  rate:     number;  // 0–1
}

// ─── Phase 2 — Violation Alerts ─────────────────────────────────────────────

export interface ViolationAlert {
  id:          string;
  timestamp:   string;
  missing_ppe: string[];
  person_count: number;
}
