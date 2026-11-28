import type { CamShot } from "./CameraRig";

export type Panel = { pos: [number, number, number]; size: [number, number]; color: string; intensity: number };

export type LookConfig = {
  id: string;
  palette: "classic" | "pastel";
  litRatio: number;
  glow: number; // emissive strength of lit windows / lamps
  bgTop: string;
  bgBottom: string;
  floor: string;
  floorRough: number;
  fog: string;
  fogNear: number;
  fogFar: number;
  env: { base: string; panels: Panel[]; intensity: number };
  key: { color: string; intensity: number; pos: [number, number, number]; radius: number; size: number };
  fill: { color: string; intensity: number; pos: [number, number, number] };
  hemi: { sky: string; ground: string; intensity: number };
  plinth?: { radius: number; height: number; top: string; side: string };
  post: { bloom: number; vignette: number; ao: number; aoRadius: number; grain: number; exposure: number };
  shot: CamShot & { focus: number; range: number; bokeh: number };
};

export const LOOKS: Record<string, LookConfig> = {
  // dark product-film studio, low camera between the buildings
  macro: {
    id: "macro",
    palette: "classic",
    litRatio: 0.3,
    glow: 0.72,
    bgTop: "#07080C",
    bgBottom: "#1D2029",
    floor: "#15171D",
    floorRough: 0.55,
    fog: "#11131A",
    fogNear: 60,
    fogFar: 160,
    env: {
      base: "#0B0C10",
      intensity: 0.9,
      panels: [
        { pos: [-30, 18, 10], size: [14, 30], color: "#FFE7CC", intensity: 6 },
        { pos: [30, 22, -20], size: [8, 34], color: "#9DB8FF", intensity: 7 },
        { pos: [0, 40, 0], size: [30, 30], color: "#FFFFFF", intensity: 1.5 },
      ],
    },
    key: { color: "#FFD9AE", intensity: 3.4, pos: [-40, 34, 26], radius: 5, size: 34 },
    fill: { color: "#6C8CFF", intensity: 2.2, pos: [40, 26, -46] },
    hemi: { sky: "#3A4466", ground: "#100E10", intensity: 0.35 },
    post: { bloom: 1.2, vignette: 0.62, ao: 3.2, aoRadius: 2.2, grain: 0.05, exposure: 1.0 },
    shot: { pos: [44, 5.5, 0.5], target: [-8, 19, -8], fov: 33, focus: 50, range: 18, bokeh: 4.0 },
  },
  // the STAQO set: saturated brand yellow, city on a turntable plinth
  brand: {
    id: "brand",
    palette: "classic",
    litRatio: 0,
    glow: 0,
    bgTop: "#FFDF5C",
    bgBottom: "#F4C22A",
    floor: "#F6CC35",
    floorRough: 0.8,
    fog: "#F6CB38",
    fogNear: 110,
    fogFar: 260,
    env: {
      base: "#FFF1C2",
      intensity: 0.85,
      panels: [
        { pos: [-30, 40, 30], size: [30, 30], color: "#FFFFFF", intensity: 4 },
        { pos: [40, 20, -10], size: [10, 30], color: "#FFFFFF", intensity: 3 },
      ],
    },
    key: { color: "#FFFFFF", intensity: 3.3, pos: [-36, 60, 30], radius: 3, size: 36 },
    fill: { color: "#FFE2A8", intensity: 1.0, pos: [40, 20, -30] },
    hemi: { sky: "#FFFFFF", ground: "#F2B92A", intensity: 0.55 },
    plinth: { radius: 31, height: 2.4, top: "#FFFFFF", side: "#C91A09" },
    post: { bloom: 0.15, vignette: 0.3, ao: 2.6, aoRadius: 2.4, grain: 0.03, exposure: 1.0 },
    shot: { pos: [68, 56, 72], target: [-1, 15, -1], fov: 36, focus: 104, range: 46, bokeh: 2.2 },
  },
  // high-end toy photography: pastel bricks, warm sand set, big soft window
  pastel: {
    id: "pastel",
    palette: "pastel",
    litRatio: 0,
    glow: 0,
    bgTop: "#F4ECE2",
    bgBottom: "#E7D8C6",
    floor: "#EADCCB",
    floorRough: 0.9,
    fog: "#ECE0D1",
    fogNear: 80,
    fogFar: 220,
    env: {
      base: "#F2E8DC",
      intensity: 1.0,
      panels: [{ pos: [-40, 20, 10], size: [30, 30], color: "#FFFFFF", intensity: 5 }],
    },
    key: { color: "#FFF3E2", intensity: 2.6, pos: [-50, 40, 20], radius: 12, size: 36 },
    fill: { color: "#FFE9F0", intensity: 0.9, pos: [40, 30, 40] },
    hemi: { sky: "#FFFFFF", ground: "#E3D2BE", intensity: 0.8 },
    post: { bloom: 0.1, vignette: 0.28, ao: 2.4, aoRadius: 2.6, grain: 0.035, exposure: 1.05 },
    shot: { pos: [54, 22, 62], target: [-3, 18, -3], fov: 38, focus: 78, range: 26, bokeh: 3.0 },
  },
  // the miniature outdoors at sunset: low backlight, long shadows, haze
  golden: {
    id: "golden",
    palette: "classic",
    litRatio: 0.2,
    glow: 0.7,
    bgTop: "#5C7DB8",
    bgBottom: "#F7C58E",
    floor: "#C9A585",
    floorRough: 0.85,
    fog: "#F4C391",
    fogNear: 80,
    fogFar: 230,
    env: {
      base: "#C9B8B0",
      intensity: 0.8,
      panels: [
        { pos: [60, 10, -50], size: [30, 14], color: "#FFB46A", intensity: 8 },
        { pos: [0, 50, 0], size: [60, 60], color: "#8FB0E8", intensity: 1.2 },
      ],
    },
    key: { color: "#FFB35E", intensity: 4.2, pos: [62, 15, -48], radius: 2, size: 50 },
    fill: { color: "#8FA8E6", intensity: 1.0, pos: [-40, 40, 40] },
    hemi: { sky: "#9DB6E8", ground: "#7A5A44", intensity: 0.55 },
    post: { bloom: 0.7, vignette: 0.45, ao: 2.8, aoRadius: 2.2, grain: 0.04, exposure: 1.0 },
    shot: { pos: [-56, 15, 50], target: [-4, 18, -4], fov: 36, focus: 70, range: 30, bokeh: 3.0 },
  },
};
