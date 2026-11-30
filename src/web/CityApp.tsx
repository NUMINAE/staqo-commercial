import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useMemo, useReducer, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { lightAt, type LightState } from "../anim/lighting";
import { partPose } from "../anim/pose";
import { buildSchedule } from "../anim/schedule";
import { T } from "../anim/timing";
import { generateDenseCity } from "../city/dense";
import { CLASSIC, PASTEL } from "../city/palettes";
import type { Part } from "../city/types";
import { FilmStage, Plinth } from "../scene/FilmStage";
import { makeFilmMaterials } from "../scene/filmMaterials";
import { Intro } from "../scene/Intro";
import { Parts } from "../scene/Parts";
import { Post } from "../scene/Post";

/*
 * The STAQO city, live in the browser. Same generator, schedule, materials and
 * lights as the film; only the clock is different: here the visitor drives it.
 */

export type LightName = "studio" | "sunset" | "yellow";
export type PaletteName = "classic" | "pastel";
export type Quality = "high" | "low";

const PLINTH = { radius: 34, height: 2.4 };
const BUILD_FROM = 3.75; // scene time where the scrubber starts (streams about to land)
const BUILD_TO = T.final + 0.12; // every part seated
const LIGHT_T: Record<LightName, number> = { studio: 6.0, sunset: 9.75, yellow: 13.4 };
const TARGET_Y = 12;
const RADIUS = 118;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => k * k * (3 - 2 * k);

/** blend two lighting states (used when the visitor switches the light) */
const mixLight = (a: LightState, b: LightState, k: number): LightState => ({
  bgTop: a.bgTop.clone().lerp(b.bgTop, k),
  bgBottom: a.bgBottom.clone().lerp(b.bgBottom, k),
  floor: a.floor.clone().lerp(b.floor, k),
  fog: a.fog.clone().lerp(b.fog, k),
  fogNear: lerp(a.fogNear, b.fogNear, k),
  fogFar: lerp(a.fogFar, b.fogFar, k),
  key: { color: a.key.color.clone().lerp(b.key.color, k), intensity: lerp(a.key.intensity, b.key.intensity, k), pos: a.key.pos.clone().lerp(b.key.pos, k).setLength(90) },
  fill: { color: a.fill.color.clone().lerp(b.fill.color, k), intensity: lerp(a.fill.intensity, b.fill.intensity, k) },
  hemi: { sky: a.hemi.sky.clone().lerp(b.hemi.sky, k), ground: a.hemi.ground.clone().lerp(b.hemi.ground, k), intensity: lerp(a.hemi.intensity, b.hemi.intensity, k) },
  spot: 0,
  sun: { dir: a.sun.dir.clone().lerp(b.sun.dir, k).normalize(), amount: lerp(a.sun.amount, b.sun.amount, k) },
  env: lerp(a.env, b.env, k),
  windows: a.windows.map((w, i) => lerp(w, b.windows[i], Math.min(1, Math.max(0, k * 1.6 - i * 0.075)))),
  lamps: lerp(a.lamps, b.lamps, k),
  beacon: b.beacon,
  bloom: lerp(a.bloom, b.bloom, k),
  vignette: lerp(a.vignette, b.vignette, k),
  exposure: 1,
});

export type CityState = {
  light: LightName;
  palette: PaletteName;
  progress: number; // 0..1 of the build
  playing: boolean;
  running: boolean; // false while the section is off screen
  quality: Quality;
  yaw: number;
  yawVel: number;
  pitch: number; // 0..1 camera height
  dragging: boolean;
  lastTouch: number;
  onProgress?: (p: number, playing: boolean) => void;
  onReady?: () => void;
  // review captures step the clock by hand so every frame is rendered, never dropped
  manual: boolean;
  manualDt: number;
  idleSpin: boolean;
  clock: number; // seconds the scene has been running (pauses off screen)
  onDowngrade?: () => void;
};

