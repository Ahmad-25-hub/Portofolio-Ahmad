"use client";

import { Component, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { fbm2D, simplex3D } from "./glsl";
import { cursorBus, heroState } from "@/lib/store";

/**
 * Hero scene — "Orbit"
 * ────────────────────
 *   · a banded gas giant behind the portrait, lit by the cursor (move the mouse, the terminator follows)
 *   · the portrait, "compiled" from pixel blocks on load and "decompiled" while scrolling away
 *   · two 3D text rings + a dotted orbit that circle the body, passing in front of and behind it
 *   · drifting dust
 * Click anywhere in the hero to send a shockwave through the rings.
 */

/* ------------------------------------------------------------------ */
/* Shared input (window-level, so the canvas can sit behind content)   */
/* ------------------------------------------------------------------ */
const pointer = { x: 0, y: 0, speed: 0, cx: -9999, cy: -9999 };
/** Frame-loop scratch: click spring + smoothed scroll velocity. */
const motion = { pulse: 0, spring: 0, springV: 0, scrollVel: 0, lastP: 0 };

function useHeroInput(wrap: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let lx = 0;
    let ly = 0;
    const onMove = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / window.innerHeight) * 2 + 1;
      pointer.speed = Math.min(1, pointer.speed + Math.hypot(x - lx, y - ly) * 2.5);
      pointer.x = x;
      pointer.y = y;
      pointer.cx = e.clientX;
      pointer.cy = e.clientY;
      lx = x;
      ly = y;
    };
    const onDown = (e: PointerEvent) => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r || e.clientY < r.top || e.clientY > r.bottom) return;
      if ((e.target as Element | null)?.closest("a, button, input, textarea, select")) return;
      motion.pulse = 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [wrap]);
}

/* ------------------------------------------------------------------ */
/* Composition, in world units at z = 0                                */
/* ------------------------------------------------------------------ */
const CAM_Z = 6;
/** Multiply a size measured at z = 0 by this to keep the same on-screen size at depth z. */
const depthScale = (z: number) => (CAM_Z - z) / CAM_Z;

const PHOTO = {
  src: "/images/ahmad.png",
  aspect: 408 / 612,
  /** Fraction of the image height above the top of the head. */
  headTop: 0.12,
};

function heroLayout(W: number, H: number) {
  const tall = W / H < 0.8;
  const ph = Math.min(H * 1.22, W * (tall ? 1.6 : 1.9));
  const pw = ph * PHOTO.aspect;
  const headY = H / 2 - (tall ? 0.34 : 0.14) * H;
  const top = headY + PHOTO.headTop * ph;
  return {
    tall,
    pw,
    ph,
    /** Shrinks the rings and orbit on narrow screens so they stay clear of the side text. */
    fit: tall ? 0.84 : THREE.MathUtils.clamp(W / H / 1.55, 0.86, 1),
    /** Portrait plane centre. */
    cy: top - ph / 2,
    /** The figure stands slightly left of the image centre. */
    bodyX: -0.04 * pw,
    neckY: top - 0.33 * ph,
    chestY: top - 0.44 * ph,
  };
}

const ease = (t: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3);

