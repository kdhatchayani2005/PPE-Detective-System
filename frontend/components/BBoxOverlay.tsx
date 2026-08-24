"use client";

// PPE Shield — BBoxOverlay Component
// Draws bounding boxes on a <canvas> that sits on top of the video/image element.
// The canvas is transparent; only the boxes are drawn.

import { useEffect, useRef, useCallback } from "react";
import type { BoundingBox, DetectionResult } from "@/lib/types";
import { CLASS_COLORS } from "@/lib/types";

interface BBoxOverlayProps {
  result:       DetectionResult | null;
  /** Natural (display) width of the source frame */
  frameWidth:   number;
  /** Natural (display) height of the source frame */
  frameHeight:  number;
  /** Width of the canvas container in CSS pixels */
  displayWidth: number;
  /** Height of the canvas container in CSS pixels */
  displayHeight: number;
}

export default function BBoxOverlay({
  result,
  frameWidth,
  frameHeight,
  displayWidth,
  displayHeight,
}: BBoxOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Match canvas resolution to display size
    canvas.width  = displayWidth;
    canvas.height = displayHeight;

    ctx.clearRect(0, 0, displayWidth, displayHeight);

    if (!result || !result.detections.length) return;

    // Scale factors from model frame → display pixels
    const scaleX = displayWidth  / (result.frame_width  || frameWidth  || 1);
    const scaleY = displayHeight / (result.frame_height || frameHeight || 1);

    for (const det of result.detections) {
      const x = det.x1 * scaleX;
      const y = det.y1 * scaleY;
      const w = (det.x2 - det.x1) * scaleX;
      const h = (det.y2 - det.y1) * scaleY;

      const color = CLASS_COLORS[det.class_name] ?? "#ffffff";

      // Box stroke
      ctx.strokeStyle = color;
      ctx.lineWidth   = 2.5;
      ctx.strokeRect(x, y, w, h);

      // Corner accents (aesthetic touch)
      const cs = Math.min(w, h, 16); // corner size
      ctx.lineWidth = 3;
      ctx.beginPath();
      // top-left
      ctx.moveTo(x, y + cs); ctx.lineTo(x, y); ctx.lineTo(x + cs, y);
      // top-right
      ctx.moveTo(x + w - cs, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + cs);
      // bottom-left
      ctx.moveTo(x, y + h - cs); ctx.lineTo(x, y + h); ctx.lineTo(x + cs, y + h);
      // bottom-right
      ctx.moveTo(x + w - cs, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - cs);
      ctx.stroke();

      // Label
      const label    = `${det.class_name}  ${(det.confidence * 100).toFixed(0)}%`;
      const fontSize = Math.max(11, Math.min(14, displayWidth / 50));
      ctx.font        = `600 ${fontSize}px Inter, system-ui, sans-serif`;
      const textW     = ctx.measureText(label).width;
      const textH     = fontSize + 6;
      const lx        = x;
      const ly        = y > textH + 4 ? y - textH - 4 : y + 4;

      // Label pill background
      ctx.fillStyle   = color + "cc"; // semi-transparent
      const radius    = 4;
      ctx.beginPath();
      ctx.roundRect(lx, ly, textW + 12, textH, radius);
      ctx.fill();

      // Label text
      ctx.fillStyle   = "#000";
      ctx.fillText(label, lx + 6, ly + textH - 5);
    }
  }, [result, frameWidth, frameHeight, displayWidth, displayHeight]);

  useEffect(() => {
    draw();
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width:  "100%",
        height: "100%",
        pointerEvents: "none",  // click-through
      }}
    />
  );
}
