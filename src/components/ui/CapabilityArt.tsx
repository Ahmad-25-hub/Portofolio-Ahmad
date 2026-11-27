"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Small animated diagrams for the capability cards (pure SVG: SMIL for motion along
 * paths and timed sequences, CSS keyframes for the rest). They pause off-screen, and
 * with reduced motion they freeze on a representative frame.
 */
export type ArtKind = "stack" | "ai" | "sites" | "tests";

const BONE = "#ece8e1";
const ACCENT = "#ff5a1f";
const DIM = "rgba(236,232,225,0.22)";
const MUTE = "rgba(236,232,225,0.5)";

const mono = { fontFamily: "var(--font-geist-mono), ui-monospace, monospace" } as const;

/* ------------------------------------------------------------------ */
/* 01 · Full-stack: an exploded isometric stack, data flowing through  */
/* ------------------------------------------------------------------ */
const ISO = (tx: number, ty: number) => `matrix(0.866 0.5 -0.866 0.5 ${tx} ${ty})`;

function Plate({
  ty,
  label,
  sub,
  delay,
  hot,
  children,
}: {
  ty: number;
  label: string;
  sub: string;
  delay: number;
  hot?: boolean;
  children: ReactNode;
}) {
  const x = 210;
  return (
    <g className="cap-float" style={{ animationDelay: `${delay}s` }}>
      <polygon
        points={`${x - 130},${ty + 75} ${x},${ty + 150} ${x + 130},${ty + 75} ${x + 130},${ty + 83} ${x},${ty + 158} ${x - 130},${ty + 83}`}
        fill="#19191c"
        stroke={DIM}
      />
      <g transform={ISO(x, ty)}>
        <rect
          width="150"
          height="150"
          rx="7"
          fill="rgba(17,17,19,0.96)"
          stroke={hot ? ACCENT : "rgba(236,232,225,0.34)"}
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
        {children}
      </g>
      <line x1={x + 132} y1={ty + 75} x2={x + 168} y2={ty + 75} stroke={DIM} strokeDasharray="2 3" />
      <text x={x + 174} y={ty + 74} fontSize="12" fill={BONE} style={mono}>
        {label}
      </text>
      <text x={x + 174} y={ty + 89} fontSize="8.5" fill={MUTE} style={mono}>
        {sub}
      </text>
    </g>
  );
}

function StackArt() {
  return (
    <svg viewBox="0 0 480 340" className="h-full w-full overflow-visible">
      <Plate ty={170} label="DB" sub="Postgres · MySQL" delay={0.6}>
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2].map((c) => (
            <rect
              key={`${r}-${c}`}
              x={12 + c * 43}
              y={14 + r * 32}
              width="38"
              height="26"
              rx="3"
              fill={(r + c) % 4 === 1 ? ACCENT : "rgba(236,232,225,0.08)"}
              opacity={(r + c) % 4 === 1 ? 0.75 : 1}
              className={(r + c) % 4 === 1 ? "cap-blink" : undefined}
              style={{ animationDelay: `${(r * 3 + c) * 0.23}s` }}
            />
          )),
        )}
      </Plate>
      <Plate ty={98} label="API" sub="Laravel · Node" delay={0.3}>
        {["GET /sales", "POST /tasks", "GET /reports"].map((r, i) => (
          <g key={r}>
            <rect x="12" y={14 + i * 44} width="126" height="32" rx="5" fill="none" stroke="rgba(236,232,225,0.25)" vectorEffect="non-scaling-stroke" />
            <circle cx="25" cy={30 + i * 44} r="4" fill={i === 1 ? ACCENT : "rgba(236,232,225,0.5)"} />
            <text x="35" y={34 + i * 44} fontSize="10.5" fill="rgba(236,232,225,0.8)" style={mono}>
              {r}
            </text>
          </g>
        ))}
      </Plate>
      <Plate ty={26} label="UI" sub="Next.js · React" delay={0} hot>
        <rect x="12" y="12" width="126" height="12" rx="3" fill="rgba(236,232,225,0.12)" />
        <rect x="12" y="32" width="70" height="46" rx="4" fill={ACCENT} opacity="0.88" />
        <rect x="90" y="34" width="48" height="6" rx="3" fill="rgba(236,232,225,0.35)" />
        <rect x="90" y="46" width="36" height="6" rx="3" fill="rgba(236,232,225,0.22)" />
        <rect x="90" y="62" width="34" height="14" rx="7" fill={BONE} />
        {[12, 56, 100].map((cx) => (
          <rect key={cx} x={cx} y="88" width="38" height="50" rx="4" fill="none" stroke="rgba(236,232,225,0.28)" vectorEffect="non-scaling-stroke" />
        ))}
      </Plate>
      {/* Requests travel down, responses travel back up */}
      <line x1="210" y1="101" x2="210" y2="245" stroke={ACCENT} strokeOpacity="0.45" strokeDasharray="2 5" />
      <circle cx="210" cy="101" r="4.5" fill={ACCENT} className="cap-glow">
        <animate attributeName="cy" values="101;245" dur="2.4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.85;1" dur="2.4s" repeatCount="indefinite" />
      </circle>
      <circle cx="210" cy="245" r="3.5" fill={BONE}>
        <animate attributeName="cy" values="245;101" dur="2.4s" begin="1.2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.85;1" dur="2.4s" begin="1.2s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 02 · AI integration: questions routed to allow-listed reports       */
