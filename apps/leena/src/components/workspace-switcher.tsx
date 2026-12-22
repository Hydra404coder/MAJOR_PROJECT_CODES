"use client";
import { useEffect, useRef } from "react";
import {
  Check,
  ChevronDown,
  Layers,
  Map,
  ShieldCheck,
  UserRound,
} from "lucide-react";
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
      <button aria-pressed={!admin} onClick={() => onChange(false)}>
        <UserRound size={13} />
        <span>User</span>
      </button>
      <button aria-pressed={admin} onClick={() => onChange(true)}>
        <ShieldCheck size={13} />
        <span>Admin</span>
      </button>
    </div>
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
          <Layers size={16} />
        </span>
        <span>
          LEENA workspace
          <small>
            {admin ? "Admin workspace" : "User workspace"} ·{" "}
            {scenes[scene].name.replace("The ", "")}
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
