"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";

import AuthGuard   from "@/components/AuthGuard";
import VideoFeed, { type VideoFeedHandle, createSamplePpeBlob } from "@/components/VideoFeed";
import DetectionPanel from "@/components/DetectionPanel";
import AlertToast from "@/components/AlertToast";
import { detectFrame, getHealth } from "@/lib/api";
import { useAuth } from "@/lib/useAuth";
import type { DetectionResult, InputMode, ViolationAlert } from "@/lib/types";
import { saveRecord, getMissingPPE } from "@/lib/history";

// ─── Types ────────────────────────────────────────────────────────────────────

type ApiStatus = "checking" | "ok" | "error";

// ─── Navbar ───────────────────────────────────────────────────────────────────

function Navbar({
  user,
  apiStatus,
  modelLoaded,
  onSignOut,
  onDashboard,
}: {
  user: { email: string | null; role: string; displayName: string | null } | null;
  apiStatus: ApiStatus;
  modelLoaded: boolean;
  onSignOut: () => void;
  onDashboard: () => void;
}) {
  return (
    <nav className="navbar">
      <div className="nav-brand">
        <span className="nav-logo">🛡️</span>
        <span className="gradient-text">PPE Shield</span>
        <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 400 }}>
          Phase 2
        </span>
      </div>
      <div className="nav-right">
        {/* API / Model status */}
        <div className="api-status">
          <span className={`api-dot ${apiStatus}`} />
          <span className="api-label">
            {apiStatus === "checking"
              ? "Connecting…"
              : apiStatus === "ok"
              ? modelLoaded
                ? "Model ready"
                : "Mock mode"
              : "API offline"}
          </span>
        </div>
        {/* Dashboard link */}
        <button className="btn-signout" onClick={onDashboard}>
          📊 Dashboard
        </button>
        {/* User info */}
        {user && (
          <>
            <span className="nav-user">{user.email}</span>
            <span className="nav-role-badge">{user.role}</span>
            <button className="btn-signout" onClick={onSignOut}>
              Sign out
            </button>
          </>
        )}
      </div>
    </nav>
  );
}

// ─── Monitor Page ─────────────────────────────────────────────────────────────