/* ------------------------------------------------------------------ */
/* Planet — banded gas giant lit by the cursor                         */
/* ------------------------------------------------------------------ */
const planetVertex = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
void main(){
  vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const planetFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uLight;
uniform float uAlpha;
uniform float uDetail;
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;

${simplex3D}

void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(vV);
  vec3 L = normalize(uLight);
  float ndl = dot(N, L);
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  // Latitude bands, sheared by a slow warp: reads as a gas giant.
  float t = uTime * 0.035;
  float warp = snoise(vP * 2.1 + vec3(t, 0.0, -t));
  float bands = snoise(vec3(vP.x * 0.7, vP.y * 6.5 + warp * 0.6, vP.z * 0.7) + vec3(t * 2.0, 0.0, 0.0));
  float storms = uDetail > 0.5 ? snoise(vP * 6.0 - vec3(0.0, t * 3.0, 0.0)) * 0.22 : 0.0;
  float s = clamp(0.5 + 0.5 * (bands * 0.82 + storms), 0.0, 1.0);

  vec3 umber = vec3(0.1, 0.035, 0.028);
  vec3 rust = vec3(0.66, 0.2, 0.07);
  vec3 peach = vec3(1.0, 0.58, 0.32);
  vec3 surf = mix(umber, rust, smoothstep(0.12, 0.62, s));
  surf = mix(surf, peach, smoothstep(0.6, 0.95, s) * 0.85);

  float day = smoothstep(-0.12, 0.7, ndl);
  vec3 col = surf * (0.035 + 1.3 * day);

  // Atmosphere: fresnel rim, hot on the lit limb, cool on the night side.
  float fres = pow(1.0 - ndv, 2.4);
  float limb = smoothstep(-0.35, 0.55, ndl);
  col += vec3(1.0, 0.48, 0.22) * fres * (0.1 + 1.7 * limb);
  col += vec3(0.32, 0.36, 0.6) * fres * (1.0 - limb) * 0.22;

  col = 1.0 - exp(-col * 1.35);
  gl_FragColor = vec4(col, uAlpha);
}
`;

const haloVertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const haloFragment = /* glsl */ `
uniform float uAlpha;
uniform vec2 uLight;
uniform float uSpan;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5) * uSpan;          // in planet radii
  float r = length(p);
  float limb = exp(-pow(max(r - 1.0, 0.0) * 5.0, 1.3)) * smoothstep(0.9, 1.0, r) * smoothstep(uSpan * 0.5, uSpan * 0.35, r);
  float wide = exp(-r * r * 0.8) * 0.2 * smoothstep(uSpan * 0.5, uSpan * 0.3, r);
  float lit = 0.25 + 0.75 * smoothstep(-0.7, 0.9, dot(normalize(p + 1e-4), normalize(uLight + 1e-4)));
  gl_FragColor = vec4(vec3(1.0, 0.42, 0.16), (limb * 0.9 + wide) * lit * uAlpha);
}
`;

const HALO_SPAN = 3.2;

function Planet({ detail }: { detail: number }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const halo = useRef<THREE.ShaderMaterial>(null);
  const { viewport } = useThree();
  const smooth = useRef({ x: 0, y: 0, lx: 0.55, ly: 0.35 });

  const [uniforms] = useState(() => ({
    uTime: { value: 0 },
    uLight: { value: new THREE.Vector3(0.6, 0.4, -0.1) },
    uAlpha: { value: 0 },
    uDetail: { value: detail > 40 ? 1 : 0 },
  }));
  const [haloUniforms] = useState(() => ({
    uAlpha: { value: 0 },
    uLight: { value: new THREE.Vector2(0.6, 0.4) },
    uSpan: { value: HALO_SPAN },
  }));

  useFrame((state, delta) => {
    const g = group.current;
    const u = mat.current?.uniforms;
    const hu = halo.current?.uniforms;
    if (!g || !u || !hu || !body.current) return;
    const dt = Math.min(delta, 0.05);
    const W = viewport.width;
    const H = viewport.height;
    const L = heroLayout(W, H);
    const p = heroState.progress;
    const k = ease(heroState.sun);
    const s = smooth.current;

    s.x = THREE.MathUtils.damp(s.x, pointer.x, 1.8, dt);
    s.y = THREE.MathUtils.damp(s.y, pointer.y, 1.8, dt);
    // The cursor is the sun: the lit side turns toward it.
    s.lx = THREE.MathUtils.damp(s.lx, 0.5 + pointer.x * 1.05, 1.6, dt);
    s.ly = THREE.MathUtils.damp(s.ly, 0.3 + pointer.y * 0.85, 1.6, dt);

    const Z = -2.4;
    const ds = depthScale(Z);
    const R = (L.tall ? 0.38 * W : Math.min(0.27 * H, 0.19 * W)) * ds;
    g.position.set(
      (-s.x * W * 0.018) * ds,
      (L.neckY - (1 - k) * 0.22 * H - p * 0.25 * H - s.y * H * 0.01) * ds,
      Z,
    );
    g.scale.setScalar(R * (0.86 + 0.14 * k) * (1 - p * 0.15));
    body.current.rotation.set(0.12, state.clock.elapsedTime * 0.035, 0.38);

    // Night falls as the hero scrolls away.
    const lz = -0.12 - (1 - k) * 0.9 - p * 0.9;
    u.uLight.value.set(s.lx, s.ly, lz);
    u.uTime.value = state.clock.elapsedTime;
    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.18, 0.55);
    u.uAlpha.value = k * fade;
    hu.uLight.value.set(s.lx, s.ly);
    hu.uAlpha.value = k * fade;
  });

  return (
    <group ref={group}>
      <mesh renderOrder={-1} scale={HALO_SPAN}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial
          ref={halo}
          vertexShader={haloVertex}
          fragmentShader={haloFragment}
          uniforms={haloUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={body} renderOrder={0}>
        <sphereGeometry args={[1, detail, detail]} />
        <shaderMaterial
          ref={mat}
          vertexShader={planetVertex}
          fragmentShader={planetFragment}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Rings: a text ring and a graphic "dial" ring                        */
/* ------------------------------------------------------------------ */
/** "serif": a band of italic text. "dial": a ticked scale with no text, so the two never stack text on text. */
type RingKind = "serif" | "dial";

type RingConfig = {
  kind: RingKind;
  units?: string[];
  /** Radius and band height, × portrait width. */
  radius: number;
  band: number;
  /** Tilt around x (towards the viewer) and z (sideways), radians. */
  tilt: [number, number];
  /** Vertical offset from the chest, × portrait height. */
  lift: number;
  /** Signed turns per second. */
  turns: number;
  color: [number, number, number];
  /** Opacity of the half that passes behind the body. */
  back: number;
  /** Intro stagger, as a fraction of heroState.rings. */
  delay: number;
};

const BONE: [number, number, number] = [0.925, 0.91, 0.882];
const ACCENT: [number, number, number] = [1, 0.353, 0.122];

const RINGS: RingConfig[] = [
  {
    kind: "serif",
    units: ["AI-integrated web apps", "Production websites", "Tested & shipped", "Based in Jakarta"],
    radius: 0.56,
    band: 0.07,
    tilt: [0.18, -0.1],
    lift: 0.085,
    turns: -0.022,
    color: BONE,
    back: 0.3,
    delay: 0,
  },
  {
    kind: "dial",
    radius: 0.46,
    band: 0.024,
    tilt: [0.42, 0.42],
    lift: 0.15,
    turns: 0.03,
    color: ACCENT,
    back: 0.45,
    delay: 0.18,
  },
];

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Four-point sparkle, the site's ✦. */
function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** A measuring scale: a broken hairline with minor and major ticks and a few markers. */
function drawDialStrip() {
  const W = 2048;
  const H = 64;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const mid = H / 2;
  ctx.fillStyle = "#fff";
  for (let x = 0; x < W; x += 256) ctx.fillRect(x + 20, mid - 2, 216, 4);
  for (let i = 0; i < W / 16; i++) {
    const major = i % 8 === 0;
    const len = major ? 46 : 16;
    ctx.fillRect(i * 16 + 8 - (major ? 2 : 1.5), mid - len / 2, major ? 4 : 3, len);
  }
  for (let x = 72; x < W; x += 512) {
    ctx.beginPath();
    ctx.arc(x, mid, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

/** One seamless strip for a ring: "unit ✦ unit ✦ …" in white on transparent, or the dial. */
async function drawRingStrip(kind: RingKind, units: string[], maxSize: number) {
  if (kind === "dial") return drawDialStrip();
  const family = `${cssVar("--font-instrument") || "Georgia"}, Georgia, serif`;
  const fontAt = (h: number) => `italic 400 ${Math.round(h * 0.74)}px ${family}`;
  try {
    await document.fonts.load(fontAt(128));
  } catch {
    /* fall back to whatever is available */
  }
  const text = units;
  const style = (ctx: CanvasRenderingContext2D, h: number) => {
    ctx.font = fontAt(h);
  };
  const measure = (h: number) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    style(ctx, h);
    const gap = h * 0.36;
    const star = h * 0.15;
    const widths = text.map((t) => ctx.measureText(t).width);
    return { widths, gap, star, total: widths.reduce((sum, w) => sum + w + gap * 2 + star * 2, 0) };
  };

  let h = 160;
  let m = measure(h);
  const limit = Math.min(maxSize, 8192);
  if (m.total > limit) {
    h = Math.floor((h * limit) / m.total);
    m = measure(h);
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(m.total);
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  style(ctx, h);
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  let x = 0;
  text.forEach((t, i) => {
    x += m.gap;
    ctx.fillText(t, x, h * 0.53);
    x += m.widths[i] + m.gap;
    drawStar(ctx, x + m.star, h * 0.5, m.star);
    x += m.star * 2;
  });
  return canvas;
}

const ringVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const ringFragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uOffset;
uniform float uRepeat;
uniform float uFlip;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main(){
  // The inside of the band (the half behind the body) is flipped so it still reads left → right,
  // and scrolls the opposite way, like a real spinning ring.
  float u = mix(vUv.x * uRepeat + uOffset, (1.0 - vUv.x) * uRepeat - uOffset, uFlip);
  float a = texture2D(uMap, vec2(u, vUv.y)).a;
  // Fade where the band turns edge-on.
  float facing = abs(dot(normalize(vN), normalize(vV)));
  a *= smoothstep(0.04, 0.5, facing) * uOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}
`;