/* ------------------------------------------------------------------ */
const ROUTES = [
  { q: ["How were sales", "this week?"], name: "sales.weekly" },
  { q: ["Which products", "sell best?"], name: "products.top" },
  { q: ["Who closed the", "most tasks?"], name: "staff.tasks" },
];
const CYCLE = 9;

function RouterArt() {
  return (
    <svg viewBox="0 0 480 340" className="h-full w-full overflow-visible">
      {/* Owner's question */}
      <text x="14" y="104" fontSize="8.5" fill={MUTE} style={mono}>
        OWNER ASKS
      </text>
      <rect x="14" y="116" width="158" height="72" rx="16" fill="rgba(236,232,225,0.05)" stroke="rgba(236,232,225,0.28)" />
      <path d="M40 188 l-8 14 l20 -14" fill="rgba(236,232,225,0.05)" stroke="rgba(236,232,225,0.28)" />
      {ROUTES.map((r, k) => {
        const s = (k * 3) / CYCLE;
        const e = (k * 3 + 2.9) / CYCLE;
        return (
          <g key={r.name} opacity={k === 0 ? 1 : 0}>
            <animate
              attributeName="opacity"
              values="0;0;1;1;0;0"
              keyTimes={`0;${s};${s + 0.01};${e};${e + 0.01};1`}
              dur={`${CYCLE}s`}
              repeatCount="indefinite"
            />
            <text x="32" y="146" fontSize="12.5" fill={BONE} style={mono}>
              {r.q[0]}
            </text>
            <text x="32" y="166" fontSize="12.5" fill={BONE} style={mono}>
              {r.q[1]}
            </text>
          </g>
        );
      })}

      {/* Router */}
      <line x1="172" y1="152" x2="206" y2="152" stroke={DIM} />
      <circle cx="240" cy="152" r="34" fill="rgba(255,90,31,0.1)" stroke={ACCENT} />
      <circle cx="240" cy="152" r="47" fill="none" stroke="rgba(255,90,31,0.5)" strokeDasharray="3 7" className="cap-spin" />
      <circle cx="240" cy="152" r="34" fill="none" stroke={ACCENT}>
        <animate attributeName="r" values="34;34;60;60" keyTimes="0;0.3;0.62;1" dur="3s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;0.9;0;0" keyTimes="0;0.3;0.62;1" dur="3s" repeatCount="indefinite" />
      </circle>
      <text x="240" y="156" textAnchor="middle" fontSize="12" fill={BONE} style={mono}>
        LLM
      </text>
      <text x="240" y="216" textAnchor="middle" fontSize="8.5" fill={MUTE} style={mono}>
        ROUTER
      </text>

      {/* Allow-listed reports */}
      {ROUTES.map((r, k) => {
        const y = 62 + k * 68;
        const e = (k * 3 + 1.9) / CYCLE;
        const e2 = (k * 3 + 2.85) / CYCLE;
        return (
          <g key={r.name}>
            <path d={`M274 152 C300 152 296 ${y + 22} 320 ${y + 22}`} fill="none" stroke={DIM} />
            <rect x="320" y={y} width="148" height="44" rx="8" fill="rgba(236,232,225,0.04)" stroke={DIM}>
              <animate
                attributeName="stroke"
                values={`${DIM};${DIM};${ACCENT};${ACCENT};${DIM};${DIM}`}
                keyTimes={`0;${e};${e + 0.005};${e2};${e2 + 0.015};1`}
                dur={`${CYCLE}s`}
                repeatCount="indefinite"
              />
            </rect>
            <text x="334" y={y + 19} fontSize="11.5" fill={BONE} style={mono}>
              {r.name}
            </text>
            <text x="334" y={y + 33} fontSize="8" fill={MUTE} style={mono}>
              ALLOW-LISTED REPORT
            </text>
            <g opacity="0">
              <animate
                attributeName="opacity"
                values="0;0;1;1;0;0"
                keyTimes={`0;${e};${e + 0.005};${e2};${e2 + 0.015};1`}
                dur={`${CYCLE}s`}
                repeatCount="indefinite"
              />
              <circle cx="450" cy={y + 22} r="8" fill={ACCENT} />
              <path d={`M446 ${y + 22} l3 3 l5 -6`} fill="none" stroke="#0a0a0b" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </g>
        );
      })}

      {/* Packets: question → router → one report */}
      {ROUTES.map((r, k) => {
        const y = 62 + k * 68 + 22;
        const s = (k * 3) / CYCLE;
        const e = (k * 3 + 1.9) / CYCLE;
        return (
          <circle key={r.name} r="4.5" fill={ACCENT} opacity="0" className="cap-glow">
            <animateMotion
              path={`M172 152 L240 152 C290 152 292 ${y} 320 ${y}`}
              keyPoints="0;0;1;1"
              keyTimes={`0;${s};${e};1`}
              calcMode="linear"
              dur={`${CYCLE}s`}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0;0;1;1;0;0"
              keyTimes={`0;${s};${s + 0.005};${e};${e + 0.005};1`}
              dur={`${CYCLE}s`}
              repeatCount="indefinite"
            />
          </circle>
        );
      })}

      <text x="320" y="282" fontSize="9" fill={ACCENT} style={mono}>
        ✓ OUTPUT VALIDATED WITH ZOD
      </text>
      <text x="14" y="282" fontSize="9" fill={MUTE} style={mono}>
        NATURAL LANGUAGE IN
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 03 · Institutional sites: four windows building themselves          */
/* ------------------------------------------------------------------ */
const SITES = ["fmipa", "biology", "math-education", "biology-education"];

function SitesArt() {
  return (
    <svg viewBox="0 0 480 340" className="h-full w-full overflow-visible">
      {SITES.map((label, i) => {
        const x = 16 + (i % 2) * 228;
        const y = 20 + Math.floor(i / 2) * 160;
        return (
          <g key={label} className="site" style={{ ["--d" as string]: `${i * 0.55}s` }}>
            <rect x={x} y={y} width="216" height="142" rx="8" fill="rgba(17,17,19,0.92)" stroke="rgba(236,232,225,0.2)" />
            <path d={`M${x} ${y + 18} h216`} stroke="rgba(236,232,225,0.12)" />
            {["#ff5f57", "#febc2e", "#28c840"].map((c, j) => (
              <circle key={c} cx={x + 11 + j * 9} cy={y + 9} r="2.5" fill={c} />
            ))}
            <text x={x + 206} y={y + 12.5} textAnchor="end" fontSize="8" fill={MUTE} style={mono}>
              {label}
            </text>
            <rect className="site-hero" x={x + 10} y={y + 27} width="196" height="50" rx="4" fill={ACCENT} />
            <text className="site-title" x={x + 20} y={y + 58} fontSize="13" fill="#0a0a0b" style={{ ...mono, fontWeight: 600 }}>
              {label === "fmipa" ? "FMIPA UNJ" : label.replace("-", " ")}
            </text>
            {[128, 168, 98].map((w, l) => (
              <rect
                key={l}
                className="site-line"
                x={x + 10}
                y={y + 88 + l * 12}
                width={w}
                height="6"
                rx="3"
                fill={BONE}
                style={{ ["--l" as string]: l }}
              />
            ))}
            <g className="site-live">
              <circle cx={x + 198} cy={y + 128} r="3.5" fill={ACCENT} />
              <text x={x + 189} y={y + 131} textAnchor="end" fontSize="8" fill={BONE} style={mono}>
                LIVE
              </text>
            </g>
          </g>
        );
      })}
      {/* An editor's cursor making the rounds */}
      <g>
        <animateMotion
          path="M150 110 C 260 60, 330 70, 380 112 S 250 230, 140 270 S 300 300, 384 268 S 220 150, 150 110"
          dur="8s"
          repeatCount="indefinite"
        />
        <path d="M0 0 L0 15 L4 11 L7 18 L9.5 17 L6.5 10 L12 10 Z" fill={BONE} stroke="#0a0a0b" strokeWidth="1" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 04 · Testing: a test runner ticking green                           */
/* ------------------------------------------------------------------ */
const TESTS = [
  ["taskflow › 20 tasks from one chat message", "14ms"],
  ["taskflow › AI batch saves in one transaction", "9ms"],
  ["nadi › question routes to allow-listed report", "21ms"],
  ["rujukcepat › SOAP summary passes Zod schema", "11ms"],
  ["rujukcepat › readiness syncs to staff portal", "32ms"],
  ["e2e › invite code joins a workspace", "1.2s"],
];
const RUN = 7;

function TestsArt() {
  return (
    <svg viewBox="0 0 480 340" className="h-full w-full overflow-visible">
      <rect x="10" y="10" width="460" height="320" rx="10" fill="#0c0c0e" stroke="rgba(236,232,225,0.16)" />
      <path d="M10 38 h460" stroke="rgba(236,232,225,0.1)" />
      {["#ff5f57", "#febc2e", "#28c840"].map((c, j) => (
        <circle key={c} cx={26 + j * 12} cy="24" r="3.5" fill={c} />
      ))}
      <text x="240" y="27.5" textAnchor="middle" fontSize="9" fill={MUTE} style={mono}>
        ~/projects — test runner
      </text>
      <text x="26" y="66" fontSize="11.5" fill={BONE} style={mono}>
        <tspan fill={ACCENT}>$</tspan> npm run test
      </text>
      <rect x="138" y="56" width="7" height="13" fill={BONE}>
        <animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite" calcMode="discrete" />
      </rect>

      {TESTS.map(([name, time], i) => {
        const a = (0.5 + i * 0.42) / RUN;
        return (
          <g key={name} opacity="0">
            <animate
              attributeName="opacity"
              values="0;0;1;1;0"
              keyTimes={`0;${a};${a + 0.015};0.93;1`}
              dur={`${RUN}s`}
              repeatCount="indefinite"
            />
            <text x="26" y={98 + i * 26} fontSize="10.5" style={mono}>
              <tspan fill={ACCENT}>✓</tspan>
              <tspan dx="8" fill="rgba(236,232,225,0.82)">
                {name}
              </tspan>
            </text>
            <text x="454" y={98 + i * 26} textAnchor="end" fontSize="9.5" fill={MUTE} style={mono}>
              {time}
            </text>
          </g>
        );
      })}

      <rect x="26" y="262" width="428" height="4" rx="2" fill="rgba(236,232,225,0.1)" />
      <rect x="26" y="262" width="0" height="4" rx="2" fill={ACCENT}>
        <animate attributeName="width" values="0;0;428;428;0" keyTimes="0;0.06;0.48;0.93;1" dur={`${RUN}s`} repeatCount="indefinite" />
      </rect>
      <g opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.5;0.52;0.93;1" dur={`${RUN}s`} repeatCount="indefinite" />
        <text x="26" y="298" fontSize="12.5" fill={BONE} style={mono}>
          Tests <tspan fill={ACCENT}>120+ passed</tspan>
        </text>
        <text x="454" y="298" textAnchor="end" fontSize="10" fill={MUTE} style={mono}>
          0 failed
        </text>
      </g>
    </svg>
  );
}

const ART: Record<ArtKind, { node: ReactNode; rest: number }> = {
  stack: { node: <StackArt />, rest: 0.6 },
  ai: { node: <RouterArt />, rest: 2.3 },
  sites: { node: <SitesArt />, rest: 3 },
  tests: { node: <TestsArt />, rest: 4.5 },
};

export default function CapabilityArt({ kind, className = "" }: { kind: ArtKind; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const svg = el?.querySelector("svg");
    if (!el || !svg) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      svg.pauseAnimations();
      svg.setCurrentTime(ART[kind].rest);
      el.dataset.paused = "true";
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        el.dataset.paused = String(!entry.isIntersecting);
        if (entry.isIntersecting) svg.unpauseAnimations();
        else svg.pauseAnimations();
      },
      { rootMargin: "80px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [kind]);

  return (
    <div ref={ref} className={`cap-art ${className}`} aria-hidden data-paused="false">
      {ART[kind].node}
    </div>
  );
}