const Scene: React.FC<{ st: CityState }> = ({ st }) => {
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  const { camera, size } = useThree();
  const parts = useMemo(() => {
    const classic = generateDenseCity({ palette: CLASSIC, litRatio: 0.42 });
    return { classic, pastel: null as Part[] | null };
  }, []);
  if (st.palette === "pastel" && !parts.pastel) parts.pastel = generateDenseCity({ palette: PASTEL, litRatio: 0.42 });
  const list = st.palette === "pastel" ? parts.pastel! : parts.classic;
  const sched = useMemo(() => buildSchedule(list), [list]);
  const film = useMemo(() => makeFilmMaterials(), []);
  const lights = useMemo(() => ({ studio: lightAt(LIGHT_T.studio), sunset: lightAt(LIGHT_T.sunset), yellow: lightAt(LIGHT_T.yellow) }), []);
  const anim = useRef({ from: lights[st.light], to: lights[st.light], k: 1, name: st.light, live: 0, L: lights[st.light], ready: false, clock: 0 });
  // speed guard: if the full look draws under 24 fps for 3 s, switch to the lighter look
  const perf = useRef({ t: 0, n: 0, warm: 0 });
  const camLocal = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const a = anim.current;
    const dt = st.manual ? st.manualDt : Math.min(rawDt, 0.05);
    if (!st.manual && st.quality === "high" && !document.hidden) {
      const pf = perf.current;
      pf.warm += rawDt;
      if (pf.warm > 1.5) {
        pf.t += Math.min(rawDt, 1); // a long gap (tab switch) counts as one slow second, not more
        pf.n += 1;
        if (pf.t >= 3) {
          if (pf.n / pf.t < 24) {
            st.quality = "low";
            st.onDowngrade?.();
          }
          pf.t = 0;
          pf.n = 0;
        }
      }
    }
    if (st.manual) st.manualDt = 0;
    a.clock += dt;
    st.clock = a.clock;
    // light
    if (a.name !== st.light) {
      a.from = a.L;
      a.to = lights[st.light];
      a.name = st.light;
      a.k = 0;
    }
    if (a.k < 1) {
      a.k = Math.min(1, a.k + dt / 1.3);
      a.L = mixLight(a.from, a.to, ease(a.k));
    } else a.L = a.to;
    if (a.L.beacon !== undefined) a.L = { ...a.L, beacon: st.light === "studio" ? 0 : a.clock % 0.9 < 0.45 ? 1 : 0.15 };
    film.update(a.L);
    // build clock
    if (st.playing) {
      st.progress = Math.min(1, st.progress + dt / (BUILD_TO - BUILD_FROM));
      if (st.progress >= 1) st.playing = false;
      st.onProgress?.(st.progress, st.playing);
    }
    a.live = st.progress >= 1 ? a.live + dt : 0;
    // turntable: inertia after a drag, slow idle turn otherwise
    if (!st.dragging) {
      const idle = st.idleSpin && a.clock - st.lastTouch > 2.5 ? 0.06 : 0;
      st.yawVel = lerp(st.yawVel, idle, 1 - Math.exp(-dt * 2.2));
      st.yaw += st.yawVel * dt;
    }
    // camera
    const narrow = size.width / size.height < 0.9;
    const cam = camera as THREE.PerspectiveCamera;
    const fov = narrow ? 50 : 33;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const el = lerp(0.1, 0.52, st.pitch);
    const r = narrow ? RADIUS * 1.08 : RADIUS;
    cam.position.set(Math.cos(el) * r * 0.7071, TARGET_Y + Math.sin(el) * r, Math.cos(el) * r * 0.7071);
    cam.lookAt(0, TARGET_Y + (narrow ? 3 : 1), 0);
    camLocal.copy(cam.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -st.yaw);
    if (!a.ready) {
      a.ready = true;
      st.onReady?.();
    }
    bump();
  }, -1);


  const a = anim.current;
  const tau = lerp(BUILD_FROM, BUILD_TO, st.progress);
  const live = a.live;
  const pose = useCallback(
    (p: Part, i: number) => {
      const s = sched[i];
      const ps = partPose(p, s, tau, camLocal);
      if (!ps) return ps;
      if (s.orbit && live > 0) {
        // the train keeps circling for as long as the visitor watches
        const ang = s.orbit * (live < 1 ? (live * live) / 2 : live - 0.5);
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        const nx = ps.x * c - ps.z * sn;
        ps.z = ps.x * sn + ps.z * c;
        ps.x = nx;
        ps.q.premultiply(_q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -ang));
      }
      if (s.crane && live > 0) {
        const ang = 0.55 * (1 - Math.cos(live * 0.35));
        const dx = ps.x - s.crane.cx;
        const dz = ps.z - s.crane.cz;
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        ps.x = s.crane.cx + dx * c + dz * sn;
        ps.z = s.crane.cz - dx * sn + dz * c;
        ps.q.premultiply(_q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ang));
      }
      return ps;
    },
    [sched, tau, live, camLocal],
  );

  const focus = RADIUS;
  return (
    <>
      <FilmStage L={a.L} plinthDrop={PLINTH.height} shadowSize={st.quality === "low" ? 2048 : 4096} />
      <group rotation={[0, st.yaw, 0]}>
        <Plinth {...PLINTH} />
        <Parts parts={list} materials={film.mats} pose={pose} frameKey={tick} />
        {tau < 4.4 ? <Intro t={tau} material={film.mats.plastic} /> : null}
      </group>
      <Post lite={st.quality === "low"} s={{ focus, range: 60, bokeh: 1.6, bloom: a.L.bloom, vignette: a.L.vignette, ao: 2.4, aoRadius: 2.2, grain: 0.03, exposure: 1 }} />
    </>
  );
};
const _q = new THREE.Quaternion();

