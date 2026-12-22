"use client";
import { useId } from "react";
import { type Mission, type Scene, type Point } from "@/lib/engine";
export default function MissionMap({
  scene,
  mission,
  fault,
  focus = false,
  position,
  heading = 0,
}: {
  scene: Scene;
  mission?: Mission;
  fault: boolean;
  focus?: boolean;
  position?: Point;
  heading?: number;
}) {
  const id = useId().replaceAll(":", "");
  const pos = position ?? mission?.route[mission.cursor] ?? scene.stations[0];
  const coordinates = (x: number, y: number) => `${x * 28 + 20},${y * 28 + 20}`;
  return (
    <div className={`mission-map ${focus ? "map-focus" : ""}`}>
      <svg
        viewBox="0 0 720 490"
        role="img"
        aria-label={`${scene.name} floor plan with robot position, checkpoints and mission route`}
      >
        <defs>
          <pattern
            id={`grid${id}`}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 28 0 L 0 0 0 28"
              fill="none"
              stroke="#e2dfd6"
              strokeWidth=".6"
            />
          </pattern>
          <filter id={`shadow${id}`}>
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodOpacity=".12" />
          </filter>
        </defs>
        <rect
          x="20"
          y="20"
          width="672"
          height="448"
          rx="12"
          fill="#f5f3ed"
          stroke="#d5d4c9"
          strokeWidth="2"
        />
        <rect
          x="20"
          y="20"
          width="672"
          height="448"
          rx="12"
          fill={`url(#grid${id})`}
        />
        <path
          d="M20 83V20H90 M622 20H692V90 M692 398V468H622 M90 468H20V398"
          stroke="#b9b9aa"
          strokeWidth="5"
          fill="none"
        />
        {scene.obstacles.map((o, i) => (
          <g key={i}>
            <rect
              x={o.x * 28 + 7}
              y={o.y * 28 + 7}
              width={o.w * 28}
              height={o.h * 28}
              rx="5"
              fill="#dedfd3"
              stroke="#bfc2b2"
            />
            <rect
              x={o.x * 28 + 14}
              y={o.y * 28 + 14}
              width={o.w * 28 - 14}
              height={o.h * 28 - 14}
              rx="2"
              fill="#e9e9df"
              stroke="#d0d2c4"
            />
            {Array.from({ length: 3 }).map((_, j) => (
              <path
                key={j}
                d={`M${o.x * 28 + 14} ${o.y * 28 + 25 + j * 38}h${o.w * 28 - 14}`}
                stroke="#d0d2c4"
              />
            ))}
            <text
              x={(o.x + o.w / 2) * 28 + 7}
              y={(o.y + o.h / 2) * 28 + 12}
              textAnchor="middle"
              fill="#5b694f"
              fontSize="9"
              letterSpacing="2"
            >
              {scene.id === "warehouse"
                ? `AISLE 0${i + 1}`
                : scene.id === "hospital"
                  ? `WING 0${i + 1}`
                  : `ZONE 0${i + 1}`}
            </text>
          </g>
        ))}
        {mission && (
          <>
            <polyline
              points={mission.route.map((p) => coordinates(p.x, p.y)).join(" ")}
              stroke="#b2a47e"
              strokeWidth="2"
              strokeDasharray="5 7"
              fill="none"
              strokeLinejoin="round"
            />
            <polyline
              points={mission.route
                .slice(0, mission.cursor + 1)
                .map((p) => coordinates(p.x, p.y))
                .join(" ")}
              stroke="#7a8966"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {scene.stations.map((s, i) => (
          <g key={s.id}>
            <circle
              cx={s.x * 28 + 20}
              cy={s.y * 28 + 20}
              r="12"
              fill={mission?.visited.includes(s.id) ? "#758263" : "#faf9f5"}
              stroke="#a7ac96"
              strokeWidth="1.5"
            />
            <text
              x={s.x * 28 + 20}
              y={s.y * 28 + 24}
              textAnchor="middle"
              fontSize="10"
              fill={mission?.visited.includes(s.id) ? "white" : "#687456"}
            >
              {i === 0 ? "⌂" : `0${i}`}
            </text>
            <text
              x={s.x * 28 + 20}
              y={s.y * 28 + (s.y < 8 ? -2 : 47)}
              textAnchor="middle"
              fontSize="10"
              fill="#4d5b42"
            >
              {s.name.length > 22 ? s.name.slice(0, 20) + "…" : s.name}
            </text>
          </g>
        ))}
        <g
          className="robot-marker"
          style={{
            transform: `translate(${pos.x * 28 + 20}px, ${pos.y * 28 + 20}px) rotate(${(heading * 180) / Math.PI}deg)`,
          }}
        >
          <circle r="28" fill={fault ? "#b76a51" : "#87936f"} opacity=".12" />
          <circle r="20" fill={fault ? "#b76a51" : "#87936f"} opacity=".17" />
          <rect
            x="-11"
            y="-14"
            width="22"
            height="28"
            rx="6"
            fill="#303d31"
            filter={`url(#shadow${id})`}
          />
          <rect x="-15" y="-10" width="4" height="20" rx="2" fill="#4e5c49" />
          <rect x="11" y="-10" width="4" height="20" rx="2" fill="#4e5c49" />
          <path
            d="M-5-2L0-7L5-2"
            fill="none"
            stroke="#f1ebcf"
            strokeWidth="2"
          />
          <circle cy="7" r="2" fill={fault ? "#e7a083" : "#b8cd94"} />
        </g>
        <text x="665" y="442" fontSize="10" fill="#657458">
          N ↑
        </text>
        <path d="M49 433h56m-56-4v8m56-8v8" stroke="#a1a493" />
        <text x="77" y="451" fontSize="9" fill="#5e7050" textAnchor="middle">
          1 meter
        </text>
      </svg>
    </div>
  );
}
