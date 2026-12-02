import "@fontsource/unbounded/800.css";
import "@fontsource/manrope/500.css";
import { ThreeCanvas } from "@remotion/three";
import { useMemo } from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { lightAt } from "../anim/lighting";
import { getGeometry } from "../bricks/geometry";
import { CameraRig } from "../scene/CameraRig";
import { FilmStage } from "../scene/FilmStage";
import { makeFilmMaterials } from "../scene/filmMaterials";
import { Post } from "../scene/Post";

/*
 * STAQO logo sting, 3.5 s, built to loop: the first and last frames match.
 * Three directions for review:
 *   flat  · the 2D mark snaps in on yellow, holds, lifts away
 *   stack · three real bricks drop and stack into the mark, camera drifts
 *   stud  · macro over a red brick, the logo on the studs catches the light
 */
export type StingVariant = "flat" | "stack" | "stud";
export const STING_DUR = 3.5;
const NAVY = "#14213D";
const BAR_COLORS = ["#0055BF", "#F2CD37", "#C91A09"];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** a damped drop: 0 → 1 with one small bounce, like a brick seating */
const drop = (t: number, at: number, dur = 0.32) => {
  const x = clamp01((t - at) / dur);
  if (x < 0.72) return (x / 0.72) ** 2;
  const y = (x - 0.72) / 0.28;
  return 1 - 0.06 * Math.sin(y * Math.PI);
};
const inT = (i: number) => 0.25 + i * 0.22; // bars land
const outT = (i: number) => 2.85 + i * 0.09; // bars leave

const Wordmark: React.FC<{ t: number; size: number; at: number; style?: React.CSSProperties }> = ({ t, size, at, style }) => (
  <div style={{ display: "flex", fontFamily: "Unbounded", fontWeight: 800, fontSize: size, color: NAVY, letterSpacing: -size * 0.03, lineHeight: 1, ...style }}>
    {"staqo".split("").map((ch, i) => {
      const k = smooth(at + i * 0.05, at + i * 0.05 + 0.28, t) * (1 - smooth(2.8 + i * 0.03, 3.1 + i * 0.03, t));
      return (
        <span key={i} style={{ display: "inline-block", opacity: k, transform: `translateY(${(1 - k) * size * 0.35}px)` }}>
          {ch}
        </span>
      );
    })}
  </div>
);

const Flat: React.FC<{ t: number }> = ({ t }) => {
  const { width, height } = useVideoConfig();
  const tall = height / width > 1.5;
  const s = (Math.min(width, height) / 1080) * (tall ? 1.3 : 1);
  const pulse = 1 + 0.04 * Math.sin(clamp01((t - 1.05) / 0.2) * Math.PI);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 90% at 50% 40%, #FFE07A 0%, #FFD45A 55%, #F2C23A 100%)", alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: width >= height ? "row" : "column", alignItems: "center", gap: 44 * s, transform: `scale(${pulse})` }}>
        <svg width={250 * s} height={242 * s} viewBox="0 0 124 120" style={{ overflow: "visible", filter: "drop-shadow(0 14px 20px rgba(120,70,0,0.25))" }}>
          {[4, 22, 40].map((x, i) => {
            const yIn = interpolate(drop(t, inT(i)), [0, 1], [-160, 0]);
            const yOut = -170 * smooth(outT(2 - i), outT(2 - i) + 0.35, t) ** 2;
            return <rect key={i} x={x} y={[80, 44, 8][i] + yIn + yOut} width={80} height={34} rx={14} fill={BAR_COLORS[i]} opacity={t > inT(i) - 0.05 && t < 3.45 ? 1 : 0} />;
          })}
        </svg>
        <Wordmark t={t} size={190 * s} at={0.95} />
      </div>
      <div style={{ position: "absolute", bottom: (tall ? 64 : 34) * s, left: 0, right: 0, textAlign: "center", fontFamily: "Manrope", fontWeight: 500, fontSize: (tall ? 19 : 20) * s, letterSpacing: 1.5, color: "rgba(20,33,61,0.6)" }}>
        Concept by Numinae Studio · STAQO is a fictional brand
      </div>
    </AbsoluteFill>
  );
};

