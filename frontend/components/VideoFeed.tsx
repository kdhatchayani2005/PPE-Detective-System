"use client";

// PPE Shield — VideoFeed Component
// Handles BOTH webcam capture and image upload modes.
// Exposes a callback that fires with a Blob whenever a frame is ready to detect.

import {
  useRef,
  useEffect,
  useCallback,
  useState,
  forwardRef,
  useImperativeHandle,
} from "react";
import type { InputMode } from "@/lib/types";

export interface VideoFeedHandle {
  /** Capture the current video frame as a JPEG Blob */
  captureFrame: () => Promise<Blob | null>;
}

interface VideoFeedProps {
  mode:            InputMode;
  onFrameReady?:   (blob: Blob) => void;
  /** If true, auto-capture at `captureIntervalMs` when in webcam mode */
  autoCapture:     boolean;
  captureIntervalMs?: number;
  /** Annotated image to overlay (base64 JPEG data URL) */
  annotatedSrc?:   string | null;
  onDimensionsChange?: (w: number, h: number) => void;
}

export function createSamplePpeBlob(): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");

  if (!ctx) return Promise.reject(new Error("Canvas context unavailable"));

  // Background
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 0, 640, 480);
  ctx.fillStyle = "#334155";
  ctx.fillRect(40, 360, 560, 90);

  // Helmet (Yellow)
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(320, 150, 45, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(265, 150, 110, 10);

  // Head/Face
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.arc(320, 175, 30, 0, Math.PI * 2);
  ctx.fill();

  // Safety Goggles
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(300, 165, 40, 14);

  // High-Vis Orange Vest
  ctx.fillStyle = "#ea580c";
  ctx.fillRect(270, 205, 100, 120);

  // Reflective Stripes
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(270, 235, 100, 12);
  ctx.fillRect(270, 285, 100, 12);

  // Gloves (Lime Green)
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(240, 275, 25, 30);
  ctx.fillRect(375, 275, 25, 30);

  // Safety Boots (Sky Blue / Slate)
  ctx.fillStyle = "#64748b";
  ctx.fillRect(280, 325, 35, 75);
  ctx.fillRect(325, 325, 35, 75);
  ctx.fillStyle = "#0284c7";
  ctx.fillRect(275, 385, 42, 20);
  ctx.fillRect(325, 385, 42, 20);

  // Banner
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("PPE Shield — Worker Test Frame", 25, 40);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.9);
  });
}

