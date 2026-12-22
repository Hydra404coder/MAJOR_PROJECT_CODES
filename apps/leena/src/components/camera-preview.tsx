"use client";
import { useEffect, useRef } from "react";
import { resolvedScene, useWorkspace } from "@/lib/store";
import { safePosition } from "@/lib/robot";
export default function CameraPreview() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => {
      const canvas = ref.current;
      const ctx = canvas?.getContext("2d");
      if (!ctx || !canvas) return;
      const s = useWorkspace.getState();
      if (s.fault === "connection-loss") return;
      const r = s.robot,
        scene = resolvedScene(s),
        w = canvas.width,
        h = canvas.height,
        horizon = h * 0.47;
      const ceiling = ctx.createLinearGradient(0, 0, 0, horizon);
      ceiling.addColorStop(0, "#17241e");
      ceiling.addColorStop(1, "#727d6d");
      ctx.fillStyle = ceiling;
      ctx.fillRect(0, 0, w, horizon);
      const floor = ctx.createLinearGradient(0, horizon, 0, h);
      floor.addColorStop(0, "#73796a");
      floor.addColorStop(1, "#a7ab96");
      ctx.fillStyle = floor;
      ctx.fillRect(0, horizon, w, h);
      ctx.strokeStyle = "#c3c6b32b";
      ctx.lineWidth = 1;
      for (let i = -7; i <= 7; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 30, horizon);
        ctx.lineTo(w / 2 + i * 220, h);
        ctx.stroke();
      }
      for (let i = 1; i < 9; i++) {
        const y = horizon + (h - horizon) * ((i * i) / 81);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let px = 0; px < w; px += 3) {
        const offset = (px / w - 0.5) * 1.3,
          angle = r.heading + offset;
        let depth = 0.03;
        let point = r.position;
        for (; depth < 30; depth += 0.04) {
          point = {
            x: r.position.x + Math.sin(angle) * depth,
            y: r.position.y - Math.cos(angle) * depth,
          };
          if (!safePosition(scene, point)) break;
        }
        const corrected = depth * Math.cos(offset),
          height = Math.min(h * 2, (h * 1.1) / Math.max(0.2, corrected)),
          top = horizon - height * 0.52;
        const light = Math.max(22, 63 - corrected * 2.3);
        ctx.fillStyle = `hsl(${scene.id === "hospital" ? 42 : scene.id === "lab" ? 160 : 88} 10% ${light}%)`;
        ctx.fillRect(px, top, 3, height);
        ctx.fillStyle = "#14211735";
        ctx.fillRect(px, top + height * 0.28, 3, 2);
        ctx.fillRect(px, top + height * 0.72, 3, 2);
        if (
          Math.abs((point.x + 0.5) % 1) < 0.045 ||
          Math.abs((point.y + 0.5) % 1) < 0.045
        ) {
          ctx.fillStyle = "#20302533";
          ctx.fillRect(px, top, 3, height);
        }
      }
      // Camera reticle and optical overlays belong to the generated scene, not a remote camera.
      ctx.strokeStyle = "#e4ead070";
      ctx.lineWidth = 1;
      ctx.strokeRect(w * 0.08, h * 0.12, w * 0.84, h * 0.74);
      ctx.beginPath();
      ctx.moveTo(w / 2 - 15, h / 2);
      ctx.lineTo(w / 2 + 15, h / 2);
      ctx.moveTo(w / 2, h / 2 - 15);
      ctx.lineTo(w / 2, h / 2 + 15);
      ctx.stroke();
      ctx.font = "12px monospace";
      ctx.fillStyle = "#e5e9d4";
      ctx.fillText("LEENA / FRONT OPTICAL", 28, 32);
      ctx.fillText(new Date().toLocaleTimeString("en-GB"), w - 100, 32);
      ctx.fillText(
        `${(r.position.x * 0.5).toFixed(2)}m E   ${(r.position.y * 0.5).toFixed(2)}m N`,
        28,
        h - 25,
      );
      ctx.fillText("SCENE RENDER · 10 FPS", w - 190, h - 25);
    };
    draw();
    const timer = setInterval(draw, 100);
    return () => clearInterval(timer);
  }, []);
  return (
    <canvas
      ref={ref}
      width={960}
      height={540}
      aria-label="Generated front-camera view of the selected demo environment"
    />
  );
}