function RingBand({ cfg, map, aspect }: { cfg: RingConfig; map: THREE.Texture; aspect: number }) {
  const group = useRef<THREE.Group>(null);
  const front = useRef<THREE.ShaderMaterial>(null);
  const back = useRef<THREE.ShaderMaterial>(null);
  const { viewport } = useThree();
  const offset = useRef(cfg.delay * 3.7);

  const [frontU] = useState(() => ({
    uMap: { value: map },
    uColor: { value: new THREE.Vector3(...cfg.color) },
    uOpacity: { value: 0 },
    uOffset: { value: 0 },
    uRepeat: { value: 1 },
    uFlip: { value: 0 },
  }));
  const [backU] = useState(() => ({
    uMap: { value: map },
    uColor: { value: new THREE.Vector3(...cfg.color) },
    uOpacity: { value: 0 },
    uOffset: { value: 0 },
    uRepeat: { value: 1 },
    uFlip: { value: 1 },
  }));

  useFrame((_, delta) => {
    const g = group.current;
    const fu = front.current?.uniforms;
    const bu = back.current?.uniforms;
    if (!g || !fu || !bu) return;
    const dt = Math.min(delta, 0.05);
    const L = heroLayout(viewport.width, viewport.height);
    const p = heroState.progress;
    const k = ease((heroState.rings - cfg.delay) / (1 - cfg.delay));
    const rest = cfg.radius * L.pw * L.fit;
    const band = cfg.band * L.pw * L.fit;
    const R = rest * (0.5 + 0.5 * k) * (1 + p * 0.9) * (1 + motion.spring * 0.09);
    g.scale.set(R, band, R);
    g.position.y = cfg.lift * L.ph;
    g.rotation.set(cfg.tilt[0] + (1 - k) * 0.9 + p * 0.35, 0, cfg.tilt[1] * (0.4 + 0.6 * k));

    // Keep glyphs at their drawn proportions: whole number of strips around the ring.
    const repeat = Math.max(1, Math.round((Math.PI * 2 * rest) / (band * aspect)));
    // Base spin + intro burst + cursor energy + scroll + click shockwave.
    const dir = Math.sign(cfg.turns);
    const turns =
      cfg.turns +
      dir * (1 - k) * (1 - k) * 0.55 +
      dir * pointer.speed * 0.05 +
      dir * motion.scrollVel * 0.5 +
      dir * motion.springV * 0.02;
    offset.current += turns * repeat * dt;

    const fade = k * (1 - THREE.MathUtils.smoothstep(p, 0.25, 0.62));
    fu.uRepeat.value = bu.uRepeat.value = repeat;
    fu.uOffset.value = bu.uOffset.value = offset.current;
    fu.uOpacity.value = fade;
    bu.uOpacity.value = fade * cfg.back;
  });

  return (
    <group ref={group}>
      {/* Far half: drawn before the portrait, so the body hides it. */}
      <mesh renderOrder={2}>
        <cylinderGeometry args={[1, 1, 1, 160, 1, true]} />
        <shaderMaterial
          ref={back}
          vertexShader={ringVertex}
          fragmentShader={ringFragment}
          uniforms={backU}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
      {/* Near half: drawn after the portrait, in front of the body. */}
      <mesh renderOrder={4}>
        <cylinderGeometry args={[1, 1, 1, 160, 1, true]} />
        <shaderMaterial
          ref={front}
          vertexShader={ringVertex}
          fragmentShader={ringFragment}
          uniforms={frontU}
          side={THREE.FrontSide}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function TextRing({ cfg }: { cfg: RingConfig }) {
  const gl = useThree((s) => s.gl);
  const [strip, setStrip] = useState<{ map: THREE.CanvasTexture; aspect: number } | null>(null);

  useEffect(() => {
    let alive = true;
    let made: THREE.CanvasTexture | null = null;
    drawRingStrip(cfg.kind, cfg.units ?? [], gl.capabilities.maxTextureSize).then((canvas) => {
      if (!alive) return;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.NoColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      made = map;
      setStrip({ map, aspect: canvas.width / canvas.height });
    });
    return () => {
      alive = false;
      made?.dispose();
    };
  }, [cfg, gl]);

  return strip ? <RingBand cfg={cfg} map={strip.map} aspect={strip.aspect} /> : null;
}

/* ------------------------------------------------------------------ */
/* Dotted orbit with a satellite and its trail                         */
/* ------------------------------------------------------------------ */
const orbitVertex = /* glsl */ `
uniform float uHead;
uniform float uPixelRatio;
uniform float uSize;
attribute float aAngle;
varying float vAlpha;
void main(){
  float behind = mod(uHead - aAngle, 6.28318);
  float trail = exp(-behind * 1.5);
  vAlpha = 0.26 + trail * 0.74;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (1.0 + trail * 1.4) * uPixelRatio * (6.0 / -mv.z);
}
`;

const orbitFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.2, d) * vAlpha * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
}
`;

const satelliteFragment = /* glsl */ `
uniform float uOpacity;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.22, 0.0, d);
  float glow = exp(-d * d * 7.0) * 0.75;
  vec3 col = mix(vec3(1.0, 0.42, 0.16), vec3(1.0, 0.95, 0.88), core);
  float a = max(core, glow) * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
