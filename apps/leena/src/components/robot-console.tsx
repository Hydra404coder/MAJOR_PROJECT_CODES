"use client";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BatteryCharging,
  Camera,
  CircleStop,
  Compass,
  Gamepad2,
  LocateFixed,
  Maximize2,
  Navigation,
  PlugZap,
  Radio,
  RotateCcw,
  ShieldCheck,
  Signal,
  Thermometer,
  Wifi,
  X,
} from "lucide-react";
import { activeMission, resolvedScene, useWorkspace } from "@/lib/store";
import CameraPreview from "./camera-preview";
import DrivingMode from "./driving-mode";
import MissionMap from "./map";

export default function RobotConsole({
  notify,
}: {
  notify(message: string): void;
}) {
  const s = useWorkspace();
  const readOnly = s.settings.role === "admin";
  const robot = s.robot;
  const scene = resolvedScene(s);
  const mission = activeMission(s.missions);
  const [expanded, setExpanded] = useState(false);
  const [driving, setDriving] = useState(false);
  const act = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Control unavailable.");
    }
  };
  const nearest = [...scene.stations].sort(
    (a, b) =>
      Math.hypot(a.x - robot.position.x, a.y - robot.position.y) -
      Math.hypot(b.x - robot.position.x, b.y - robot.position.y),
  )[0];
  const heading = ((((robot.heading * 180) / Math.PI) % 360) + 360) % 360;
  const linked = s.fault !== "connection-loss";
  return (
    <section
      className={`robot-console ${readOnly ? "robot-monitor" : ""}`}
      aria-label={
        readOnly ? "Robot monitoring console" : "Robot driving console"
      }
    >
      <div className="pilot-heading">
        <div>
          <span className="eyebrow">
            {readOnly
              ? "ADMIN MONITORING · VIEW ONLY"
              : "ROBOT OPERATIONS · DEMO"}
          </span>
          <h2>{readOnly ? "Observe the robot." : "Take the controls."}</h2>
          <p>
            {readOnly
              ? "Live camera, location, battery, and health. Robot commands are available in User mode only."
              : "A view from the front. A little freedom to explore."}
          </p>
        </div>
        <span className={`pilot-status ${s.fault ? "holding" : ""}`}>
          <i />
          {s.fault
            ? "Motion held"
            : robot.mode === "returning"
              ? "Returning to dock"
              : robot.mode === "charging"
                ? "Charging"
                : robot.mode === "manual"
                  ? "Manual control"
                  : robot.mode === "mission"
                    ? "Mission in progress"
                    : "Standing by"}
        </span>
      </div>
      {!readOnly && (
        <div className="gamepad-launch">
          <div>
            <Gamepad2 size={22} />
            <span>
              <b>Two hands. Full control.</b>
              <small>Landscape gamepad ? dual sticks ? W A S D</small>
            </span>
          </div>
          <button
            className="button primary"
            disabled={
              !!mission ||
              !!s.fault ||
              ["returning", "charging"].includes(robot.mode)
            }
            onClick={() => {
              act(() => {
                s.manual(true);
                setDriving(true);
              });
            }}
          >
            <Maximize2 size={16} />
            Enter driving mode
          </button>
        </div>
      )}
      {!readOnly && driving && (
        <DrivingMode onClose={() => setDriving(false)} />
      )}
      <div className="pilot-grid">
        <section
          className={`camera-panel ${expanded ? "camera-expanded" : ""}`}
          aria-label="Front camera preview"
        >
          <div className="camera-title">
            <span>
              <Camera size={15} />
              Front camera <span className="camera-source">SCENE PREVIEW</span>
            </span>
            <button
              className="icon-button"
              aria-label={expanded ? "Exit expanded camera" : "Expand camera"}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <X size={17} /> : <Maximize2 size={17} />}
            </button>
          </div>
          <CameraPreview />
          {!linked && (
            <div className="camera-offline">
              <Wifi size={25} />
              <strong>Signal interrupted</strong>
              <span>Last frame retained. Motion is held.</span>
            </div>
          )}
          <div className="camera-footer">
            <span>
              <i className={linked ? "live-dot" : ""} />
              {linked ? "CAM 01 · Front optical" : "CAM 01 · Reconnecting"}
            </span>
            <span>
              {Math.round(heading)}° · {Math.abs(robot.speed).toFixed(2)} m/s
            </span>
          </div>
        </section>
        {!readOnly && (
          <section className="pilot-control panel">
            <div className="pilot-control-title">
              <span>
                <Gamepad2 size={18} />
                Drive control
              </span>
              <button
                className={`mode-button ${robot.mode === "manual" ? "enabled" : ""}`}
                aria-pressed={robot.mode === "manual"}
                onClick={() => act(() => s.manual(robot.mode !== "manual"))}
                disabled={
                  !!s.fault ||
                  !!mission ||
                  ["returning", "charging"].includes(robot.mode)
                }
              >
                {robot.mode === "manual" ? "Release control" : "Enable manual"}
              </button>
            </div>
            <Joystick
              disabled={driving || robot.mode !== "manual" || !!s.fault}
            />
            <p className="joystick-hint">
              {mission
                ? "Finish or cancel the mission to drive manually."
                : robot.mode === "manual"
                  ? "Hold and drag to drive. Release to stop."
                  : "Enable manual control to use the joystick."}
              <small>Keyboard: arrow keys or W A S D while focused</small>
            </p>
            <div className="pilot-motion">
              <span>
                <Navigation size={14} />
                {Math.abs(robot.speed).toFixed(2)}
                <small>m/s</small>
              </span>
              <span>
                <Compass size={14} />
                {Math.round(heading)}
                <small>degrees</small>
              </span>
            </div>
            <button className="stop-button" onClick={() => s.inject("stop")}>
              <CircleStop size={17} />
              Stop movement
            </button>
            {s.fault && (
              <button
                className="text-button full"
                onClick={() => {
                  s.clearFault();
                  notify("Fault reset. Enable control when ready.");
                }}
              >
                <RotateCcw size={14} />
                Reset {s.fault.replaceAll("-", " ")}
              </button>
            )}
          </section>
        )}
        <section className="panel location-panel">
          <div className="pilot-control-title">
            <span>
              <LocateFixed size={17} />
              Live position
            </span>
            <small>LOCAL MAP</small>
          </div>
          <MissionMap
            scene={scene}
            mission={mission}
            fault={!!s.fault}
            position={robot.position}
            heading={robot.heading}
          />
          <div className="location-readout">
            <div>
              <b>{nearest.name}</b>
              <small>{scene.name}</small>
            </div>
            <span>
              X {(robot.position.x * 0.5).toFixed(2)} m<br />Y{" "}
              {(robot.position.y * 0.5).toFixed(2)} m
            </span>
          </div>
        </section>
        <section className="panel charge-panel">
          <div className="pilot-control-title">
            <span>
              <BatteryCharging size={18} />
              Energy & docking
            </span>
            <span className="battery-percent">
              {Math.round(robot.battery)}
              <small>%</small>
            </span>
          </div>
          <div className="energy-bar">
            <i style={{ width: `${robot.battery}%` }} />
          </div>
          <div className="energy-details">
            <span>
              {robot.mode === "charging"
                ? "Charging · 24 V supply"
                : robot.battery <= 20
                  ? "Reserve level reached"
                  : "Battery health · Good"}
            </span>
            <span>
              {robot.mode === "charging"
                ? `${Math.ceil((100 - robot.battery) / 0.75)}s to full`
                : `≈ ${Math.round(robot.battery * 1.8)} min available`}
            </span>
          </div>
          {!readOnly ? (
            <label className="toggle-row">
              <span>
                <b>Automatic charging</b>
                <small>Return to dock at 20% battery.</small>
              </span>
              <input
                type="checkbox"
                aria-label="Automatic charging"
                checked={robot.autoCharge}
                onChange={(e) => s.autoCharge(e.target.checked)}
              />
            </label>
          ) : (
            <p className="robot-notice">
              Automatic charging: {robot.autoCharge ? "Enabled" : "Disabled"}.
              Docking is controlled in User mode.
            </p>
          )}
          <div
            className={`dock-stages ${["returning", "charging"].includes(robot.mode) ? "docking" : ""}`}
          >
            <span
              className={
                ["returning", "charging"].includes(robot.mode) ? "done" : ""
              }
            >
              <Navigation size={13} />
              Return
            </span>
            <i />
            <span
              className={
                robot.mode === "charging" || robot.dockProgress > 0
                  ? "done"
                  : ""
              }
            >
              <LocateFixed size={13} />
              Align
            </span>
            <i />
            <span className={robot.mode === "charging" ? "done" : ""}>
              <PlugZap size={13} />
              Charge
            </span>
          </div>
          {!readOnly && (
            <button
              className="button primary full"
              onClick={() =>
                act(() =>
                  ["returning", "charging"].includes(robot.mode)
                    ? s.undock()
                    : s.charge(),
                )
              }
              disabled={!!s.fault}
            >
              {["returning", "charging"].includes(robot.mode) ? (
                <>
                  <X size={15} />
                  {robot.mode === "charging"
                    ? "Stop charging / undock"
                    : "Cancel dock return"}
                </>
              ) : (
                <>
                  <BatteryCharging size={16} />
                  Return to charge
                </>
              )}
            </button>
          )}
          <p className="robot-notice">{robot.notice}</p>
        </section>
      </div>
      <div className="condition-strip" aria-label="Robot condition">
        <span>
          <ShieldCheck size={16} />
          <b>{s.fault ? "Safety hold" : "Guards enabled"}</b>
          <small>
            {s.fault
              ? s.fault.replaceAll("-", " ")
              : "Clearance & command freshness"}
          </small>
        </span>
        <span>
          <Thermometer size={16} />
          <b>
            {(
              35 +
              Math.abs(robot.speed) * 7 +
              (robot.mode === "charging" ? 3 : 0)
            ).toFixed(1)}
            °C
          </b>
          <small>Compute temperature</small>
        </span>
        <span>
          <Signal size={16} />
          <b>{linked ? "−48 dBm" : "No signal"}</b>
          <small>Bridge connection</small>
        </span>
        <span>
          <Radio size={16} />
          <b>
            {s.fault === "stale-sensor"
              ? "Stale"
              : linked
                ? "Fresh · 50 ms"
                : "Unavailable"}
          </b>
          <small>Sensor observations</small>
        </span>
      </div>
    </section>
  );
}

