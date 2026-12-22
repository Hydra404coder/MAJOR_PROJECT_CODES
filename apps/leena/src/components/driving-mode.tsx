"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Battery,
  CircleStop,
  Gamepad2,
  Maximize2,
  Navigation,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { resolvedScene, useWorkspace } from "@/lib/store";
import CameraPreview from "./camera-preview";
import { useDialogFocus } from "./use-dialog-focus";

type Axes = { forward: number; turn: number };
const neutral: Axes = { forward: 0, turn: 0 };
const driveKeys = new Set([
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
]);
type LockableOrientation = ScreenOrientation & {
  lock?: (direction: "landscape") => Promise<void>;
};

export default function DrivingMode({ onClose }: { onClose(): void }) {
  const s = useWorkspace();
  const robot = s.robot;
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<Axes>({ ...neutral });
  const keys = useRef(new Set<string>());
  const braking = useRef(false);
  const cap = useRef(0.6);
  const [axes, setAxes] = useState<Axes>({ ...neutral });
  const [precision, setPrecision] = useState(true);
  const [rotated, setRotated] = useState(false);
  const [screenNote, setScreenNote] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const wasFullscreen = useRef(false);
  const mounted = useRef(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  const close = useCallback(() => {
    const state = useWorkspace.getState();
    state.drive(0, 0);
    if (state.robot.mode === "manual") state.manual(false);
    closeRef.current();
  }, []);
  useDialogFocus(root, close);

  const reset = useCallback(() => {
    touch.current = { ...neutral };
    keys.current.clear();
    setAxes({ ...neutral });
    useWorkspace.getState().drive(0, 0);
  }, []);
  const send = useCallback(() => {
    const state = useWorkspace.getState();
    if (braking.current || state.fault || state.robot.mode !== "manual") {
      state.drive(0, 0);
      return;
    }
    const pressed = (a: string, b: string) =>
      keys.current.has(a) || keys.current.has(b);
    const forward =
      touch.current.forward ||
      Number(pressed("w", "arrowup")) - Number(pressed("s", "arrowdown"));
    const turn =
      touch.current.turn ||
      Number(pressed("d", "arrowright")) - Number(pressed("a", "arrowleft"));
    state.drive(forward * cap.current, turn * cap.current);
    setAxes((current) =>
      current.forward === forward && current.turn === turn
        ? current
        : { forward, turn },
    );
  }, []);
  const padChange = (axis: keyof Axes, value: number) => {
    touch.current[axis] = value;
    send();
  };

  useEffect(() => {
    mounted.current = true;
    const heldKeys = keys.current;
    const keydown = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      const key = e.key.toLowerCase();
      if (e.code === "Space") {
        e.preventDefault();
        braking.current = true;
        reset();
        return;
      }
      if (!driveKeys.has(key)) return;
      e.preventDefault();
      if (e.repeat) return;
      const state = useWorkspace.getState();
      if (state.fault || state.robot.mode !== "manual") return;
      heldKeys.add(key);
      send();
    };
    const keyup = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        braking.current = false;
        reset();
        return;
      }
      const key = e.key.toLowerCase();
      if (!driveKeys.has(key)) return;
      e.preventDefault();
      heldKeys.delete(key);
      send();
    };
    const stop = () => {
      braking.current = false;
      reset();
    };
    const visibility = () => {
      if (document.hidden) stop();
    };
    const mq = window.matchMedia(
      "(orientation: portrait) and (max-width: 900px)",
    );
    const orientation = () => {
      stop();
      setRotated(mq.matches);
    };
    orientation();
    mq.addEventListener("change", orientation);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", visibility);
    const timer = setInterval(send, 80);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      heldKeys.clear();
      touch.current = { ...neutral };
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", visibility);
      mq.removeEventListener("change", orientation);
      const state = useWorkspace.getState();
      state.drive(0, 0);
      queueMicrotask(() => {
        const current = useWorkspace.getState();
        if (!mounted.current && current.robot.mode === "manual")
          current.manual(false);
      });
      if (document.fullscreenElement)
        void document.exitFullscreen?.().catch(() => {});
      try {
        screen.orientation?.unlock?.();
      } catch {}
    };
  }, [reset, send]);

  useEffect(() => {
    const change = () => {
      const active = document.fullscreenElement === root.current;
      setFullscreen(active);
      if (active) wasFullscreen.current = true;
      else if (wasFullscreen.current) {
        wasFullscreen.current = false;
        reset();
        close();
      }
    };
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, [close, reset]);
  useEffect(
    () =>
      useWorkspace.subscribe((state, previous) => {
        if (
          (state.fault !== previous.fault ||
            state.robot.mode !== previous.robot.mode) &&
          (state.fault || state.robot.mode !== "manual")
        )
          reset();
      }),
    [reset],
  );

  async function expand() {
    reset();
    try {
      if (!root.current?.requestFullscreen) throw Error("unavailable");
      await root.current.requestFullscreen();
      const orientation = screen.orientation as LockableOrientation;
      if (window.matchMedia("(pointer:coarse)").matches && orientation?.lock) {
        try {
          await orientation.lock("landscape");
          setScreenNote("");
        } catch {
          setScreenNote(
            "Landscape layout active. Rotate your phone for the best view.",
          );
        }
      }
    } catch {
      setScreenNote(
        "Fullscreen is unavailable here. Landscape controls are still ready.",
      );
    }
  }
  const disabled = !!s.fault || robot.mode !== "manual";
  const heading = ((((robot.heading * 180) / Math.PI) % 360) + 360) % 360;
  return createPortal(
    <div
      className="gamepad-overlay"
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Landscape driving mode"
    >
      <div className={`gamepad-stage ${rotated ? "is-rotated" : ""}`}>
        <header className="gamepad-top">
          <div className="gamepad-brand">
            <Gamepad2 size={21} />
            <span>
              LEENA <small>DRIVING MODE · DEMO</small>
            </span>
          </div>
          <div className="gamepad-environment">
            <i />
            {resolvedScene(s).name}
          </div>
          <div className="gamepad-actions">
            <span>
              <Battery size={16} />
              {Math.round(robot.battery)}%
            </span>
            <button
              className="gamepad-icon"
              aria-label="Fullscreen landscape"
              aria-pressed={fullscreen}
              onClick={() => void expand()}
            >
              <Maximize2 size={18} />
            </button>
            <button
              className="gamepad-icon"
              aria-label="Exit driving mode"
              onClick={close}
            >
              <X size={21} />
            </button>
          </div>
        </header>
        <div className="gamepad-view">
          <CameraPreview />
          <div className="gamepad-optical-label">
            <span>
              <i />
              FRONT OPTICAL
            </span>
            <span>SCENE PREVIEW</span>
          </div>
          <div className="gamepad-crosshair" />
          <div className="gamepad-telemetry">
            <span>
              <Navigation size={14} />
              {Math.abs(robot.speed).toFixed(2)} m/s
            </span>
            <span>{Math.round(heading)}° HEADING</span>
            <span>
              X {(robot.position.x * 0.5).toFixed(2)} · Y{" "}
              {(robot.position.y * 0.5).toFixed(2)} m
            </span>
          </div>
          {disabled && (
            <div className="gamepad-held">
              <ShieldCheck size={23} />
              <b>{s.fault ? "Motion held" : "Controls paused"}</b>
              <span>
                {s.fault ? s.fault.replaceAll("-", " ") : robot.notice}
              </span>
              <button
                onClick={() => {
                  reset();
                  if (s.fault) s.clearFault();
                  else {
                    try {
                      s.manual(true);
                    } catch {}
                  }
                }}
              >
                {s.fault ? "Reset fault" : "Enable controls"}
                <RotateCcw size={14} />
              </button>
            </div>
          )}
        </div>
        <div className="gamepad-stick gamepad-left">
          <div className="gamepad-stick-title">
            THROTTLE <kbd>W / S</kbd>
          </div>
          <Thumbstick
            axis="forward"
            value={axes.forward}
            disabled={disabled}
            rotated={rotated}
            onChange={(value) => padChange("forward", value)}
          />
          <small>FORWARD / REVERSE</small>
        </div>
        <div className="gamepad-stick gamepad-right">
          <div className="gamepad-stick-title">
            STEERING <kbd>A / D</kbd>
          </div>
          <Thumbstick
            axis="turn"
            value={axes.turn}
            disabled={disabled}
            rotated={rotated}
            onChange={(value) => padChange("turn", value)}
          />
          <small>TURN LEFT / RIGHT</small>
        </div>
        <footer className="gamepad-bottom">
          <button
            className="gamepad-speed"
            aria-pressed={precision}
            onClick={() => {
              reset();
              cap.current = precision ? 1 : 0.6;
              setPrecision(!precision);
            }}
          >
            {precision ? "Precision" : "Cruise"}
            <span>{precision ? "0.39" : "0.65"} m/s max</span>
          </button>
          <button
            className="gamepad-brake"
            onClick={() => {
              reset();
              s.inject("stop");
            }}
          >
            <CircleStop size={17} />
            STOP<kbd>SPACE</kbd>
          </button>
          <span className="gamepad-help">
            {screenNote || "Hold to drive · release to stop · Esc to exit"}
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function Thumbstick({
  axis,
  value,
  disabled,
  rotated,
  onChange,
}: {
  axis: keyof Axes;
  value: number;
  disabled: boolean;
  rotated: boolean;
  onChange(value: number): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || pointer.current !== e.pointerId) return;
    const rect = ref.current!.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2),
      dy = e.clientY - (rect.top + rect.height / 2);
    const localX = rotated ? dy : dx,
      localY = rotated ? -dx : dy;
    const radius = rect.width * 0.28;
    const raw = (axis === "forward" ? -localY : localX) / radius;
    const bounded = Math.max(-1, Math.min(1, raw));
    onChange(Math.abs(bounded) < 0.1 ? 0 : bounded);
  };
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    onChange(0);
  };
  return (
    <div
      className={`dual-thumbstick ${disabled ? "disabled" : ""}`}
      ref={ref}
      role="group"
      aria-label={
        axis === "forward"
          ? "Left throttle joystick"
          : "Right steering joystick"
      }
      aria-disabled={disabled}
      onPointerDown={(e) => {
        if (disabled || pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {axis === "forward" ? (
        <>
          <ArrowUp className="pad-up" size={19} />
          <ArrowDown className="pad-down" size={19} />
          <i className="pad-track vertical" />
        </>
      ) : (
        <>
          <ArrowLeft className="pad-left" size={19} />
          <ArrowRight className="pad-right" size={19} />
          <i className="pad-track horizontal" />
        </>
      )}
      <span
        className="dual-knob"
        style={{
          transform: `translate(${axis === "turn" ? value * 80 : 0}%,${axis === "forward" ? -value * 80 : 0}%)`,
        }}
      >
        <span />
      </span>
    </div>
  );
}