`;

const satelliteVertex = /* glsl */ `
uniform float uPixelRatio;
uniform float uSize;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPixelRatio * (6.0 / -mv.z);
}
`;

const ORBIT_DOTS = 200;

function Orbit() {
  const group = useRef<THREE.Group>(null);
  const dots = useRef<THREE.ShaderMaterial>(null);
  const sat = useRef<THREE.ShaderMaterial>(null);
  const satPos = useRef<THREE.BufferAttribute>(null);
  const { viewport, gl } = useThree();
  const head = useRef(2.2);

  const [ring] = useState(() => {
    const pos = new Float32Array(ORBIT_DOTS * 3);
    const ang = new Float32Array(ORBIT_DOTS);
    for (let i = 0; i < ORBIT_DOTS; i++) {
      const a = (i / ORBIT_DOTS) * Math.PI * 2;
      pos[i * 3] = Math.sin(a);
      pos[i * 3 + 2] = Math.cos(a);
      ang[i] = a;
    }
    return { pos, ang, one: new Float32Array(3) };
  });

  const [dotU] = useState(() => ({
    uHead: { value: 0 },
    uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
    uSize: { value: 2.1 },
    uColor: { value: new THREE.Vector3(...BONE) },
    uOpacity: { value: 0 },
  }));
  const [satU] = useState(() => ({
    uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
    uSize: { value: 26 },
    uOpacity: { value: 0 },
  }));

  useFrame((_, delta) => {
    const g = group.current;
    const du = dots.current?.uniforms;
    const su = sat.current?.uniforms;
    const sp = satPos.current;
    if (!g || !du || !su || !sp) return;
    const dt = Math.min(delta, 0.05);
    const L = heroLayout(viewport.width, viewport.height);
    const p = heroState.progress;
    const k = ease((heroState.rings - 0.32) / 0.68);

    const R = 0.5 * L.pw * L.fit * (0.6 + 0.4 * k) * (1 + p * 1.1) * (1 + motion.spring * 0.12);
    g.scale.setScalar(R);
    g.rotation.set(1.0 - p * 0.3, 0, -0.5 + (1 - k) * 0.5);

    head.current += (0.55 + (1 - k) * 2.2 + Math.abs(motion.scrollVel) * 3 + motion.spring * 1.5) * dt;
    const a = head.current;
    sp.setXYZ(0, Math.sin(a), 0, Math.cos(a));
    sp.needsUpdate = true;

    const fade = k * (1 - THREE.MathUtils.smoothstep(p, 0.22, 0.58));
    du.uHead.value = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    du.uOpacity.value = fade;
    su.uOpacity.value = fade;
  });

  return (
    <group ref={group}>
      <points renderOrder={5}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[ring.pos, 3]} />
          <bufferAttribute attach="attributes-aAngle" args={[ring.ang, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={dots}
          vertexShader={orbitVertex}
          fragmentShader={orbitFragment}
          uniforms={dotU}
          transparent
          depthWrite={false}
        />
      </points>
      {/* Its bounds are computed at the origin, so never frustum-cull it. */}
      <points renderOrder={6} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute ref={satPos} attach="attributes-position" args={[ring.one, 3]} />
        </bufferGeometry>
        <shaderMaterial
          ref={sat}
          vertexShader={satelliteVertex}
          fragmentShader={satelliteFragment}
          uniforms={satU}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Dust                                                                */
/* ------------------------------------------------------------------ */
const particleVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute float aSeed;
varying float vAlpha;
varying float vWarm;
void main(){
  vec3 p = position;
  p.y += sin(uTime * 0.25 + aSeed * 6.2831) * 0.12;
  p.x += cos(uTime * 0.2 + aSeed * 12.0) * 0.08;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed) + aSeed * 40.0);
  vAlpha = twinkle * smoothstep(-14.0, -4.0, mv.z);
  vWarm = step(0.86, fract(aSeed * 7.13));
  gl_PointSize = (1.4 + aSeed * 2.4) * uPixelRatio * (6.0 / -mv.z);
}
`;

