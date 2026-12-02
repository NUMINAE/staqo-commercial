import gsap from "gsap";
import * as THREE from "three";

/*
 * Camera direction as a paused GSAP timeline. Remotion seeks it to the exact
 * frame time, so every render of a frame is identical.
 */

export type CamState = {
  px: number;
  py: number;
  pz: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
  range: number; // in-focus depth
  bokeh: number;
  roll: number;
};

type Key = { at: number; dur: number; ease: string } & Partial<CamState>;

const START: CamState = { px: 2.2, py: 2.3, pz: 15.5, tx: 0, ty: 0.9, tz: 0, fov: 26, range: 3, bokeh: 4.5, roll: 0 };

const KEYS: Key[] = [
  // 1 · the first brick: slow push in
  { at: 0, dur: 1.95, ease: "power1.inOut", px: 0.9, py: 1.95, pz: 8.4, ty: 1.45, fov: 28, range: 2.4, bokeh: 4.5 },
  // 2 · bullet time: the camera keeps moving while the eight pieces hang in the air
  { at: 1.95, dur: 1.05, ease: "power2.out", px: 13, py: 6.5, pz: 18, ty: 2.6, fov: 36, range: 12, bokeh: 3.4, roll: -0.04 },
  // rise over the turntable as the streams pour in
  { at: 3.0, dur: 0.85, ease: "power2.inOut", px: 3, py: 64, pz: 10, tx: 0, ty: 0, tz: 0, fov: 38, range: 30, bokeh: 2.0, roll: 0 },
  // top-down: the grid snaps together
  { at: 3.85, dur: 1.0, ease: "none", px: -1.5, py: 58, pz: 7, roll: 0.22 },
  // dive to the street
  { at: 4.85, dur: 0.42, ease: "power1.in", px: 29, py: 22, pz: 3, tx: 0, ty: 6, tz: 0, fov: 40, range: 18, bokeh: 3.0, roll: 0 },
  { at: 5.27, dur: 0.38, ease: "power2.out", px: 27, py: 3.4, pz: 0.6, tx: 0, ty: 5, tz: 0, fov: 40, range: 12, bokeh: 4.0 },
  // down the street toward the rising tower
  { at: 5.65, dur: 0.95, ease: "power1.inOut", px: 14, py: 3.2, pz: 0.5, tx: -8, ty: 15, tz: -8, fov: 42, range: 10, bokeh: 4.4 },
  // climb out over the east side, then around
  { at: 6.6, dur: 0.65, ease: "power2.inOut", px: 34, py: 24, pz: 8, tx: -4, ty: 10, tz: -4, fov: 38, range: 22, bokeh: 3.2 },
  { at: 7.25, dur: 0.8, ease: "power2.inOut", px: 40, py: 27, pz: 42, tx: -2, ty: 10, tz: -2, fov: 36, range: 24, bokeh: 3.0 },
  // 4 · the reveal pull-back into the sunset
  { at: 8.05, dur: 2.0, ease: "power2.inOut", px: 76, py: 26, pz: 78, tx: -2, ty: 15, tz: -2, fov: 34, range: 46, bokeh: 2.2 },
  // 5 · the end frame: whole city on its turntable, low, sky above for the brand
  { at: 10.05, dur: 3.45, ease: "sine.out", px: 110, py: 52, pz: 119, tx: 0, ty: 27.5, tz: 0, fov: 33, range: 64, bokeh: 1.5 },
];

const state: CamState = { ...START };
const tl = gsap.timeline({ paused: true });
for (const k of KEYS) {
  const { at, dur, ease, ...to } = k;
  tl.to(state, { ...to, duration: dur, ease }, at);
}

const v = new THREE.Vector3();
const smoothstep = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/**
 * Taller frames than 16:9 (9:16, 4:5, 1:1): step back for the opening brick,
 * widen the vertical field so the action still fits across, and in the end
 * frame sit the city lower under the logo. `a` runs from 0 at 16:9 to 1 at
 * 9:16, so the two original films come out exactly as before.
 */
export const tallness = (aspect: number) => Math.min(1, Math.max(0, (16 / 9 - aspect) / (16 / 9 - 9 / 16)));
export const cameraAt = (t: number, aspect = 16 / 9) => {
  tl.seek(t, false);
  const s = { ...state };
  const a = tallness(aspect);
  if (a > 0) {
    const back = 1 + a * (0.35 * (1 - smoothstep(1.9, 2.6, t)) - 0.1 * smoothstep(10.0, 11.6, t));
    s.px = s.tx + (s.px - s.tx) * back;
    s.py = s.ty + (s.py - s.ty) * back;
    s.pz = s.tz + (s.pz - s.tz) * back;
    const lift = (21 * a - 42 * a * (1 - a)) * smoothstep(10.0, 11.6, t);
    s.ty += lift;
    s.py += lift * 0.35;
    // square and 4:5 only (zero at 16:9 and at 9:16): come closer in the end frame
    const closer = 1 - 0.95 * a * (1 - a) * smoothstep(10.0, 11.6, t);
    const widen = (1 + 0.75 * a) * closer;
    s.fov = (2 * Math.atan(Math.tan((s.fov * Math.PI) / 360) * widen) * 180) / Math.PI;
  }
  const focus = v.set(s.px - s.tx, s.py - s.ty, s.pz - s.tz).length();
  return { ...s, focus };
};