export default function MonitorPage() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  // ── State ──────────────────────────────────────────────────────────────────

  const [mode,         setMode]         = useState<InputMode>("webcam");
  const [isDetecting,  setIsDetecting]  = useState(false);
  const [result,       setResult]       = useState<DetectionResult | null>(null);
  const [annotatedSrc, setAnnotatedSrc] = useState<string | null>(null);
  const [error,        setError]        = useState<string | null>(null);
  const [apiStatus,    setApiStatus]    = useState<ApiStatus>("checking");
  const [modelLoaded,  setModelLoaded]  = useState(false);
  const [fps,          setFps]          = useState<number | undefined>();
  const [interval,     setIntervalMs]   = useState(1000); // ms between captures
  const [frameW,       setFrameW]       = useState(640);
  const [frameH,       setFrameH]       = useState(480);
  const [dispW,        setDispW]        = useState(640);
  const [dispH,        setDispH]        = useState(480);
  const [alerts,       setAlerts]       = useState<ViolationAlert[]>([]);

  const videoRef    = useRef<VideoFeedHandle>(null);
  const fpsCountRef = useRef<{ frames: number; start: number }>({ frames: 0, start: Date.now() });
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Health check ───────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const h = await getHealth();
        if (!cancelled) {
          setApiStatus("ok");
          setModelLoaded(h.model_loaded);
        }
      } catch {
        if (!cancelled) setApiStatus("error");
      }
    }
    check();
    const t = setInterval(check, 15_000); // re-check every 15s
    return () => { cancelled = true; clearInterval(t); };
  }, []);

  // ── Track container display size for bbox scaling ─────────────────────────

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDispW(entry.contentRect.width);
        setDispH(entry.contentRect.height);
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // ── Core detection callback ────────────────────────────────────────────────

  const handleFrame = useCallback(async (blob: Blob) => {
    setError(null);
    try {
      const res = await detectFrame(blob, true);
      setResult(res);

      if (res.annotated_image_b64) {
        setAnnotatedSrc(`data:image/jpeg;base64,${res.annotated_image_b64}`);
      }

      // Save to history
      saveRecord(res);

      // Fire violation alert if person detected with missing PPE
      const missing = getMissingPPE(res);
      if (missing.length > 0 && res.person_count > 0) {
        const alert: ViolationAlert = {
          id:           res.frame_id,
          timestamp:    res.timestamp,
          missing_ppe:  missing,
          person_count: res.person_count,
        };
        setAlerts((prev) => {
          // Deduplicate & keep max 3 alerts
          const filtered = prev.filter((a) => a.id !== alert.id);
          return [...filtered, alert].slice(-3);
        });
      }

      // Rolling FPS counter
      fpsCountRef.current.frames++;
      const elapsed = (Date.now() - fpsCountRef.current.start) / 1000;
      if (elapsed >= 2) {
        setFps(Math.round(fpsCountRef.current.frames / elapsed));
        fpsCountRef.current = { frames: 0, start: Date.now() };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Detection failed.";
      setError(msg);
    }
  }, []);

  // ── Upload-mode manual detect ──────────────────────────────────────────────

  const handleUploadFrame = useCallback(
    async (blob: Blob) => {
      setIsDetecting(true);
      await handleFrame(blob);
      setIsDetecting(false);
    },
    [handleFrame]
  );

  // ── Start / stop detection ────────────────────────────────────────────────

  const toggleDetection = () => {
    if (!isDetecting) {
      setResult(null);
      setAnnotatedSrc(null);
      setError(null);
      fpsCountRef.current = { frames: 0, start: Date.now() };
      setIsDetecting(true);
    } else {
      setIsDetecting(false);
      setAnnotatedSrc(null);
      setFps(undefined);
    }
  };

  // ── Mode switch ────────────────────────────────────────────────────────────

  const switchMode = (newMode: InputMode) => {
    setIsDetecting(false);
    setMode(newMode);
    setResult(null);
    setAnnotatedSrc(null);
    setError(null);
    setFps(undefined);
  };

  // ── Sign out ───────────────────────────────────────────────────────────────

  const handleSignOut = async () => {
    setIsDetecting(false);
    await signOut();
    router.push("/login");
  };

  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const goToDashboard = () => router.push("/dashboard");

  const handleLoadSample = async () => {
    switchMode("upload");
    const blob = await createSamplePpeBlob();
    await handleUploadFrame(blob);
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <AuthGuard>
      <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>

        <Navbar
          user={user}
          apiStatus={apiStatus}
          modelLoaded={modelLoaded}
          onSignOut={handleSignOut}
          onDashboard={goToDashboard}
        />

        {/* Violation alert toasts */}
        <AlertToast alerts={alerts} onDismiss={dismissAlert} />

        <div className="monitor-page">

          {/* ── Toolbar ─────────────────────────────────────────────────── */}
          <div className="monitor-toolbar">

            {/* Mode toggle */}
            <div className="mode-toggle">
              <button
                id="btn-mode-webcam"
                className={`mode-btn ${mode === "webcam" ? "active" : ""}`}
                onClick={() => switchMode("webcam")}
              >
                📷 Webcam
              </button>
              <button
                id="btn-mode-upload"
                className={`mode-btn ${mode === "upload" ? "active" : ""}`}
                onClick={() => switchMode("upload")}
              >
                📁 Upload Image
              </button>
              <button
                type="button"
                className="mode-btn"
                style={{
                  border: "1px solid rgba(56, 189, 248, 0.4)",
                  color: "#38bdf8",
                  background: "rgba(56, 189, 248, 0.08)",
                }}
                onClick={handleLoadSample}
              >
                🖼️ Load Sample Test Image
              </button>
            </div>

            {/* Detection toggle (webcam only) */}
            {mode === "webcam" && (
              <>
                <button
                  id="btn-detect-toggle"
                  className={`btn-detect ${isDetecting ? "stop" : "start"}`}
                  onClick={toggleDetection}
                >
                  {isDetecting ? "⏹ Stop Detection" : "▶ Start Detection"}
                </button>

                {/* Capture interval */}
                <span className="toolbar-label">Interval:</span>
                <select
                  id="select-interval"
                  className="interval-select"
                  value={interval}
                  onChange={(e) => setIntervalMs(Number(e.target.value))}
                  disabled={isDetecting}
                >
                  <option value={500}>0.5s</option>
                  <option value={1000}>1s</option>
                  <option value={2000}>2s</option>
                  <option value={3000}>3s</option>
                </select>
              </>
            )}

            {/* Error banner */}
            {error && (
              <span style={{ fontSize: "0.8rem", color: "var(--rose)", marginLeft: "0.5rem" }}>
                ⚠️ {error}
              </span>
            )}

            {/* API status pill (right-aligned) */}
            <div className="api-status" style={{ marginLeft: "auto" }}>
              <span className={`api-dot ${apiStatus}`} />
              <span className="api-label">
                {apiStatus === "ok"
                  ? modelLoaded
                    ? "YOLOv8 ready"
                    : "⚠️ Mock mode — add weights"
                  : apiStatus === "checking"
                  ? "Connecting to API…"
                  : "❌ Backend offline"}
              </span>
            </div>
          </div>

          {/* ── Main body ────────────────────────────────────────────────── */}
          <div className="monitor-body">

            {/* Video / image area */}
            <div ref={containerRef} style={{ position: "relative", overflow: "hidden" }}>
              <VideoFeed
                ref={videoRef}
                mode={mode}
                autoCapture={mode === "webcam" && isDetecting}
                captureIntervalMs={interval}
                annotatedSrc={annotatedSrc}
                onFrameReady={mode === "upload" ? handleUploadFrame : handleFrame}
                onDimensionsChange={(w, h) => { setFrameW(w); setFrameH(h); }}
              />
            </div>

            {/* Detection results panel */}
            <DetectionPanel
              result={result}
              isDetecting={isDetecting}
              fps={fps}
            />
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