const particleFragment = /* glsl */ `
varying float vAlpha;
varying float vWarm;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vAlpha * 0.55;
  gl_FragColor = vec4(mix(vec3(0.93, 0.91, 0.88), vec3(1.0, 0.45, 0.18), vWarm), a);
}
`;

function Particles({ count }: { count: number }) {
  const points = useRef<THREE.Points>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const { gl } = useThree();
  const smooth = useRef({ x: 0, y: 0 });

  const [positions, seeds] = useMemo(() => {
    // Deterministic PRNG (mulberry32) keeps renders pure and the field stable.
    let a = 1337;
    const rand = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 2.2 + rand() * 5.5;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta) * 1.6;
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi) - 2;
      seed[i] = rand();
    }
    return [pos, seed];
  }, [count]);

  const [uniforms] = useState(() => ({
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
  }));

  useFrame((state, delta) => {
    if (mat.current) mat.current.uniforms.uTime.value = state.clock.elapsedTime;
    const s = smooth.current;
    s.x = THREE.MathUtils.damp(s.x, pointer.x, 1.5, delta);
    s.y = THREE.MathUtils.damp(s.y, pointer.y, 1.5, delta);
    if (points.current) {
      points.current.rotation.y = state.clock.elapsedTime * 0.015 + s.x * 0.12;
      points.current.rotation.x = -s.y * 0.08;
      points.current.position.y = heroState.progress * 1.5;
    }
  });

  return (
    <points ref={points} renderOrder={1}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aSeed" args={[seeds, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        vertexShader={particleVertex}
        fragmentShader={particleFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ------------------------------------------------------------------ */
/* Portrait — B&W cut-out, pixel "compile" in / "decompile" out,       */
/* rim lights and a colour lens that follows the cursor.               */
/* ------------------------------------------------------------------ */
const portraitVertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const portraitFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform float uReveal;
uniform float uExit;
uniform float uLens;
uniform float uLensR;
uniform float uAspect;
uniform vec2 uMouse;
uniform vec2 uPxToUv;
uniform vec2 uTexel;
uniform vec3 uAccent;
varying vec2 vUv;

${fbm2D}

void main(){
  vec2 uv = vUv;

  // ---- Resolution ladder: 0 = full, 1..5 = 160, 80, 40, 20, 10 columns ----
  float coarseIn = 1.0 - smoothstep(0.4, 0.97, uReveal);
  float coarseOut = smoothstep(0.0, 0.8, uExit);
  float level = ceil(max(coarseIn, coarseOut) * 5.0 - 0.0001);
  float cols = 320.0 / exp2(level);
  vec2 grid = vec2(cols, cols / uAspect);
  vec2 cell = floor(uv * grid);
  vec2 cuv = (cell + 0.5) / grid;
  float quant = step(0.5, level);
  vec2 suv = mix(uv, cuv, quant);
  float h = hash21(cell + level * 13.17);

  // Glitch slices while decompiling.
  float slice = floor(uv.y * 46.0);
  float tick = floor(uTime * 9.0);
  float glitch = step(0.9, hash21(vec2(slice, tick))) * (hash21(vec2(slice * 1.7, tick)) - 0.5);
  suv.x += glitch * 0.04 * coarseOut;

  // Intro: blocks land head-first, each one flashing accent.
  float pop = uReveal / 0.4;
  float tIn = h * 0.6 + (1.0 - cuv.y) * 0.4;
  float inVis = step(tIn, pop);
  float inFlash = inVis * (1.0 - smoothstep(0.0, 0.22, pop - tIn)) * step(uReveal, 0.999);

  // Exit: blocks blink out head-first, flashing on their way.
  float tOut = 0.1 + h * 0.45 + (1.0 - cuv.y) * 0.45;
  float ex = uExit * 1.05;
  float outVis = step(ex, tOut);
  float outFlash = outVis * (1.0 - smoothstep(0.0, 0.06, tOut - ex)) * step(0.001, uExit) * 0.8;

  // ---- Lens (screen space, matches the 140px cursor ring) ----
  vec2 toM = gl_FragCoord.xy - uMouse;
  float d = length(toM);
  float R = max(uLensR * uLens, 0.001);
  float inLens = (1.0 - smoothstep(R - 1.5, R, d)) * step(0.02, uLens);
  float nd = clamp(d / R, 0.0, 1.0);
  vec2 uvL = suv - toM * uPxToUv * 0.22 * inLens * (1.0 - nd * nd);
  vec2 ca = normalize(toM + 1e-4) * uPxToUv * 7.0 * nd * nd * inLens;

  vec4 base = texture2D(uMap, uvL);
  vec3 color = vec3(texture2D(uMap, uvL + ca).r, base.g, texture2D(uMap, uvL - ca).b);
  float a = base.a * inVis * outVis;

  // ---- Editorial black & white grade ----
  float l = dot(base.rgb, vec3(0.299, 0.587, 0.114));
  l = pow(smoothstep(0.03, 0.93, l), 1.08);
  vec3 mono = vec3(l) * vec3(1.02, 0.99, 0.95);
  vec3 col = mix(mono, color * 1.06, inLens);

  // ---- Rim lights from the cut-out's alpha edges ----
  float aR = texture2D(uMap, suv + vec2(uTexel.x * 4.0, 0.0)).a;
  float aL = texture2D(uMap, suv + vec2(-uTexel.x * 4.0, uTexel.y * 2.0)).a;
  col += uAccent * base.a * (1.0 - aR) * 1.15;
  col += vec3(0.55, 0.62, 1.0) * base.a * (1.0 - aL) * 0.5;

  // ---- Pixel grid while coarse ----
  vec2 f = fract(uv * grid);
  col *= 1.0 - 0.4 * min(step(f.x, 0.05) + step(f.y, 0.05), 1.0) * quant;

  // ---- Accent flashes, scanline, idle hologram band ----
  col = mix(col, uAccent * 1.45, max(inFlash, outFlash));
  float scanY = 1.0 - uReveal * 1.1;
  float scan = (1.0 - smoothstep(0.0, 0.008, abs(uv.y - scanY))) * step(0.001, uReveal) * step(uReveal, 0.999);
  col += vec3(1.0, 0.75, 0.55) * scan * 1.6;
  float band = 1.0 - smoothstep(0.0, 0.04, abs(uv.y - (fract(uTime * 0.07) * 1.4 - 0.2)));
  col += uAccent * band * 0.07 * step(0.999, uReveal);

  // ---- Film grain ----
  col += (hash21(gl_FragCoord.xy + fract(uTime * 13.0) * 97.0) - 0.5) * 0.09;

  // Opaque pixels write depth, so the far halves of the rings hide behind the body.
  if (a < 0.03) discard;
  gl_FragColor = vec4(col, a);
}
`;

type AlphaMap = { w: number; h: number; data: Uint8ClampedArray };

function PortraitMesh({ texture, alpha }: { texture: THREE.Texture; alpha: AlphaMap }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const { viewport, gl, camera } = useThree();
  const smooth = useRef({ lens: 0 });
  const [raycaster] = useState(() => new THREE.Raycaster());
  const [ndc] = useState(() => new THREE.Vector2());

  const [uniforms] = useState(() => ({
    uMap: { value: texture },
    uTime: { value: 0 },
    uReveal: { value: 0 },
    uExit: { value: 0 },
    uLens: { value: 0 },
    uLensR: { value: 70 },
    uAspect: { value: PHOTO.aspect },
    uMouse: { value: new THREE.Vector2(-9999, -9999) },
    uPxToUv: { value: new THREE.Vector2(0.001, 0.001) },
    uTexel: { value: new THREE.Vector2(1 / alpha.w, 1 / alpha.h) },
    uAccent: { value: new THREE.Vector3(...ACCENT) },
  }));

  useEffect(
    () => () => {
      cursorBus.lens = false;
    },
    [],
  );

  useFrame((state, delta) => {
    const m = mesh.current;
    const u = mat.current?.uniforms;
    if (!m || !u) return;
    const dt = Math.min(delta, 0.05);
    const W = viewport.width;
    const H = viewport.height;
    const p = heroState.progress;
    const L = heroLayout(W, H);

    m.scale.set(L.pw, L.ph, 1);
    m.position.set(0, L.cy, 0);

    // Hit-test the pointer against the silhouette (raycast → uv → alpha).
    const rect = gl.domElement.getBoundingClientRect();
    const dpr = gl.getPixelRatio();
    let over = false;
    const inside =
      pointer.cx >= rect.left && pointer.cx <= rect.right && pointer.cy >= rect.top && pointer.cy <= rect.bottom;
    if (inside && heroState.reveal > 0.95 && p < 0.25) {
      ndc.set(((pointer.cx - rect.left) / rect.width) * 2 - 1, -((pointer.cy - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(m, false)[0];
      if (hit?.uv) {
        const px = Math.floor(THREE.MathUtils.clamp(hit.uv.x, 0, 1) * (alpha.w - 1));
        const py = Math.floor((1 - THREE.MathUtils.clamp(hit.uv.y, 0, 1)) * (alpha.h - 1));
        over = alpha.data[(py * alpha.w + px) * 4 + 3] > 90;
      }
    }
    cursorBus.lens = over;
    smooth.current.lens = THREE.MathUtils.damp(smooth.current.lens, over ? 1 : 0, 7, dt);

    u.uTime.value = state.clock.elapsedTime;
    u.uReveal.value = heroState.reveal;
    u.uExit.value = THREE.MathUtils.smoothstep(p, 0.02, 0.5);
    u.uLens.value = smooth.current.lens;
    u.uLensR.value = 70 * dpr;
    u.uMouse.value.set((pointer.cx - rect.left) * dpr, (rect.bottom - pointer.cy) * dpr);
    u.uPxToUv.value.set(1 / ((L.pw / W) * rect.width * dpr), 1 / ((L.ph / H) * rect.height * dpr));
  });

  return (
    <mesh ref={mesh} renderOrder={3}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={mat}
        vertexShader={portraitVertex}
        fragmentShader={portraitFragment}
        uniforms={uniforms}
        transparent
        depthWrite
      />
    </mesh>
  );
}

function Portrait() {
  const [asset, setAsset] = useState<{ texture: THREE.Texture; alpha: AlphaMap } | null>(null);

  useEffect(() => {
    let alive = true;
    new THREE.TextureLoader().load(PHOTO.src, (texture) => {
      const img = texture.image as HTMLImageElement;
      // Raw sRGB sampling: the shader grades and outputs colour directly.
      texture.colorSpace = THREE.NoColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const cx = c.getContext("2d", { willReadFrequently: true })!;
      cx.drawImage(img, 0, 0);
      const alpha = { w: img.width, h: img.height, data: cx.getImageData(0, 0, img.width, img.height).data };
      if (alive) setAsset({ texture, alpha });
    });
    return () => {
      alive = false;
    };
  }, []);

  return asset ? <PortraitMesh texture={asset.texture} alpha={asset.alpha} /> : null;
}

/* ------------------------------------------------------------------ */
/* Rig: parallax for the body, a stronger 3D tilt for the rings        */
/* ------------------------------------------------------------------ */
function Scene({ quality }: { quality: { detail: number; particles: number } }) {
  const rig = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const { viewport } = useThree();
  const smooth = useRef({ x: 0, y: 0 });

  useFrame((_, delta) => {
    const r = rig.current;
    const g = rings.current;
    if (!r || !g) return;
    const dt = Math.min(delta, 0.05);
    const W = viewport.width;
    const H = viewport.height;
    const L = heroLayout(W, H);
    const p = heroState.progress;
    const s = smooth.current;

    pointer.speed *= Math.pow(0.92, dt * 60);
    s.x = THREE.MathUtils.damp(s.x, pointer.x, 2.2, dt);
    s.y = THREE.MathUtils.damp(s.y, pointer.y, 2.2, dt);

    // Click shockwave: a damped spring kicked by pointer-down.
    if (motion.pulse) {
      motion.springV += 5.5;
      motion.pulse = 0;
    }
    motion.springV += (-150 * motion.spring - 9 * motion.springV) * dt;
    motion.spring += motion.springV * dt;

    // Scroll velocity (progress per second), smoothed.
    const v = (p - motion.lastP) / Math.max(dt, 1e-3);
    motion.lastP = p;
    motion.scrollVel = THREE.MathUtils.damp(motion.scrollVel, THREE.MathUtils.clamp(v, -2, 2), 6, dt);

    r.position.set(s.x * W * 0.012, s.y * H * 0.008 + p * H * 0.1, 0);
    r.rotation.set(-s.y * 0.035, s.x * 0.06, 0);
    g.position.set(L.bodyX, L.chestY, 0);
    g.rotation.set(-s.y * 0.1, s.x * 0.3, s.x * -0.04);
  });

  return (
    <>
      <Particles count={quality.particles} />
      <Planet detail={quality.detail} />
      <group ref={rig}>
        <Portrait />
        <group ref={rings}>
          {RINGS.map((cfg) => (
            <TextRing key={cfg.kind} cfg={cfg} />
          ))}
          <Orbit />
        </group>
      </group>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Canvas shell                                                        */
/* ------------------------------------------------------------------ */
class GLBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function HeroCanvas() {
  const wrap = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);
  const [quality] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches
      ? { detail: 40, particles: 450 }
      : { detail: 72, particles: 1400 },
  );
  useHeroInput(wrap);

  // Stop rendering when the hero is off-screen.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setActive(entry.isIntersecting);
        if (!entry.isIntersecting) cursorBus.lens = false;
      },
      { rootMargin: "100px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // No WebGL: a CSS planet and the plain photo, same composition.
  const fallback = (
    <>
      <div className="absolute left-1/2 top-[34%] size-[54vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_70%_30%,#ffb38a,#c2410c_38%,#1a0703_72%)] opacity-80" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={PHOTO.src}
        alt=""
        className="absolute left-1/2 top-[6%] h-[122%] max-w-none -translate-x-1/2 grayscale"
      />
    </>
  );

  return (
    <div ref={wrap} className="pointer-events-none absolute inset-0">
      <GLBoundary fallback={fallback}>
        <Canvas
          camera={{ position: [0, 0, CAM_Z], fov: 35 }}
          dpr={[1, 1.75]}
          resize={{ offsetSize: true }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          frameloop={active ? "always" : "never"}
        >
          <Scene quality={quality} />
        </Canvas>
      </GLBoundary>
    </div>
  );
}