const VideoFeed = forwardRef<VideoFeedHandle, VideoFeedProps>(
  (
    {
      mode,
      onFrameReady,
      autoCapture,
      captureIntervalMs = 1000,
      annotatedSrc,
      onDimensionsChange,
    },
    ref
  ) => {
    const videoRef       = useRef<HTMLVideoElement>(null);
    const canvasRef      = useRef<HTMLCanvasElement>(null);
    const streamRef      = useRef<MediaStream | null>(null);
    const intervalRef    = useRef<NodeJS.Timeout | null>(null);
    const [uploadedSrc, setUploadedSrc] = useState<string | null>(null);
    const [camError, setCamError]       = useState<string | null>(null);
    const [camReady, setCamReady]       = useState(false);

    // ── Webcam ──────────────────────────────────────────────────────────────

    const startWebcam = useCallback(async () => {
      setCamError(null);
      setCamReady(false);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "environment" },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            setCamReady(true);
            const vw = videoRef.current!.videoWidth;
            const vh = videoRef.current!.videoHeight;
            onDimensionsChange?.(vw, vh);
          };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setCamError(`Camera error: ${msg}. Check browser permissions.`);
      }
    }, [onDimensionsChange]);

    const stopWebcam = useCallback(() => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCamReady(false);
      if (videoRef.current) videoRef.current.srcObject = null;
    }, []);

    // ── Frame capture ───────────────────────────────────────────────────────

    const captureFrame = useCallback(async (): Promise<Blob | null> => {
      const video  = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return null;

      canvas.width  = video.videoWidth  || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0);

      return new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
      );
    }, []);

    // Expose captureFrame to parent via ref
    useImperativeHandle(ref, () => ({ captureFrame }), [captureFrame]);

    // ── Auto-capture interval ───────────────────────────────────────────────

    useEffect(() => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (mode === "webcam" && autoCapture && camReady && onFrameReady) {
        intervalRef.current = setInterval(async () => {
          const blob = await captureFrame();
          if (blob) onFrameReady(blob);
        }, captureIntervalMs);
      }
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }, [mode, autoCapture, camReady, captureIntervalMs, captureFrame, onFrameReady]);

    // ── Mode switching ──────────────────────────────────────────────────────

    useEffect(() => {
      if (mode === "webcam") {
        setUploadedSrc(null);
        startWebcam();
      } else {
        stopWebcam();
      }
      return () => stopWebcam();
    }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Image upload handler ────────────────────────────────────────────────

    const handleFileChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadedSrc(URL.createObjectURL(file));
        onDimensionsChange?.(0, 0); // reset until image loads
        if (onFrameReady) onFrameReady(file);
      },
      [onFrameReady, onDimensionsChange]
    );

    // ── Render ──────────────────────────────────────────────────────────────

    const loadSampleImage = useCallback(async () => {
      const blob = await createSamplePpeBlob();
      const url = URL.createObjectURL(blob);
      setUploadedSrc(url);
      onDimensionsChange?.(640, 480);
      if (onFrameReady) onFrameReady(blob);
    }, [onFrameReady, onDimensionsChange]);

    return (
      <div className="video-feed-container">
        {/* Hidden canvas for frame capture */}
        <canvas ref={canvasRef} style={{ display: "none" }} />

        {mode === "webcam" ? (
          <>
            {camError ? (
              <div
                className="cam-error"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "2rem",
                  textAlign: "center",
                  gap: "1rem",
                  backgroundColor: "rgba(15, 23, 42, 0.75)",
                  borderRadius: "12px",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                }}
              >
                <span style={{ fontSize: "2.5rem" }}>📷</span>
                <h3 style={{ color: "#f8fafc", margin: 0, fontWeight: 600 }}>No Camera Available</h3>
                <p style={{ color: "#94a3b8", maxWidth: "420px", fontSize: "0.9rem", margin: 0 }}>
                  No physical webcam detected or permissions denied. You can upload an image or load our pre-configured sample test image!
                </p>
                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center", marginTop: "0.5rem" }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: "0.55rem 1.1rem", fontSize: "0.85rem", cursor: "pointer" }}
                    onClick={loadSampleImage}
                  >
                    🖼️ Load Sample Test Image
                  </button>
                  <label
                    htmlFor="cam-fallback-upload"
                    className="btn-secondary"
                    style={{
                      padding: "0.55rem 1.1rem",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                      borderRadius: "8px",
                      backgroundColor: "rgba(255, 255, 255, 0.1)",
                      border: "1px solid rgba(255, 255, 255, 0.2)",
                      color: "#e2e8f0",
                      fontWeight: 500,
                    }}
                  >
                    📁 Upload Custom Image
                    <input
                      id="cam-fallback-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/bmp"
                      onChange={handleFileChange}
                      style={{ display: "none" }}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="video-wrapper">
                {/* Live webcam video */}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`video-el ${camReady ? "ready" : "loading"}`}
                />
                {/* Annotated overlay image (replaces raw stream during detection) */}
                {annotatedSrc && autoCapture && (
                  <img
                    src={annotatedSrc}
                    alt="Annotated frame"
                    className="annotated-overlay"
                  />
                )}
                {!camReady && (
                  <div className="cam-loading">
                    <div className="spinner" />
                    <p>Starting camera…</p>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* ── Upload mode ────────────────────────────────────────────────── */
          <div className="upload-area">
            {uploadedSrc ? (
              <div className="video-wrapper">
                <img
                  src={annotatedSrc ?? uploadedSrc}
                  alt="Uploaded / annotated"
                  className="upload-img"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    onDimensionsChange?.(img.naturalWidth, img.naturalHeight);
                  }}
                />
              </div>
            ) : (
              <label className="upload-drop-zone" htmlFor="file-upload">
                <span className="upload-icon">📁</span>
                <p className="upload-hint">
                  Drag & drop or <span className="upload-link">browse</span>
                </p>
                <p className="upload-formats">JPEG · PNG · WEBP · BMP</p>
                <input
                  id="file-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/bmp"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
              </label>
            )}
            {uploadedSrc && (
              <label className="change-image-btn" htmlFor="file-upload-change">
                🔄 Change Image
                <input
                  id="file-upload-change"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/bmp"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
              </label>
            )}
          </div>
        )}
      </div>
    );
  }
);

VideoFeed.displayName = "VideoFeed";
export default VideoFeed;