function Joystick({ disabled }: { disabled: boolean }) {
  const surface = useRef<HTMLDivElement>(null);
  const command = useRef({ x: 0, y: 0 });
  const pointer = useRef<number | null>(null);
  const keys = useRef(new Set<string>());
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const reset = () => {
    command.current = { x: 0, y: 0 };
    pointer.current = null;
    keys.current.clear();
    setKnob({ x: 0, y: 0 });
    useWorkspace.getState().drive(0, 0);
  };
  useEffect(() => {
    const pressedKeys = keys.current;
    const stop = () => {
      command.current = { x: 0, y: 0 };
      pointer.current = null;
      pressedKeys.clear();
      setKnob({ x: 0, y: 0 });
      useWorkspace.getState().drive(0, 0);
    };
    if (disabled) stop();
    const timer = setInterval(() => {
      if (!disabled)
        useWorkspace
          .getState()
          .drive(-command.current.y / 58, command.current.x / 58);
    }, 80);
    const visibility = () => {
      if (document.hidden) stop();
    };
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      command.current = { x: 0, y: 0 };
      pointer.current = null;
      pressedKeys.clear();
      clearInterval(timer);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", visibility);
      useWorkspace.getState().drive(0, 0);
    };
  }, [disabled]);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || pointer.current !== e.pointerId) return;
    const rect = surface.current!.getBoundingClientRect();
    let x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(x, y);
    if (length > 58) {
      x = (x / length) * 58;
      y = (y / length) * 58;
    }
    command.current = { x, y };
    setKnob({ x, y });
    useWorkspace.getState().drive(-y / 58, x / 58);
  };
  const keyboard = (e: KeyboardEvent<HTMLDivElement>, down: boolean) => {
    const key = e.key.toLowerCase();
    if (
      ![
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "w",
        "a",
        "s",
        "d",
      ].includes(key) ||
      disabled
    )
      return;
    e.preventDefault();
    if (down) keys.current.add(key);
    else keys.current.delete(key);
    const pressed = (a: string, b: string) =>
      keys.current.has(a) || keys.current.has(b);
    const x =
        (Number(pressed("arrowright", "d")) -
          Number(pressed("arrowleft", "a"))) *
        45,
      y =
        (Number(pressed("arrowdown", "s")) - Number(pressed("arrowup", "w"))) *
        45;
    command.current = { x, y };
    setKnob({ x, y });
    useWorkspace.getState().drive(-y / 58, x / 58);
  };
  return (
    <div
      className={`joystick ${disabled ? "disabled" : ""}`}
      ref={surface}
      role="group"
      aria-label="Driving joystick"
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onPointerDown={(e) => {
        if (disabled || pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={reset}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
      onBlur={reset}
      onKeyDown={(e) => keyboard(e, true)}
      onKeyUp={(e) => keyboard(e, false)}
    >
      <span className="joy-up">
        <ArrowUp size={17} />
      </span>
      <span className="joy-down">
        <ArrowDown size={17} />
      </span>
      <span className="joy-left">
        <ArrowLeft size={17} />
      </span>
      <span className="joy-right">
        <ArrowRight size={17} />
      </span>
      <div className="joystick-ring" />
      <div
        className="joystick-knob"
        style={{
          transform: `translate(${disabled ? 0 : knob.x}px,${disabled ? 0 : knob.y}px)`,
        }}
      >
        <Gamepad2 size={25} />
      </div>
    </div>
  );
}
