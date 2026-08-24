"use client";

// PPE Shield — ComplianceChart (Phase 2)
// Draws a smooth compliance-over-time line chart on a <canvas>.

import { useEffect, useRef } from "react";

interface DataPoint {
  timestamp: string;
  value: number; // 0–1
}

interface ComplianceChartProps {
  series: DataPoint[];
  width?: number;
  height?: number;
}

const ACCENT   = "#6366f1"; // violet
const FILL     = "rgba(99,102,241,0.12)";
const GRID     = "rgba(99,102,241,0.1)";
const TEXT_COL = "#475569";
const DANGER   = "#f43f5e";

export default function ComplianceChart({
  series,
  width  = 600,
  height = 180,
}: ComplianceChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width  = width  * dpr;
    canvas.height = height * dpr;
    canvas.style.width  = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const pad = { top: 16, right: 12, bottom: 28, left: 42 };
    const W = width  - pad.left - pad.right;
    const H = height - pad.top  - pad.bottom;

    if (series.length === 0) {
      ctx.fillStyle = TEXT_COL;
      ctx.font = "13px Inter, system-ui";
      ctx.textAlign = "center";
      ctx.fillText("No data yet — start detecting to see compliance history", width / 2, height / 2);
      return;
    }

    // Grid lines (0%, 50%, 100%)
    ctx.strokeStyle = GRID;
    ctx.lineWidth   = 1;
    for (const pct of [0, 0.5, 1]) {
      const y = pad.top + H - pct * H;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + W, y);
      ctx.stroke();

      ctx.fillStyle  = TEXT_COL;
      ctx.font       = "10px Inter, system-ui";
      ctx.textAlign  = "right";
      ctx.fillText(`${Math.round(pct * 100)}%`, pad.left - 6, y + 4);
    }

    // Data points → pixel coords
    const pts = series.map((d, i) => ({
      x: pad.left + (series.length === 1 ? W / 2 : (i / (series.length - 1)) * W),
      y: pad.top  + H - d.value * H,
    }));

    // Filled area
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pad.top + H);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(pts[pts.length - 1].x, pad.top + H);
    ctx.closePath();
    ctx.fillStyle = FILL;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      // Smooth cubic bezier
      const prev = pts[i - 1];
      const curr = pts[i];
      const cpX  = (prev.x + curr.x) / 2;
      ctx.bezierCurveTo(cpX, prev.y, cpX, curr.y, curr.x, curr.y);
    }
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth   = 2.5;
    ctx.lineJoin    = "round";
    ctx.stroke();

    // Danger zones (below 50%) — red tint
    for (const d of series) {
      if (d.value < 0.5) {
        const i = series.indexOf(d);
        const p = pts[i];
        ctx.fillStyle = "rgba(244,63,94,0.15)";
        ctx.fillRect(p.x - 2, p.y, 4, pad.top + H - p.y);
      }
    }

    // Dots on data points
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle   = ACCENT;
      ctx.shadowColor = ACCENT;
      ctx.shadowBlur  = 6;
      ctx.fill();
      ctx.shadowBlur  = 0;
    }

    // X-axis labels — first / last timestamp
    if (series.length >= 2) {
      const fmt = (ts: string) =>
        new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      ctx.fillStyle  = TEXT_COL;
      ctx.font       = "9px Inter, system-ui";
      ctx.textAlign  = "left";
      ctx.fillText(fmt(series[0].timestamp), pad.left, height - 4);
      ctx.textAlign  = "right";
      ctx.fillText(fmt(series[series.length - 1].timestamp), pad.left + W, height - 4);
    }
  }, [series, width, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: "100%", height: `${height}px`, display: "block" }}
    />
  );
}
