"use client";
import { useEffect, useRef } from "react";
import { Check, ChevronDown, Map, ShieldCheck, UserRound } from "lucide-react";
import { scenes, type SceneId } from "@/lib/engine";
export function RoleSwitch({
  admin,
  onChange,
}: {
  admin: boolean;
  onChange(value: boolean): void;
}) {
  return (
    <div className="role-switch" role="group" aria-label="Workspace role">
      <button
        aria-label="User"
        aria-pressed={!admin}
        onClick={() => onChange(false)}
      >
        <UserRound size={16} />
        <span>
          User<small>Run missions</small>
        </span>
      </button>
      <button
        aria-label="Admin"
        aria-pressed={admin}
        onClick={() => onChange(true)}
      >
        <ShieldCheck size={16} />
        <span>
          Admin<small>View &amp; update</small>
        </span>
      </button>
    </div>
  );
}
export function WorkspaceMode({
  admin,
  onAction,
}: {
  admin: boolean;
  onAction(): void;
}) {
  const Icon = admin ? ShieldCheck : UserRound;
  return (
    <section className="workspace-mode" aria-label="Current workspace mode">
      <div className="workspace-mode-icon">
        <Icon size={25} />
      </div>
      <div className="workspace-mode-copy">
        <span className="mode-label">{admin ? "ADMIN MODE" : "USER MODE"}</span>
        <h2>{admin ? "Monitor. Review. Update." : "Plan. Drive. Explore."}</h2>
        <p className="mode-description-full">
          {admin
            ? "View robot activity and update workspace configuration. Mission commands and driving are available in User mode only."
            : "Run missions, drive the robot, and review your activity. Workspace configuration lives in Admin mode."}
        </p>
        <p className="mode-description-short">
          {admin
            ? "View activity. Update configuration."
            : "Your missions, driving, and activity."}
        </p>
        <div
          className="mode-capabilities"
          aria-label={admin ? "Admin capabilities" : "User capabilities"}
        >
          {(admin
            ? ["Live monitoring", "Station updates", "Mission availability"]
            : ["Mission planning", "Live driving", "Activity reports"]
          ).map((item) => (
            <span key={item}>
              <Check size={12} />
              {item}
            </span>
          ))}
        </div>
      </div>
      <button className="button mode-action" onClick={onAction}>
        {admin ? "Return to user view" : "Explore missions"}
        <ChevronDown size={15} className="mode-action-arrow" />
      </button>
    </section>
  );
}
export default function WorkspaceSwitcher({
  admin,
  scene,
  onRole,
  onScene,
}: {
  admin: boolean;
  scene: SceneId;
  onRole(value: boolean): void;
  onScene(value: SceneId): void;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        ref.current.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current) ref.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const dismiss = () => {
    if (ref.current) ref.current.open = false;
  };
  return (
    <details ref={ref} className="workspace-picker">
      <summary
        className="workspace-label"
        aria-label="Choose workspace and environment"
      >
        <span className="workspace-avatar">
          {admin ? <ShieldCheck size={16} /> : <UserRound size={16} />}
        </span>
        <span>
          {admin ? "Admin workspace" : "User workspace"}
          <small>
            {scenes[scene].name.replace("The ", "")} ·{" "}
            {admin ? "View & update" : "Robot operations"}
          </small>
        </span>
        <ChevronDown size={14} />
      </summary>
      <div className="workspace-options">
        <span className="eyebrow">WORKSPACE VIEW</span>
        {[
          { name: "User workspace", admin: false, icon: UserRound },
          { name: "Admin workspace", admin: true, icon: ShieldCheck },
        ].map((item) => (
          <button
            key={item.name}
            className={admin === item.admin ? "selected" : ""}
            onClick={() => {
              onRole(item.admin);
              dismiss();
            }}
          >
            <item.icon size={15} />
            <span>{item.name}</span>
            {admin === item.admin && <Check size={13} />}
          </button>
        ))}
        <span className="eyebrow">ENVIRONMENT</span>
        {Object.values(scenes).map((item) => (
          <button
            key={item.id}
            className={scene === item.id ? "selected" : ""}
            onClick={() => {
              onScene(item.id);
              dismiss();
            }}
          >
            <Map size={15} />
            <span>{item.name}</span>
            {scene === item.id && <Check size={13} />}
          </button>
        ))}
      </div>
    </details>
  );
}