/** one brick mesh with the film's plastic (logo on every stud) */
const useBrick = (key: string, color: string, base: THREE.MeshPhysicalMaterial) =>
  useMemo(() => {
    const mat = base.clone();
    mat.onBeforeCompile = base.onBeforeCompile;
    mat.color.set(color);
    const m = new THREE.Mesh(getGeometry(key), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }, [key, color, base]);

const Bricks3D: React.FC<{ t: number; variant: "stack" | "stud" }> = ({ t, variant }) => {
  const { width, height } = useVideoConfig();
  const film = useMemo(() => makeFilmMaterials(), []);
  const base = film.mats.plastic as THREE.MeshPhysicalMaterial;
  const blue = useBrick("brick:4:2", BAR_COLORS[0], base);
  const yellow = useBrick("brick:4:2", BAR_COLORS[1], base);
  const red = useBrick("brick:4:2", BAR_COLORS[2], base);
  const L = lightAt(variant === "stack" ? 13.4 : 6.0);
  film.update(L);
  const aspect = width / height;
  const tall = aspect < 1;

  // camera: a slow drift that returns to where it started, so the loop is clean
  const ph = (t / STING_DUR) * Math.PI * 2;
  let cam: { p: [number, number, number]; look: [number, number, number]; fov: number; focus: number };
  if (variant === "stack") {
    const ang = -0.62 + 0.16 * Math.sin(ph);
    const r = tall ? 22 : 17.5;
    cam = { p: [Math.sin(ang) * r, 5.4 + 0.4 * Math.cos(ph), Math.cos(ang) * r], look: [0.7, tall ? -0.4 : 0.9, 0], fov: tall ? 34 : 30, focus: r };
  } else {
    const ang = -0.95 + 0.22 * Math.sin(ph);
    const r = 4.2;
    cam = { p: [Math.sin(ang) * r, 3.1 + 0.15 * Math.cos(ph), Math.cos(ang) * r], look: [0.2, 1.25, 0], fov: tall ? 40 : 30, focus: r };
  }

  const bricks = variant === "stack" ? [blue, yellow, red] : [red];
  return (
    <ThreeCanvas
      width={width}
      height={height}
      gl={{ antialias: false, preserveDrawingBuffer: true, stencil: false }}
      shadows={{ type: THREE.PCFShadowMap }}
      camera={{ fov: cam.fov, near: 0.1, far: 900, position: cam.p }}
    >
      <FilmStage L={L} plinthDrop={0} />
      <CameraRig shot={{ pos: cam.p, target: cam.look, fov: cam.fov, roll: 0 }} />
      {bricks.map((m, i) => {
        if (variant === "stud") return <primitive key={i} object={m} position={[0, 0, 0]} />;
        const yIn = (1 - drop(t, inT(i), 0.36)) * 9;
        const yOut = 12 * smooth(outT(2 - i), outT(2 - i) + 0.4, t) ** 2;
        const visible = t > inT(i) - 0.2 && t < 3.45;
        return <primitive key={i} object={m} position={[(i - 1) * 1, i * 1.2 + yIn + yOut, 0]} visible={visible} />;
      })}
      <Post s={{ focus: cam.focus, range: variant === "stud" ? 1.6 : 8, bokeh: variant === "stud" ? 5 : 2.2, bloom: L.bloom, vignette: L.vignette, ao: 1.2, aoRadius: 0.5, grain: 0.03, exposure: L.exposure }} />
    </ThreeCanvas>
  );
};

export const Sting: React.FC<{ variant: StingVariant; t: number }> = ({ variant, t }) => {
  const { width, height } = useVideoConfig();
  const s = Math.min(width, height) / 1080;
  if (variant === "flat") return <Flat t={t} />;
  return (
    <AbsoluteFill>
      <Bricks3D t={t} variant={variant} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: variant === "stack" ? "flex-end" : "flex-start", paddingBottom: 110 * s, paddingTop: 90 * s }}>
        <Wordmark t={t} size={(variant === "stack" ? 120 : 150) * s} at={variant === "stack" ? 1.05 : 0.6} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** the logo sting as a video: 3.5 s at 60 fps, first and last frames match */
export const StingFilm: React.FC<{ variant?: StingVariant }> = ({ variant = "flat" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Sting variant={variant} t={frame / fps} />
      <Audio src={staticFile("audio/sting.wav")} />
    </AbsoluteFill>
  );
};