export type CityHandle = {
  setLight: (l: LightName) => void;
  setPalette: (p: PaletteName) => void;
  setProgress: (p: number) => void;
  replay: () => void;
  pause: () => void;
  setRunning: (on: boolean) => void;
  step: (dt: number) => Promise<void>;
  destroy: () => void;
  state: CityState;
};

export type MountOptions = Partial<Pick<CityState, "light" | "palette" | "quality" | "onProgress" | "onReady" | "manual" | "idleSpin" | "progress">>;

export const supportsCity = () => {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
};

export const mount = (el: HTMLElement, opts: MountOptions = {}): CityHandle => {
  const st: CityState = {
    light: opts.light ?? "sunset",
    palette: opts.palette ?? "classic",
    progress: opts.progress ?? 1,
    playing: false,
    running: true,
    quality: opts.quality ?? "high",
    yaw: 0.35,
    yawVel: 0,
    pitch: 0.28,
    dragging: false,
    lastTouch: -10,
    onProgress: opts.onProgress,
    onReady: opts.onReady,
    manual: !!opts.manual,
    manualDt: 0,
    idleSpin: opts.idleSpin ?? true,
    clock: 0,
  };
  st.onDowngrade = () => render();
  const clockNow = () => st.clock;
  let root: Root | null = createRoot(el);
  let advance: ((t: number) => void) | null = null;
  let stamp = 0;
  const render = () =>
    root?.render(
      <Canvas
        frameloop={st.manual ? "never" : st.running ? "always" : "never"}
        dpr={st.quality === "high" ? [1, 1.5] : [1, 1.25]}
        gl={{ antialias: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: st.manual }}
        shadows={{ type: THREE.PCFShadowMap }}
        camera={{ fov: 33, near: 0.5, far: 900, position: [80, 40, 80] }}
        onCreated={(s) => {
          advance = (t: number) => s.advance(t, true);
        }}
        style={{ touchAction: "pan-y", cursor: "grab" }}
      >
        <Scene st={st} />
      </Canvas>,
    );
  render();

  // drag to turn the turntable; vertical drag tilts the camera a little
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  const down = (e: PointerEvent) => {
    st.dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = performance.now();
    st.yawVel = 0;
    el.setPointerCapture(e.pointerId);
    el.style.cursor = "grabbing";
  };
  const move = (e: PointerEvent) => {
    if (!st.dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    const k = 3.2 / Math.max(320, el.clientWidth);
    st.yaw += dx * k;
    st.pitch = Math.min(1, Math.max(0, st.pitch + (dy * 1.4) / Math.max(240, el.clientHeight)));
    st.yawVel = (dx * k) / Math.max(0.008, (now - lastT) / 1000);
    st.yawVel = Math.max(-4, Math.min(4, st.yawVel));
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = now;
  };
  const up = () => {
    if (!st.dragging) return;
    st.dragging = false;
    st.lastTouch = clockNow();
    if (performance.now() - lastT > 120) st.yawVel = 0;
    el.style.cursor = "grab";
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") st.yaw -= 0.12;
    else if (e.key === "ArrowRight") st.yaw += 0.12;
    else return;
    st.lastTouch = clockNow();
    e.preventDefault();
  };
  el.addEventListener("keydown", key);

  return {
    state: st,
    setLight: (l) => (st.light = l),
    setPalette: (p) => (st.palette = p),
    setProgress: (p) => {
      st.playing = false;
      st.progress = Math.min(1, Math.max(0, p));
      st.onProgress?.(st.progress, false);
    },
    replay: () => {
      st.progress = 0;
      st.playing = true;
    },
    pause: () => (st.playing = false),
    setRunning: (on) => {
      if (st.running === on) return;
      st.running = on;
      render();
    },
    step: async (dt) => {
      // two passes: the first computes the new state, the second draws it
      st.manualDt = dt;
      stamp += dt * 1000;
      advance?.(stamp);
      await new Promise((r) => setTimeout(r, 0));
      advance?.(stamp);
      await new Promise((r) => setTimeout(r, 0));
    },
    destroy: () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("keydown", key);
      root?.unmount();
      root = null;
    },
  };
};
