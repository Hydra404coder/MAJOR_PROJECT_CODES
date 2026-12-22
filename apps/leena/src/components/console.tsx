"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Battery,
  Bell,
  Boxes,
  Check,
  CheckCheck,
  CircleStop,
  Clock3,
  Compass,
  FlaskConical,
  House,
  Layers,
  LayoutDashboard,
  LocateFixed,
  Map,
  Menu,
  Mic,
  Package,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Route,
  ScanLine,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  Wifi,
  X,
  type LucideIcon,
} from "lucide-react";
import { activeMission, resolvedScene, useWorkspace } from "@/lib/store";
import {
  scenes,
  templates,
  type Fault,
  type Mission,
  type SceneId,
  type TemplateId,
} from "@/lib/engine";
import MissionMap from "./map";
import RobotConsole from "./robot-console";
import WorkspaceSwitcher, {
  RoleSwitch,
  WorkspaceMode,
} from "./workspace-switcher";
import { useDialogFocus } from "./use-dialog-focus";
type View =
  | "overview"
  | "missions"
  | "workspace"
  | "history"
  | "settings"
  | "admin";
type Message = {
  role: "user" | "assistant";
  text: string;
  proposal?: { template: TemplateId; destinations: string[] };
};
const icons: Record<string, LucideIcon> = {
  scan: ScanLine,
  package: Package,
  boxes: Boxes,
  shield: ShieldCheck,
  map: Map,
  flask: FlaskConical,
};
const nav: { id: View; name: string; icon: LucideIcon }[] = [
  { id: "overview", name: "Overview", icon: LayoutDashboard },
  { id: "missions", name: "Missions", icon: Compass },
  { id: "workspace", name: "Live workspace", icon: Map },
  { id: "history", name: "Activity", icon: Activity },
];
const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
function Badge({
  children,
  amber = false,
}: {
  children: ReactNode;
  amber?: boolean;
}) {
  return (
    <span className={`badge ${amber ? "amber" : ""}`}>
      <i />
      {children}
    </span>
  );
}
function PanelTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="panel-title">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}
function exportMission(m: Mission, format: "json" | "csv") {
  const content =
    format === "json"
      ? JSON.stringify({ ...m, evidence: "Demo simulation" }, null, 2)
      : [
          "time,type,message",
          ...m.events.map((e) =>
            [e.at, e.kind, e.message]
              .map((v) => `"${v.replaceAll('"', '""')}"`)
              .join(","),
          ),
        ].join("\n");
  const url = URL.createObjectURL(
    new Blob([content], {
      type: format === "json" ? "application/json" : "text/csv",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `leena-${m.id}.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}
export default function Console() {
  const state = useWorkspace();
  const mission = activeMission(state.missions);
  const scene = resolvedScene(state);
  const [view, setView] = useState<View>("overview");
  const admin = state.settings.role === "admin";
  const workspaceNav = nav.map((item) => ({
    ...item,
    name:
      admin && item.id === "missions"
        ? "Mission library"
        : admin && item.id === "workspace"
          ? "Live monitor"
          : item.name,
  }));
  const setAdmin = (value: boolean) =>
    state.configure({ role: value ? "admin" : "user" });
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selected, setSelected] = useState<TemplateId | null>(null);
  const [destinations, setDestinations] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const [assistant, setAssistant] = useState(false);
  const [historyItem, setHistoryItem] = useState<Mission | null>(null);
  const [resetDialog, setResetDialog] = useState(false);
  const [online, setOnline] = useState(true);
  const [providers, setProviders] = useState({
    openai: false,
    sarvam: false,
    loaded: false,
  });
  const notify = (message: string) => setToast(message);
  const act = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Something went wrong.");
    }
  };
  useEffect(() => {
    useWorkspace.getState().hydrate();
    const interval = setInterval(() => useWorkspace.getState().advance(), 1000);
    const robotTimer = setInterval(
      () => useWorkspace.getState().robotStep(Date.now()),
      100,
    );
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    fetch("/api/status")
      .then((r) => r.json())
      .then((data) => setProviders({ ...data, loaded: true }))
      .catch(() =>
        setProviders({ openai: false, sarvam: false, loaded: true }),
      );
    return () => {
      clearInterval(interval);
      clearInterval(robotTimer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useLayoutEffect(() => {
    if (state.hydrated)
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [view, admin, state.scene, state.hydrated]);
  const openMission = (id: TemplateId) => {
    if (useWorkspace.getState().settings.role === "admin") return;
    setSelected(id);
    setDestinations([scene.stations[1].id]);
  };
  const navigate = (next: View) => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setView(next);
    if (next !== "workspace" && useWorkspace.getState().robot.mode === "manual")
      useWorkspace.getState().manual(false);
    setMobileMenu(false);
  };
  const switchRole = (value: boolean) => {
    setSelected(null);
    setAssistant(false);
    setResetDialog(false);
    setToast("");
    setAdmin(value);
    navigate(value ? "admin" : "overview");
  };
  const start = (template: TemplateId, ids: string[]) =>
    act(() => {
      state.start(template, ids);
      setSelected(null);
      setAssistant(false);
      navigate("workspace");
      notify("Your mission is underway.");
    });
  const completed = state.missions.filter((m) => m.status === "completed");
  const distance = state.robot.distance;
  if (!state.hydrated)
    return (
      <div className="splash">
        <div className="brand-mark">
          <Layers />
        </div>
        <h1>
          LEENA<span>INTELLIGENCE IN MOTION</span>
        </h1>
        <p>Preparing your workspace…</p>
      </div>
    );
  return (
    <div className="app-shell" data-role={admin ? "admin" : "user"}>
      {mobileMenu && (
        <button
          className="sidebar-backdrop"
          aria-label="Close menu"
          onClick={() => setMobileMenu(false)}
        />
      )}
      <aside className={`sidebar ${mobileMenu ? "is-open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("overview");
          }}
        >
          <span className="brand-mark">
            <Layers size={24} strokeWidth={1.5} />
          </span>
          <span>
            LEENA<small>INTELLIGENCE IN MOTION</small>
          </span>
        </a>
        <WorkspaceSwitcher
          admin={admin}
          scene={state.scene}
          onRole={switchRole}
          onScene={(id) => act(() => state.setScene(id))}
        />
        <p className="nav-label">
          {admin ? "MONITORING & RECORDS" : "YOUR OPERATIONS"}
        </p>
        <nav aria-label="Main navigation">
          {workspaceNav.map((n) => (
            <button
              key={n.id}
              onClick={() => navigate(n.id)}
              className={view === n.id ? "active" : ""}
            >
              <n.icon size={18} strokeWidth={1.6} />
              {n.name}
              {n.id === "missions" && (
                <span className="nav-count" aria-hidden="true">
                  {templates.length}
                </span>
              )}
              {n.id === "workspace" && mission?.status === "running" && (
                <i className="live-dot" />
              )}
            </button>
          ))}
          {admin && (
            <div className="admin-navigation">
              <p className="nav-label">ADMINISTRATION</p>
              <button
                className={view === "admin" ? "active" : ""}
                onClick={() => navigate("admin")}
                aria-label="Admin console"
              >
                <SlidersHorizontal size={18} />
                Admin console
                <span className="admin-only-tag">ADMIN</span>
              </button>
            </div>
          )}
        </nav>
        <div className="sidebar-bottom">
          {!admin ? (
            <div className="assistant-promo">
              <Sparkles size={21} />
              <h3>
                A little help.
                <br />A lot more possibility.
              </h3>
              <p>Meet your mission copilot.</p>
              <button onClick={() => setAssistant(true)}>
                Talk to LEENA <ArrowUpRight size={16} />
              </button>
            </div>
          ) : (
            <div className="assistant-promo">
              <ShieldCheck size={21} />
              <h3>Workspace oversight.</h3>
              <p>
                Monitor the robot and update configuration. Operators run
                missions in User mode.
              </p>
            </div>
          )}
          <button
            className="sidebar-setting"
            onClick={() => navigate("settings")}
          >
            <Settings2 size={18} />
            Settings & preferences
          </button>
          <button className="profile" onClick={() => switchRole(!admin)}>
            <span className="avatar">{admin ? "AD" : "ZA"}</span>
            <span>
              {admin ? "Admin mode active" : "User mode active"}
              <small>
                {admin ? "Switch to user view" : "Switch to admin view"}
              </small>
            </span>
            <ArrowRight size={18} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileMenu(true)}
            >
              <Menu size={20} />
            </button>
            <House size={15} />
            <span className="crumb-slash">/</span>
            <span>{admin ? "Admin workspace" : "User workspace"}</span>
            <span className="crumb-slash">/</span>
            <strong>
              {view === "admin"
                ? "Admin console"
                : view === "workspace"
                  ? admin
                    ? "Live monitor"
                    : "Live workspace"
                  : view.charAt(0).toUpperCase() + view.slice(1)}
            </strong>
          </div>
          <div className="topbar-actions">
            <RoleSwitch admin={admin} onChange={switchRole} />
            <span className="demo-label">
              <i />
              Demo environment
            </span>
            <button
              className="icon-button"
              aria-label="View recent activity"
              onClick={() => navigate("history")}
            >
              <Bell size={18} />
              {state.missions.length > 0 && <i className="notification-dot" />}
            </button>
            <button
              className="top-avatar"
              onClick={() => navigate("settings")}
              aria-label="Open preferences"
            >
              {admin ? "AD" : "ZA"}
            </button>
          </div>
        </header>
        <main>
          {(!online || state.storageError) && (
            <div className="notice">
              {!online
                ? "You’re offline. Local missions still work; AI and voice need a connection."
                : "Browser storage is unavailable or was reset. You can continue in this session."}
            </div>
          )}
          <WorkspaceMode
            admin={admin}
            onAction={() => (admin ? switchRole(false) : navigate("missions"))}
          />
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="tiny-line" />{" "}
                {admin
                  ? "ADMIN WORKSPACE · VIEW & UPDATE"
                  : "USER WORKSPACE · ROBOT OPERATIONS"}
              </div>
              <h1>
                {admin && view === "overview" ? (
                  <>
                    Workspace <em>overview.</em>
                  </>
                ) : admin && view === "missions" ? (
                  <>
                    Mission <em>library.</em>
                  </>
                ) : admin && view === "workspace" ? (
                  <>
                    Live robot <em>monitoring.</em>
                  </>
                ) : view === "overview" ? (
                  <>
                    A quieter kind of <em>intelligence.</em>
                  </>
                ) : view === "missions" ? (
                  <>
                    Every task. <em>A possibility.</em>
                  </>
                ) : view === "workspace" ? (
                  <>
                    Intelligence, <em>in motion.</em>
                  </>
                ) : view === "history" ? (
                  <>
                    Every journey <em>leaves a story.</em>
                  </>
                ) : view === "admin" ? (
                  <>
                    Admin <em>control center.</em>
                  </>
                ) : (
                  <>
                    Make yourself <em>at home.</em>
                  </>
                )}
              </h1>
              <p>
                {view === "overview"
                  ? "Plan with purpose. Move with confidence. Let LEENA take it from here."
                  : view === "missions"
                    ? "One platform. More ways to get things done."
                    : view === "workspace"
                      ? "A clear view of your mission, from the first step to the last."
                      : view === "history"
                        ? "Your missions, observations, and moments that matter."
                        : view === "admin"
                          ? "Review robot status and update environments, station names, and mission availability."
                          : "A workspace that works the way you do."}
              </p>
            </div>
            {!admin && view !== "admin" && (
              <button
                className="button primary heading-action"
                onClick={() => {
                  navigate("missions");
                }}
              >
                <Plus size={17} />
                New mission
              </button>
            )}
          </div>
          {view === "overview" && (
            <>
              <div className="stats-grid">
                {[
                  {
                    label: "Robot status",
                    value: state.fault
                      ? "On hold"
                      : mission
                        ? "On a mission"
                        : "Ready to explore",
                    icon: Radio,
                    note: state.fault
                      ? "Needs your attention"
                      : "All systems in harmony",
                    color: true,
                  },
                  {
                    label: "Missions completed",
                    value: String(completed.length).padStart(2, "0"),
                    icon: CheckCheck,
                    note: completed.length
                      ? "Every checkpoint accounted for"
                      : "Your next chapter starts here",
                  },
                  {
                    label: "Distance explored",
                    value: `${distance.toFixed(1)}`,
                    unit: "m",
                    icon: Route,
                    note: "A little further, every day",
                  },
                  {
                    label: "Battery level",
                    value: String(Math.round(state.robot.battery)),
                    unit: "%",
                    icon: Battery,
                    note: "Plenty of room for possibility",
                  },
                ].map((stat) => (
                  <div className="stat-card" key={stat.label}>
                    <div className="stat-top">
                      <span>{stat.label}</span>
                      <stat.icon size={18} strokeWidth={1.5} />
                    </div>
                    <div
                      className={`stat-value ${stat.color ? "status-value" : ""}`}
                    >
                      {stat.color && <i />}
                      {stat.value}
                      <small>{stat.unit}</small>
                    </div>
                    <p>
                      {stat.color && <Check size={12} />}
                      {stat.note}
                    </p>
                  </div>
                ))}
              </div>
              <div className="overview-grid">
                <section className="panel map-panel">
                  <PanelTitle eyebrow="YOUR ENVIRONMENT" title={scene.name}>
                    <button
                      className="text-button"
                      onClick={() => navigate("workspace")}
                    >
                      Open workspace <ArrowUpRight size={14} />
                    </button>
                  </PanelTitle>
                  <div className="map-topline">
                    <span>
                      <i className="live-dot" />
                      {state.settings.robotName}
                      <span className="muted">
                        {" "}
                        · {mission?.status ?? "At base"}
                      </span>
                    </span>
                    <span className="map-tag">2D FLOOR PLAN</span>
                  </div>
                  <MissionMap
                    scene={scene}
                    mission={mission}
                    fault={!!state.fault}
                    position={state.robot.position}
                    heading={state.robot.heading}
                  />
                  <div className="map-footer">
                    <span>
                      <i className="legend-dot robot" /> Robot position
                    </span>
                    <span>
                      <i className="legend-dot waypoint" /> Checkpoint
                    </span>
                    <span>
                      <i className="legend-route" /> Planned route
                    </span>
                    <span className="map-footer-right">
                      <LocateFixed size={13} /> Local coordinates
                    </span>
                  </div>
                </section>
                <section className="panel robot-panel">
                  <div className="robot-panel-heading">
                    <span className="eyebrow">YOUR COMPANION</span>
                    <Badge amber={!!state.fault}>
                      {state.fault
                        ? "On hold"
                        : mission
                          ? "Active"
                          : "Available"}
                    </Badge>
                  </div>
                  <RobotIllustration />
                  <div className="robot-info">
                    <h2>{state.settings.robotName}</h2>
                    <p>Tracked autonomy. Thoughtfully designed.</p>
                  </div>
                  <div className="robot-details">
                    <span>
                      <Battery size={15} /> Battery{" "}
                      <b>{Math.round(state.robot.battery)}%</b>
                    </span>
                    <span>
                      <Wifi size={15} /> Environment <b>Demo</b>
                    </span>
                    <span>
                      <ShieldCheck size={15} /> Safety guards{" "}
                      <b>{state.fault ? "Holding" : "Enabled"}</b>
                    </span>
                  </div>
                  <button
                    className="button robot-button"
                    onClick={() => navigate("workspace")}
                  >
                    {admin ? "View robot status" : "Meet your robot"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </section>
              </div>
              <section className="missions-section">
                <PanelTitle
                  eyebrow="DESIGNED FOR POSSIBILITY"
                  title={
                    admin
                      ? "Available mission templates"
                      : "What shall we do today?"
                  }
                >
                  <button
                    className="text-button"
                    onClick={() => navigate("missions")}
                  >
                    Explore all missions <ArrowRight size={15} />
                  </button>
                </PanelTitle>
                <div className="template-grid overview-templates">
                  {templates.slice(0, 4).map((t, i) => (
                    <TemplateCard
                      key={t.id}
                      template={t}
                      index={i}
                      disabled={state.disabledTemplates.includes(t.id)}
                      readOnly={admin}
                      onClick={() => openMission(t.id)}
                    />
                  ))}
                </div>
              </section>
              <div className="bottom-strip">
                <span>
                  <ShieldCheck size={17} />
                  <b>Confidence, built in.</b> Every route passes through
                  deterministic safety guards.
                </span>
                <button
                  className="text-button"
                  onClick={() => switchRole(true)}
                >
                  Open admin controls <ArrowUpRight size={14} />
                </button>
              </div>
            </>
          )}
          {view === "missions" && (
            <>
              <div className="scene-strip">
                <span>
                  <Map size={18} /> Choose your environment
                </span>
                <select
                  aria-label="Environment"
                  value={state.scene}
                  onChange={(e) =>
                    act(() => state.setScene(e.target.value as SceneId))
                  }
                >
                  {Object.values(scenes).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="template-grid all-templates">
                {templates.map((t, i) => (
                  <TemplateCard
                    key={t.id}
                    template={t}
                    index={i}
                    disabled={state.disabledTemplates.includes(t.id)}
                    readOnly={admin}
                    onClick={() => openMission(t.id)}
                  />
                ))}
              </div>
              {!admin && (
                <div className="copilot-banner">
                  <Sparkles size={28} />
                  <div>
                    <h2>Have something in mind?</h2>
                    <p>
                      Tell LEENA what you’d like to do. We’ll help you find a
                      way.
                    </p>
                  </div>
                  <button
                    className="button primary"
                    onClick={() => setAssistant(true)}
                  >
                    Ask your copilot <ArrowUpRight size={16} />
                  </button>
                </div>
              )}
            </>
          )}
          {view === "workspace" && (
            <>
              <RobotConsole notify={notify} />
              {mission && (
                <div className="live-layout">
                  <section className="panel mission-detail">
                    <PanelTitle
                      eyebrow={
                        admin ? "MISSION STATUS · VIEW ONLY" : "MISSION CONTROL"
                      }
                      title={mission?.name ?? "Ready when you are"}
                    />
                    {mission ? (
                      <>
                        <div className="progress-label">
                          <span>Mission progress</span>
                          <b>
                            {Math.round(
                              (mission.cursor /
                                Math.max(1, mission.route.length - 1)) *
                                100,
                            )}
                            %
                          </b>
                        </div>
                        <div className="progress">
                          <i
                            style={{
                              width: `${(mission.cursor / Math.max(1, mission.route.length - 1)) * 100}%`,
                            }}
                          />
                        </div>
                        <div className="checkpoint-list">
                          {mission.stations.map((s, i) => (
                            <div key={s.id}>
                              <span
                                className={
                                  mission.visited.includes(s.id)
                                    ? "checkpoint done"
                                    : "checkpoint"
                                }
                              >
                                {mission.visited.includes(s.id) ? (
                                  <Check size={14} />
                                ) : (
                                  i + 1
                                )}
                              </span>
                              <span>
                                {s.name}
                                <small>
                                  {mission.visited.includes(s.id)
                                    ? "Observation recorded"
                                    : "Waiting for arrival"}
                                </small>
                              </span>
                            </div>
                          ))}
                          <div>
                            <span className="checkpoint">
                              <House size={14} />
                            </span>
                            <span>
                              Return to base<small>Complete the loop</small>
                            </span>
                          </div>
                        </div>
                        {state.fault && (
                          <div className="fault-note">
                            Motion held: {state.fault.replaceAll("-", " ")}.
                            {!admin && (
                              <button
                                className="text-button"
                                onClick={() => {
                                  state.clearFault();
                                  notify(
                                    "Fault cleared. Resume the mission when ready.",
                                  );
                                }}
                              >
                                Reset fault <RotateCcw size={14} />
                              </button>
                            )}
                          </div>
                        )}
                        {!admin && (
                          <div className="mission-controls">
                            <button
                              className="button primary"
                              onClick={() =>
                                act(() =>
                                  state.control(
                                    mission.status === "running"
                                      ? "pause"
                                      : "resume",
                                  ),
                                )
                              }
                            >
                              {mission.status === "running" ? (
                                <Pause size={16} />
                              ) : (
                                <Play size={16} />
                              )}
                              {mission.status === "running"
                                ? "Pause"
                                : "Resume"}
                            </button>
                            <button
                              className="button"
                              onClick={() => act(() => state.control("return"))}
                            >
                              <House size={16} />
                              Return
                            </button>
                            <button
                              className="button"
                              onClick={() => state.control("cancel")}
                            >
                              <X size={16} />
                              Cancel
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="empty-state">
                        <Compass size={32} />
                        <h3>A world of possibility awaits.</h3>
                        <p>Choose a mission to see your robot in motion.</p>
                        <button
                          className="button primary"
                          onClick={() => navigate("missions")}
                        >
                          Explore missions <ArrowRight size={15} />
                        </button>
                      </div>
                    )}
                    {!admin && (
                      <button
                        className={`stop-button ${state.fault === "stop" ? "latched" : ""}`}
                        onClick={() => {
                          state.inject("stop");
                          notify(
                            "Stop latched. Reset the fault before resuming.",
                          );
                        }}
                      >
                        <CircleStop size={18} />
                        {state.fault === "stop" ? "Stop latched" : "Stop robot"}
                      </button>
                    )}
                    {!admin && (
                      <small className="control-note">
                        Demo control · Not a physical emergency stop
                      </small>
                    )}
                  </section>
                  <section className="panel event-panel">
                    <PanelTitle title="Mission timeline">
                      <Activity size={17} />
                    </PanelTitle>
                    {mission ? (
                      <EventList mission={mission} />
                    ) : (
                      <p className="muted">
                        Your mission events will appear here.
                      </p>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
          {view === "history" && (
            <section className="panel">
              <PanelTitle title="Your activity">
                <span className="muted">{state.missions.length} missions</span>
              </PanelTitle>
              {state.missions.length ? (
                <div className="history-list">
                  {state.missions.map((m) => (
                    <button
                      className="history-row"
                      key={m.id}
                      onClick={() => setHistoryItem(m)}
                    >
                      <span className="template-icon">
                        <Route size={20} />
                      </span>
                      <span className="history-name">
                        <b>{m.name}</b>
                        <small>
                          {scenes[m.scene].name} · {date(m.createdAt)}
                        </small>
                      </span>
                      <span className="history-distance">
                        {m.distance.toFixed(1)} m
                      </span>
                      <Badge
                        amber={
                          m.status === "blocked" || m.status === "cancelled"
                        }
                      >
                        {m.status}
                      </Badge>
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <Route size={35} />
                  <h3>Your first journey is ahead.</h3>
                  <p>Start a mission and its story will live here.</p>
                  <button
                    className="button"
                    onClick={() => navigate("missions")}
                  >
                    Find a mission <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </section>
          )}
          {admin && view === "admin" && <Admin act={act} />}
          {view === "settings" && (
            <div className="settings-grid">
              <section className="panel">
                <PanelTitle
                  eyebrow="PERSONAL WORKSPACE"
                  title="The details that matter"
                />
                <label className="field">
                  Robot display name
                  <input
                    maxLength={32}
                    value={state.settings.robotName}
                    onChange={(e) =>
                      state.configure({ robotName: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  Voice language
                  <select
                    value={state.settings.language}
                    onChange={(e) =>
                      state.configure({
                        language: e.target
                          .value as typeof state.settings.language,
                      })
                    }
                  >
                    <option value="en-IN">English</option>
                    <option value="hi-IN">हिन्दी · Hindi</option>
                    <option value="kn-IN">ಕನ್ನಡ · Kannada</option>
                  </select>
                </label>
                <label className="toggle-row">
                  <span>
                    <b>Spoken replies</b>
                    <small>Hear your copilot’s responses.</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={state.settings.audio}
                    onChange={(e) =>
                      state.configure({ audio: e.target.checked })
                    }
                  />
                </label>
              </section>
              <section className="panel">
                <PanelTitle
                  eyebrow="CONNECTED SERVICES"
                  title="A little extra intelligence"
                />
                <div className="service-row">
                  <Sparkles size={20} />
                  <span>
                    <b>OpenAI</b>
                    <small>Mission interpretation & explanations</small>
                  </span>
                  <Badge amber={!providers.openai}>
                    {!providers.loaded
                      ? "Checking"
                      : providers.openai
                        ? "Configured"
                        : "Not configured"}
                  </Badge>
                </div>
                <div className="service-row">
                  <AudioLines size={20} />
                  <span>
                    <b>Sarvam</b>
                    <small>Voice input & spoken replies</small>
                  </span>
                  <Badge amber={!providers.sarvam}>
                    {!providers.loaded
                      ? "Checking"
                      : providers.sarvam
                        ? "Configured"
                        : "Not configured"}
                  </Badge>
                </div>
                <p className="fine-print">
                  Credentials are managed through server environment variables.
                  Availability is checked when a request is made.
                </p>
                {!admin && (
                  <>
                    <hr />
                    <h3>A fresh start</h3>
                    <p className="muted">
                      Missions, preferences, and admin edits live in this
                      browser. Clear them whenever you like.
                    </p>
                    <button
                      className="button danger"
                      onClick={() => setResetDialog(true)}
                    >
                      <RotateCcw size={16} />
                      Clear demo data
                    </button>
                  </>
                )}
              </section>
            </div>
          )}
          <footer className="page-footer">
            <span>
              LEENA <i /> Thoughtful by design. Intelligent by nature.
            </span>
            <span>
              Built to explore <ArrowUpRight size={12} />
            </span>
          </footer>
        </main>
      </div>
      <nav className="mobile-bottom" aria-label="Mobile navigation">
        {(admin
          ? [
              { id: "admin" as const, name: "Admin", icon: ShieldCheck },
              ...workspaceNav.slice(1),
            ]
          : workspaceNav
        ).map((n) => (
          <button
            key={n.id}
            className={view === n.id ? "active" : ""}
            onClick={() => navigate(n.id)}
          >
            <n.icon size={20} />
            <span>
              {n.id === "workspace"
                ? admin
                  ? "Monitor"
                  : "Workspace"
                : n.id === "missions" && admin
                  ? "Library"
                  : n.name}
            </span>
          </button>
        ))}
        <button
          onClick={() => (admin ? navigate("settings") : setAssistant(true))}
          className={(admin ? view === "settings" : assistant) ? "active" : ""}
        >
          {admin ? <Settings2 size={20} /> : <Sparkles size={20} />}
          <span>{admin ? "Settings" : "Copilot"}</span>
        </button>
      </nav>
      {!admin && !assistant && (
        <button
          className="floating-assistant"
          aria-label="Open LEENA copilot"
          onClick={() => setAssistant(true)}
        >
          <Sparkles size={20} />
          <span>Ask LEENA</span>
        </button>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {!admin && selected && (
        <Dialog title="A new possibility" onClose={() => setSelected(null)}>
          <span className="eyebrow">{scene.name}</span>
          <h2 className="dialog-heading">
            {templates.find((t) => t.id === selected)?.name}
          </h2>
          <p className="muted">
            Choose your checkpoints. LEENA will plan a route and return to base.
          </p>
          <div className="destination-list">
            {scene.stations
              .filter((s) => s.id !== "base")
              .map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={destinations.includes(s.id)}
                    onChange={(e) =>
                      setDestinations(
                        e.target.checked
                          ? [...destinations, s.id]
                          : destinations.filter((id) => id !== s.id),
                      )
                    }
                  />
                  <span>{s.name}</span>
                  <LocateFixed size={16} />
                </label>
              ))}
          </div>
          <div className="dialog-info">
            <ShieldCheck size={17} />
            <span>
              Route validation and safety guards stay active throughout the
              mission.
            </span>
          </div>
          <button
            className="button primary full"
            disabled={
              !destinations.length ||
              !!mission ||
              !!state.fault ||
              state.disabledTemplates.includes(selected)
            }
            onClick={() => start(selected, destinations)}
          >
            <Play size={16} />
            {mission
              ? "Another mission is active"
              : state.fault
                ? "Reset safety fault first"
                : "Start mission"}
          </button>
        </Dialog>
      )}
      {historyItem && (
        <Dialog title="Mission record" onClose={() => setHistoryItem(null)}>
          <h2 className="dialog-heading">{historyItem.name}</h2>
          <Badge amber={historyItem.status === "cancelled"}>
            {historyItem.status}
          </Badge>
          <p className="muted">
            {scenes[historyItem.scene].name} · {historyItem.distance} m ·{" "}
            {formatTime(historyItem.elapsed)} · Demo simulation
          </p>
          <h3>Observations</h3>
          {historyItem.findings.length ? (
            historyItem.findings.map((f, i) => (
              <p className="finding" key={i}>
                <Check size={15} />
                {f}
              </p>
            ))
          ) : (
            <p className="muted">No observations recorded yet.</p>
          )}
          <EventList mission={historyItem} />
          <div className="button-row">
            <button
              className="button"
              onClick={() => exportMission(historyItem, "json")}
            >
              <ArrowDownToLine size={16} />
              JSON report
            </button>
            <button
              className="button"
              onClick={() => exportMission(historyItem, "csv")}
            >
              <ArrowDownToLine size={16} />
              CSV events
            </button>
          </div>
        </Dialog>
      )}
      {!admin && resetDialog && (
        <Dialog title="Start fresh?" onClose={() => setResetDialog(false)}>
          <p>
            This clears LEENA missions, settings, faults, and station edits from
            this browser. Other browser data stays untouched.
          </p>
          <div className="button-row">
            <button className="button" onClick={() => setResetDialog(false)}>
              Keep my workspace
            </button>
            <button
              className="button danger"
              onClick={() => {
                state.reset();
                setResetDialog(false);
                navigate("overview");
                setHistoryItem(null);
                setAssistant(false);
                notify("A fresh workspace, ready for you.");
              }}
            >
              Clear demo data
            </button>
          </div>
        </Dialog>
      )}
      {!admin && assistant && (
        <Assistant
          onClose={() => setAssistant(false)}
          onStart={(template, ids) => {
            start(template, ids);
          }}
          providers={providers}
          notify={notify}
        />
      )}
    </div>
  );
}
function TemplateCard({
  template: t,
  index,
  onClick,
  disabled,
  readOnly = false,
}: {
  template: (typeof templates)[number];
  index: number;
  onClick(): void;
  disabled: boolean;
  readOnly?: boolean;
}) {
  const Icon = icons[t.icon];
  const content = (
    <>
      <div className="template-card-top">
        <span className={`template-icon tone-${index % 4}`}>
          <Icon size={22} strokeWidth={1.5} />
        </span>
        {readOnly ? (
          <span className="admin-only-tag">VIEW ONLY</span>
        ) : (
          <ArrowUpRight size={18} />
        )}
      </div>
      <h3>{t.name}</h3>
      <p>{t.description}</p>
      <div className="template-card-bottom">
        <span>{disabled ? "Disabled by admin" : t.category}</span>
        <span>
          <Clock3 size={12} />
          {t.duration}
        </span>
      </div>
    </>
  );
  return readOnly ? (
    <article className="template-card">{content}</article>
  ) : (
    <button className="template-card" onClick={onClick} disabled={disabled}>
      {content}
    </button>
  );
}
function EventList({ mission }: { mission: Mission }) {
  return (
    <div className="event-list">
      {[...mission.events].reverse().map((e, i) => (
        <div key={`${e.at}-${i}`}>
          <span className={`event-dot ${e.kind}`} />
          <p>
            {e.message}
            <small>
              {new Date(e.at).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </small>
          </p>
        </div>
      ))}
    </div>
  );
}
function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose(): void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="dialog-top">
          <span>{title}</span>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function RobotIllustration() {
  return (
    <div className="robot-illustration">
      <svg
        viewBox="0 0 320 200"
        role="img"
        aria-label="LEENA dual-track robot illustration"
      >
        <defs>
          <linearGradient id="body" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#eeeee6" />
            <stop offset="1" stopColor="#c0c5b3" />
          </linearGradient>
          <linearGradient id="track" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#59604f" />
            <stop offset="1" stopColor="#252e26" />
          </linearGradient>
        </defs>
        <ellipse
          cx="166"
          cy="167"
          rx="109"
          ry="16"
          fill="#a5ac94"
          opacity=".16"
        />
        <path d="M55 104L122 72L249 107L186 148Z" fill="#626e54" />
        <path
          d="M49 111Q36 116 42 137L58 152Q64 158 77 153L137 120L130 91Z"
          fill="url(#track)"
        />
        <path
          d="M161 140Q150 147 159 166L176 178Q185 182 198 176L269 138Q280 131 271 110L254 100Z"
          fill="url(#track)"
        />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <g key={i}>
            <path
              d={`M${48 + i * 11} ${122 - i * 5.5}l6 17`}
              stroke="#89907c"
              strokeWidth="3"
            />
            <path
              d={`M${167 + i * 14} ${153 - i * 7}l5 18`}
              stroke="#7b836f"
              strokeWidth="3"
            />
          </g>
        ))}
        <path
          d="M79 84L145 52L245 80L177 120Z"
          fill="url(#body)"
          stroke="#c0c5b4"
        />
        <path d="M79 84V112L177 146V120Z" fill="#bec6ae" />
        <path d="M177 120L245 80V110L177 146Z" fill="#9da98c" />
        <path
          d="M110 81L149 62L209 79L171 101Z"
          fill="#dce0d0"
          stroke="#aeb69f"
        />
        <path d="M140 63V39L163 28L184 35V62L161 75Z" fill="#69765c" />
        <path d="M140 39L163 49L184 35L163 28Z" fill="#a4af94" />
        <path d="M163 49V75L184 62V35Z" fill="#465540" />
        <circle cx="174" cy="53" r="5" fill="#253227" />
        <circle cx="174" cy="53" r="2" fill="#a6c3a9" />
        <path d="M111 103l35 12" stroke="#899778" strokeWidth="3" />
        <path d="M112 110l25 9" stroke="#899778" strokeWidth="2" />
        <text
          x="187"
          y="123"
          fontSize="10"
          fill="#eef1e5"
          transform="rotate(-28 187 123)"
          letterSpacing="2"
        >
          LEENA
        </text>
        <circle cx="225" cy="101" r="3" fill="#d9e8bc" />
      </svg>
    </div>
  );
}
function Admin({ act }: { act(fn: () => void): void }) {
  const s = useWorkspace();
  const scene = resolvedScene(s);
  const faults: { id: Fault; name: string; detail: string }[] = [
    {
      id: "obstacle",
      name: "Obstacle detected",
      detail: "Block the planned route",
    },
    {
      id: "stale-sensor",
      name: "Stale sensor",
      detail: "Expire critical observations",
    },
    {
      id: "low-battery",
      name: "Low battery",
      detail: "Hold for operator intervention",
    },
    {
      id: "connection-loss",
      name: "Connection loss",
      detail: "Interrupt the demo bridge",
    },
  ];
  return (
    <div className="admin-grid">
      <section
        className="admin-summary"
        aria-label="Workspace configuration summary"
      >
        <div>
          <LocateFixed size={20} />
          <span>
            <strong>{scene.stations.length} stations</strong>
            <small>Names &amp; environment</small>
          </span>
        </div>
        <div>
          <Compass size={20} />
          <span>
            <strong>
              {templates.length - s.disabledTemplates.length} /{" "}
              {templates.length} missions enabled
            </strong>
            <small>Available in User mode</small>
          </span>
        </div>
        <div>
          <ShieldCheck size={20} />
          <span>
            <strong>{s.fault ? "Fault active" : "No active fault"}</strong>
            <small>
              {s.fault
                ? s.fault.replaceAll("-", " ")
                : "Monitoring safety status"}
            </small>
          </span>
        </div>
      </section>
      <section className="panel">
        <PanelTitle
          eyebrow="ADMIN ONLY · ENVIRONMENT & STATIONS"
          title="Set the scene"
        />
        <label className="field">
          Active environment
          <select
            value={s.scene}
            onChange={(e) => act(() => s.setScene(e.target.value as SceneId))}
          >
            {Object.values(scenes).map((scene) => (
              <option key={scene.id} value={scene.id}>
                {scene.name}
              </option>
            ))}
          </select>
        </label>
        <p className="fine-print">
          Station edits apply to new missions. Finish the active mission before
          switching environments.
        </p>
        {scene.stations.map((station) => (
          <label className="station-edit" key={station.id}>
            <LocateFixed size={15} />
            <input
              aria-label={`Name for ${station.id}`}
              maxLength={48}
              defaultValue={station.name}
              key={`${scene.id}-${station.id}-${station.name}`}
              onBlur={(e) => act(() => s.rename(station.id, e.target.value))}
            />
            <small>
              {station.x}, {station.y}
            </small>
          </label>
        ))}
      </section>
      <section className="panel">
        <PanelTitle
          eyebrow="SAFETY MONITORING · VIEW ONLY"
          title="Safety status"
        >
          <ShieldCheck size={21} />
        </PanelTitle>
        <p className="muted">
          Review the robot&apos;s safety state. Fault resets, stops, and mission
          recovery are handled by the operator in User mode.
        </p>
        <div className="fault-grid">
          {faults.map((f) => (
            <div
              key={f.id}
              className={`fault-card ${s.fault === f.id ? "fault-active" : ""}`}
            >
              <Activity size={17} />
              <b>{f.name}</b>
              <small>
                {s.fault === f.id
                  ? "Active · operator attention needed"
                  : "Not active"}
              </small>
            </div>
          ))}
        </div>
        <div className="safety-chain">
          <span>Mission</span>
          <ArrowRight size={12} />
          <span>Route</span>
          <ArrowRight size={12} />
          <span>Guards</span>
          <ArrowRight size={12} />
          <span>Motion</span>
        </div>
        <p className="fine-print">
          {s.fault
            ? `Active fault: ${s.fault.replaceAll("-", " ")}`
            : "No active fault. All monitored guards are clear."}
        </p>
      </section>
      <section className="panel">
        <PanelTitle
          eyebrow="ADMIN ONLY · MISSION AVAILABILITY"
          title="Curate the possibilities"
        />
        {templates.map((t) => (
          <label key={t.id} className="toggle-row">
            <span>
              <b>{t.name}</b>
              <small>{t.category}</small>
            </span>
            <input
              type="checkbox"
              checked={!s.disabledTemplates.includes(t.id)}
              onChange={() => s.toggleTemplate(t.id)}
            />
          </label>
        ))}
      </section>
      <section className="panel evidence-panel">
        <PanelTitle
          eyebrow="FROM THE PROJECT REPORT"
          title="Evidence, with context"
        />
        <Badge>Recorded simulation</Badge>
        <div className="evidence-numbers">
          <div>
            <strong>
              28.85<small>m</small>
            </strong>
            <span>Warehouse replay distance</span>
          </div>
          <div>
            <strong>
              0.017<small>m</small>
            </strong>
            <span>Warehouse return error</span>
          </div>
        </div>
        <p>
          Hospital replay: 17.98 m travelled, 0.160 m return error. Both
          retained runs recorded zero lateral contacts under their test
          conditions.
        </p>
        <hr />
        <Badge amber>Pending qualification</Badge>
        <p>
          Full-scale payload, physical braking, onboard full-stack inference,
          and hardware navigation remain unverified in the report.
        </p>
        <small>
          Source: project report, §§6.2–6.6. These figures are independent of
          generated demo activity.
        </small>
      </section>
    </div>
  );
}
function Assistant({
  onClose,
  onStart,
  providers,
  notify,
}: {
  onClose(): void;
  onStart(t: TemplateId, ids: string[]): void;
  providers: { openai: boolean; sarvam: boolean; loaded: boolean };
  notify(s: string): void;
}) {
  const drawer = useRef<HTMLElement>(null);
  useDialogFocus(drawer, onClose);
  const state = useWorkspace();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Hello. A new route, an inspection, or a little clarity — what can I help you with?",
    },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timeout.current) clearTimeout(timeout.current);
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
      audio.current?.pause();
    };
  }, []);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);
  async function speak(content: string) {
    try {
      const r = await fetch("/api/speech/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: content.slice(0, 1000),
          language: state.settings.language,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      if (!mounted.current) return;
      audio.current?.pause();
      audio.current = new Audio(`data:audio/wav;base64,${data.audio}`);
      await audio.current.play();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Audio playback failed.");
    }
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    const next: Message[] = [...messages, { role: "user", text: text.trim() }];
    setMessages(next);
    setText("");
    setBusy(true);
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(-8).map(({ role, text }) => ({ role, text })),
          scene: state.scene,
          stationNames: state.stationNames,
          disabledTemplates: state.disabledTemplates,
          mission: activeMission(state.missions)
            ? {
                name: activeMission(state.missions)!.name,
                status: activeMission(state.missions)!.status,
                distance: activeMission(state.missions)!.distance,
                visited: activeMission(state.missions)!.visited,
              }
            : null,
          language: state.settings.language,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      if (!mounted.current) return;
      setMessages([
        ...next,
        {
          role: "assistant",
          text: data.text,
          proposal: data.proposal ?? undefined,
        },
      ]);
      if (state.settings.audio && providers.sarvam) void speak(data.text);
    } catch (e) {
      if (mounted.current)
        setMessages([
          ...next,
          {
            role: "assistant",
            text:
              e instanceof Error
                ? e.message
                : "The copilot is unavailable. Please try again.",
          },
        ]);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function record() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw Error(
          "Voice recording is unavailable in this browser. Please type your request.",
        );
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      if (!mounted.current) {
        stream.current.getTracks().forEach((t) => t.stop());
        return;
      }
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(
        (t) => MediaRecorder.isTypeSupported(t),
      );
      const rec = new MediaRecorder(
        stream.current,
        type ? { mimeType: type } : undefined,
      );
      recorder.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        if (timeout.current) clearTimeout(timeout.current);
        stream.current?.getTracks().forEach((t) => t.stop());
        if (!mounted.current) return;
        setRecording(false);
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append(
            "file",
            new Blob(chunks, { type: rec.mimeType }),
            rec.mimeType.includes("mp4") ? "voice.mp4" : "voice.webm",
          );
          form.append("language", state.settings.language);
          const r = await fetch("/api/speech/transcribe", {
            method: "POST",
            body: form,
          });
          const data = await r.json();
          if (!r.ok) throw Error(data.error);
          if (mounted.current) setText(data.text);
        } catch (e) {
          notify(e instanceof Error ? e.message : "Transcription failed.");
        } finally {
          if (mounted.current) setTranscribing(false);
        }
      };
      rec.start();
      setRecording(true);
      timeout.current = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 29000);
    } catch {
      stream.current?.getTracks().forEach((t) => t.stop());
      notify(
        "Microphone access is unavailable. Check browser permissions or type your request.",
      );
    }
  }
  return (
    <div
      className="assistant-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={drawer}
        tabIndex={-1}
        className="assistant-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="LEENA copilot"
      >
        <div className="assistant-header">
          <span className="brand-mark">
            <Sparkles size={21} />
          </span>
          <div>
            <h2>Your mission copilot</h2>
            <small>LEENA intelligence</small>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close copilot"
          >
            <X size={20} />
          </button>
        </div>
        <div className="assistant-messages">
          {!providers.openai && providers.loaded && (
            <div className="notice">
              AI is not configured yet. You can start every mission from the
              mission library.
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`message ${m.role}`}>
              <span className="eyebrow">
                {m.role === "assistant" ? "LEENA" : "YOU"}
              </span>
              <p>{m.text}</p>
              {m.proposal && state.settings.role !== "admin" && (
                <button
                  className="button primary"
                  onClick={() => {
                    onStart(m.proposal!.template, m.proposal!.destinations);
                  }}
                >
                  <Play size={15} />
                  Start proposed mission
                </button>
              )}
              {m.role === "assistant" && providers.sarvam && i > 0 && (
                <button
                  className="speak-button"
                  onClick={() => void speak(m.text)}
                  aria-label="Read response aloud"
                >
                  <Volume2 size={15} />
                </button>
              )}
            </div>
          ))}
          {busy && (
            <p className="thinking">
              <Sparkles size={14} />
              Considering the possibilities…
            </p>
          )}
          <div ref={bottom} />
        </div>
        <div className="assistant-input-area">
          <div className="suggestions">
            {["Inspect all checkpoints", "Plan a delivery"].map((s) => (
              <button key={s} onClick={() => setText(s)}>
                {s}
                <ArrowUpRight size={12} />
              </button>
            ))}
          </div>
          <form onSubmit={send}>
            <textarea
              aria-label="Message LEENA"
              placeholder={
                recording
                  ? "Listening… tap stop when ready"
                  : transcribing
                    ? "Transcribing your voice…"
                    : "What would you like to do?"
              }
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(e);
                }
              }}
            />
            <div className="input-tools">
              <button
                type="button"
                className={`icon-button ${recording ? "recording" : ""}`}
                aria-label={
                  recording ? "Stop recording" : "Record voice message"
                }
                disabled={!providers.sarvam || transcribing || busy}
                onClick={() => void record()}
              >
                {recording ? <Square size={17} /> : <Mic size={18} />}
              </button>
              <small>
                {recording
                  ? "Recording · max 29 seconds"
                  : "Voice or text. Your choice."}
              </small>
              <button
                className="send-button"
                aria-label="Send message"
                disabled={
                  busy ||
                  !text.trim() ||
                  recording ||
                  transcribing ||
                  !providers.openai
                }
              >
                <Send size={17} />
              </button>
            </div>
          </form>
          <small className="assistant-disclaimer">
            AI proposes. You decide. Robot activity runs in demo mode.
          </small>
        </div>
      </aside>
    </div>
  );
}
