import * as THREE from "three";
import { clamp01, lerp, smooth, T } from "./timing";

/*
 * One lighting state per frame. The film opens in the STAQO-yellow studio and,
 * as the city completes, the sun swings down into golden hour: long shadows,
 * warm key, cool sky fill, windows and street lamps switching on.
 */

const c = (hex: string) => new THREE.Color(hex);
const mix = (a: string, b: string, k: number) => c(a).lerp(c(b), k);

export type LightState = {
  bgTop: THREE.Color;
  bgBottom: THREE.Color;
  floor: THREE.Color;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  key: { color: THREE.Color; intensity: number; pos: THREE.Vector3 };
  fill: { color: THREE.Color; intensity: number };
  hemi: { sky: THREE.Color; ground: THREE.Color; intensity: number };
  spot: number;
  sun: { dir: THREE.Vector3; amount: number };
  env: number;
  windows: number[];
  lamps: number;
  beacon: number;
  bloom: number;
  vignette: number;
  exposure: number;
};

const SUN_DAY = new THREE.Vector3(-36, 60, 30).normalize();
const SUN_GOLD = new THREE.Vector3(-64, 10, -46).normalize();

export const lightAt = (t: number): LightState => {
  const g = smooth(T.goldenStart, T.goldenEnd, t); // golden hour amount
  const b = smooth(T.brand, T.brand + 1.4, t); // the ending sky turns STAQO yellow
  const intro = smooth(1.55, 2.45, t); // studio lights come up after the first brick
  const dir = SUN_DAY.clone().lerp(SUN_GOLD, g).normalize();
  const glowOf = (t0: number) => smooth(t0, t0 + 0.22, t);
  const sky = (day: string, gold: string, brand: string) => mix(day, gold, g).lerp(c(brand), b);
  return {
    bgTop: sky("#FFDF5C", "#4F6BAE", "#FFC93C").multiplyScalar(lerp(0.72, 1, intro)),
    bgBottom: sky("#F4C22A", "#F7BE83", "#FFE7A6").multiplyScalar(lerp(0.72, 1, intro)),
    floor: sky("#F6CC35", "#D99A66", "#F2BE3E"),
    fog: sky("#F6CB38", "#F8BD82", "#FFE29A").multiplyScalar(lerp(0.8, 1, intro)),
    fogNear: lerp(110, 150, g),
    fogFar: lerp(300, 440, g),
    key: { color: mix("#FFFFFF", "#FF9F45", g).lerp(c("#FFC274"), b * 0.6), intensity: lerp(0.9, 3.3, intro) + g * 1.5 - b * 0.4, pos: dir.clone().multiplyScalar(90) },
    fill: { color: mix("#FFE2A8", "#7F98E0", g).lerp(c("#FFE4B0"), b), intensity: lerp(0.3, 1.0, intro) - g * 0.15 + b * 0.25 },
    hemi: { sky: mix("#FFFFFF", "#9FB4E6", g).lerp(c("#FFF0C8"), b), ground: mix("#F2B92A", "#5E3E2E", g).lerp(c("#C98A2E"), b), intensity: lerp(0.18, 0.55, intro) - g * 0.15 + b * 0.2 },
    spot: 1 - smooth(1.95, 2.35, t),
    sun: { dir, amount: g * (1 - b) },
    env: lerp(0.35, 0.85, intro) - g * 0.4 + b * 0.2,
    windows: T.windows.map(glowOf),
    lamps: glowOf(T.lamps),
    beacon: t < T.blink ? 0 : (t - T.blink) % 0.9 < 0.45 ? 1 : 0.15,
    bloom: lerp(0.15, 0.85, g) - b * 0.3,
    vignette: lerp(0.55, 0.32, intro) + g * 0.14 - b * 0.1,
    exposure: 1,
  };
};

export { clamp01 };
