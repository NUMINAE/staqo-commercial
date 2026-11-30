import { COLORS, PLATE_H } from "../bricks/constants";
import type { CityStyle, Mat, Part } from "./types";

/*
 * Brick-by-brick city builder. Coordinates are stud cells: a part covering
 * cells x0..x0+w-1 is centred at x0 + w/2. Heights are counted in plates above
 * the baseplate surface.
 */

export const BASE_TOP = 0.16;
export const yOf = (plates: number) => BASE_TOP + plates * PLATE_H;

// deterministic PRNG
export const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export class Builder {
  parts: Part[] = [];
  group = "misc";
  seq = 0;
  setGroup(g: string) {
    this.group = g;
    this.seq = 0;
  }
  add(k: string, c: string, x: number, plates: number, z: number, opts: { m?: Mat; r?: number; tag?: string; y?: number } = {}) {
    this.parts.push({
      k,
      c,
      m: opts.m ?? "plastic",
      x,
      y: opts.y ?? yOf(plates),
      z,
      r: opts.r ?? 0,
      group: this.group,
      seq: this.seq++,
      tag: opts.tag,
    });
  }
  /** rectangular block part covering cells (x0,z0) w x d */
  block(kind: "brick" | "plate" | "tile", x0: number, z0: number, w: number, d: number, plates: number, c: string, m: Mat = "plastic", tag?: string) {
    this.add(`${kind}:${w}:${d}`, c, x0 + w / 2, plates, z0 + d / 2, { m, tag });
  }
}

// split a run into realistic brick lengths, staggered by parity
const splitRun = (L: number, parity: number): number[] => {
  const out: number[] = [];
  let left = L;
  if (parity % 2 === 1 && L > 3) {
    out.push(2);
    left -= 2;
  }
  while (left > 0) {
    const n = left >= 6 && left !== 7 ? 4 : left === 5 ? 3 : left === 7 ? 4 : Math.min(left, 4);
    out.push(n);
    left -= n;
  }
  return out;
};

export type WallCell = "solid" | "glass" | "door";

/**
 * Perimeter walls of one brick layer with interlocking corners. pattern(i, L)
 * decides solid vs glass for position i along a run of length L.
 */
export const wallLayer = (
  b: Builder,
  x0: number,
  z0: number,
  w: number,
  d: number,
  plates: number,
  layer: number,
  color: string,
  glassColor: string,
  pattern: (i: number, L: number, side: number) => WallCell,
  glassMat: Mat = "trans",
) => {
  const even = layer % 2 === 0;
  // runs: [startX, startZ, length, alongX, side]
  const runs: [number, number, number, boolean, number][] = even
    ? [
        [x0, z0, w, true, 0],
        [x0, z0 + d - 1, w, true, 1],
        [x0, z0 + 1, d - 2, false, 2],
        [x0 + w - 1, z0 + 1, d - 2, false, 3],
      ]
    : [
        [x0, z0, d, false, 2],
        [x0 + w - 1, z0, d, false, 3],
        [x0 + 1, z0, w - 2, true, 0],
        [x0 + 1, z0 + d - 1, w - 2, true, 1],
      ];
  for (const [sx, sz, L, alongX, side] of runs) {
    if (L <= 0) continue;
    // group consecutive cells of the same type, then split into bricks
    const full = alongX ? w : d;
    const offset = alongX ? sx - x0 : sz - z0;
    let i = 0;
    while (i < L) {
      const type = pattern(i + offset, full, side);
      let j = i;
      while (j < L && pattern(j + offset, full, side) === type) j++;
      const segLen = j - i;
      let p = i;
      for (const n of splitRun(segLen, layer + side)) {
        const cx = alongX ? sx + p : sx;
        const cz = alongX ? sz : sz + p;
        const ww = alongX ? n : 1;
        const dd = alongX ? 1 : n;
        if (type === "solid") b.block("brick", cx, cz, ww, dd, plates, color);
        else if (type === "door") b.block("brick", cx, cz, ww, dd, plates, COLORS.brown, "plastic", "door");
        else b.block("brick", cx, cz, ww, dd, plates, glassColor, glassMat, "window");
        p += n;
      }
      i = j;
    }
  }
};

/** Fill a w x d rectangle with plates (largest-first tiling). */
export const plateFill = (b: Builder, kind: "plate" | "tile", x0: number, z0: number, w: number, d: number, plates: number, c: string, max = 6) => {
  for (let x = 0; x < w; x += max)
    for (let z = 0; z < d; z += max) b.block(kind, x0 + x, z0 + z, Math.min(max, w - x), Math.min(max, d - z), plates, c);
};

// ---------------------------------------------------------------- structures

export const tower = (
  b: Builder,
  name: string,
  x0: number,
  z0: number,
  w: number,
  d: number,
  floors: number,
  palette: { wall: string; accent: string; glass: string; roof: string },
  style: CityStyle,
  lit: (r: () => number) => Mat,
  seed: number,
) => {
  const r = rng(seed);
  b.setGroup(name);
  let pl = 0;
  // plinth / ground floor
  plateFill(b, "plate", x0, z0, w, d, pl, palette.accent);
  pl += 1;
  for (let f = 0; f < floors; f++) {
    for (let l = 0; l < 2; l++) {
      const layer = f * 2 + l;
      const isGlass = style === "modern" ? l === 0 || f % 3 !== 0 : l === 0;
      const pattern = (i: number, L: number): WallCell => {
        if (!isGlass) return "solid";
        if (i === 0 || i === L - 1) return "solid";
        if (style === "modern") return "glass";
        return i % 3 === 0 ? "solid" : "glass";
      };
      wallLayer(b, x0, z0, w, d, pl, layer, layer % 4 === 3 && style === "classic" ? palette.accent : palette.wall, palette.glass, pattern, lit(r));
      pl += 3;
    }
    if (style === "modern" && f % 3 === 2) {
      // floor band
      plateFill(b, "plate", x0, z0, w, d, pl, palette.accent);
      pl += 1;
    }
  }
  b.add(`core:${w - 2}:${d - 2}:${pl - 1}`, COLORS.interior, x0 + w / 2, 1, z0 + d / 2, { tag: "core" });
  // roof
  plateFill(b, "plate", x0, z0, w, d, pl, palette.roof);
  pl += 1;
  if (w >= 4 && d >= 4) {
    b.block("brick", x0 + 1, z0 + 1, 2, 2, pl, COLORS.lightGray);
    b.block("plate", x0 + w - 3, z0 + d - 3, 2, 2, pl, COLORS.darkGray);
    b.add("round:1:3", COLORS.lightGray, x0 + w - 1.5, pl, z0 + 1.5);
  }
  return pl;
};

export const skyscraper = (b: Builder, x0: number, z0: number, style: CityStyle, lit: (r: () => number) => Mat) => {
  const r = rng(77);
  b.setGroup("skyscraper");
  const w = 6;
  const d = 6;
  let pl = 0;
  const wall = style === "modern" ? COLORS.white : COLORS.tan;
  const accent = style === "modern" ? COLORS.blue : COLORS.red;
  const glass = style === "modern" ? COLORS.transBlue : COLORS.transClear;
  plateFill(b, "plate", x0 - 1, z0 - 1, w + 2, d + 2, pl, COLORS.lightGray, 8);
  pl += 1;
  const sections = [
    { x: x0, z: z0, w: 6, d: 6, layers: 14 },
    { x: x0 + 1, z: z0 + 1, w: 4, d: 4, layers: 8 },
    { x: x0 + 2, z: z0 + 2, w: 2, d: 2, layers: 3 },
  ];
  for (const s of sections) {
    if (s.w >= 4) b.add(`core:${s.w - 2}:${s.d - 2}:${s.layers * 3}`, COLORS.interior, s.x + s.w / 2, pl, s.z + s.d / 2, { tag: "core" });
    for (let l = 0; l < s.layers; l++) {
      const glassRow = style === "modern" ? l % 4 !== 3 : l % 2 === 0;
      const pattern = (i: number, L: number): WallCell => {
        if (!glassRow || s.w < 4) return "solid";
        if (i === 0 || i === L - 1) return "solid";
        if (style === "classic" && i % 2 === 0) return "solid";
        return "glass";
      };
      wallLayer(b, s.x, s.z, s.w, s.d, pl, l, l % 4 === 3 ? accent : wall, glass, pattern, lit(r));
      pl += 3;
    }
    plateFill(b, "plate", s.x, s.z, s.w, s.d, pl, accent);
    pl += 1;
  }
  // spire: the hero brick lands on top at the very end (tag "hero")
  b.add("round:1:3", COLORS.lightGray, x0 + 3, pl, z0 + 3, { tag: "spire" });
  b.add("round:1:3", COLORS.lightGray, x0 + 3, pl + 3, z0 + 3, { tag: "spire" });
  b.add("round:1:1", COLORS.red, x0 + 3, pl + 6, z0 + 3, { m: "glow", tag: "beacon" });
  return pl;
};

export const house = (
  b: Builder,
  name: string,
  x0: number,
  z0: number,
  w: number,
  d: number,
  wall: string,
  roof: string,
  lit: (r: () => number) => Mat,
  seed: number,
  facing: 1 | -1 = -1,
) => {
  const r = rng(seed);
  b.setGroup(name);
  let pl = 0;
  plateFill(b, "plate", x0, z0, w, d, pl, COLORS.lightGray);
  pl += 1;
  const doorX = Math.floor(w / 2) - 1;
  for (let l = 0; l < 4; l++) {
    const pattern = (i: number, L: number, side: number): WallCell => {
      if (l < 3 && side === (facing === -1 ? 0 : 1) && (i === doorX || i === doorX + 1)) return "door";
      if (l === 1 || l === 2) {
        if (i === 0 || i === L - 1) return "solid";
        if (side <= 1 && L >= 5 && (i === 1 || i === L - 2)) return "glass";
        if (side >= 2 && L >= 4 && i === Math.floor(L / 2)) return "glass";
      }
      return "solid";
    };
    wallLayer(b, x0, z0, w, d, pl, l, l === 3 ? COLORS.white : wall, COLORS.transClear, pattern, lit(r));
    if (l === 0) b.add(`core:${w - 2}:${d - 2}:12`, COLORS.interior, x0 + w / 2, pl, z0 + d / 2, { tag: "core" });
    pl += 3;
  }
  // gable roof of 45-degree slopes stepping in, ridge along x
  const layers = Math.max(1, (d - 2) / 2);
  for (let j = 0; j < layers; j++) {
    for (let x = 0; x < w; x += 2) {
      const sw = Math.min(2, w - x);
      b.add(`slope:${sw}`, roof, x0 + x + sw / 2, pl, z0 + j + 1, { r: 0 });
      b.add(`slope:${sw}`, roof, x0 + x + sw / 2, pl, z0 + d - 1 - j, { r: Math.PI });
    }
    const fz0 = z0 + j + 2;
    const fz1 = z0 + d - 3 - j;
    if (fz1 >= fz0) for (let x = 0; x < w; x += 4) b.block("brick", x0 + x, fz0, Math.min(4, w - x), fz1 - fz0 + 1, pl, roof);
    pl += 3;
  }
  // ridge tiles + chimney
  b.block("tile", x0, z0 + d / 2 - 1, Math.min(4, w), 2, pl - 0.001, roof);
  if (w > 4) b.block("tile", x0 + 4, z0 + d / 2 - 1, w - 4, 2, pl - 0.001, roof);
  return pl;
};

export const tree = (
  b: Builder,
  name: string,
  x: number,
  z: number,
  kind: "round" | "pine",
  seed: number,
  pal: { tree: string[]; pine: string; trunk: string } = { tree: [COLORS.green, COLORS.lime], pine: COLORS.darkGreen, trunk: COLORS.brown },
) => {
  const r = rng(seed);
  b.setGroup(name);
  const cx = x + 0.5;
  const cz = z + 0.5;
  b.add("round:1:3", pal.trunk, cx, 0, cz);
  if (kind === "round") {
    const g = pal.tree[Math.floor(r() * pal.tree.length)];
    b.add("round:1:3", pal.trunk, cx, 3, cz);
    b.add("round:3:1", g, cx, 6, cz);
    b.add("round:3:3", g, cx, 7, cz);
    b.add("round:2:3", g, cx, 10, cz);
    b.add("round:1:1", g, cx, 13, cz);
  } else {
    b.add("round:4:1", pal.pine, cx, 3, cz);
    b.add("round:3:1", pal.pine, cx, 4, cz);
    b.add("round:3:1", pal.pine, cx, 5.5, cz);
    b.add("round:2:1", pal.pine, cx, 6.5, cz);
    b.add("cone:2:3", pal.pine, cx, 7.5, cz);
    b.add("cone:1:3", pal.pine, cx, 10.5, cz);
  }
};

export const lamp = (b: Builder, name: string, x: number, z: number, plates: number) => {
  b.setGroup(name);
  const cx = x + 0.5;
  const cz = z + 0.5;
  b.add("round:1:1", COLORS.darkGray, cx, plates, cz);
  b.add("bar:9", COLORS.black, cx, plates + 1, cz, { tag: "pole" });
  b.add("round:1:1:n", COLORS.black, cx, plates + 10, cz);
  b.add("round:1:1:n", COLORS.transYellow, cx, plates + 9.2, cz, { m: "glow", tag: "lamp" });
};

/** Small car, long axis along x (dir) or z. */
export const car = (b: Builder, name: string, x: number, z: number, alongX: boolean, color: string, kind: "car" | "bus" = "car", roadY = yOf(1)) => {
  b.setGroup(name);
  const len = kind === "bus" ? 8 : 4;
  const W = alongX ? len : 2;
  const D = alongX ? 2 : len;
  const cx = x + W / 2;
  const cz = z + D / 2;
  const axles = kind === "bus" ? [-2.6, 2.6] : [-1.1, 1.1];
  for (const a of axles)
    for (const s of [-1, 1]) {
      const wx = alongX ? cx + a : cx + s * 1.02;
      const wz = alongX ? cz + s * 1.02 : cz + a;
      b.add("wheel", COLORS.black, wx, 0, wz, { y: roadY, r: alongX ? Math.PI / 2 : 0, tag: name });
      b.add("hub", COLORS.lightGray, wx, 0, wz, { y: roadY, r: alongX ? Math.PI / 2 : 0, tag: name });
    }
  const base = roadY + 0.44;
  const k = (w: number, d: number) => (alongX ? `${w}:${d}` : `${d}:${w}`);
  b.add(`plate:${k(len, 2)}`, COLORS.black, cx, 0, cz, { y: base, tag: name });
  if (kind === "car") {
    b.add(`brick:${k(4, 2)}`, color, cx, 0, cz, { y: base + 0.4, tag: name });
    const off = 0.5;
    const ox = alongX ? cx - off : cx;
    const oz = alongX ? cz : cz - off;
    b.add(`brick:${k(1, 2)}`, COLORS.transClear, alongX ? ox + 0.5 : ox, 0, alongX ? oz : oz + 0.5, { y: base + 1.6, m: "trans", tag: name });
    b.add(`brick:${k(1, 2)}`, color, alongX ? ox - 0.5 : ox, 0, alongX ? oz : oz - 0.5, { y: base + 1.6, tag: name });
    b.add(`tile:${k(2, 2)}`, color, ox, 0, oz, { y: base + 2.8, tag: name });
  } else {
    b.add(`brick:${k(8, 2)}`, color, cx, 0, cz, { y: base + 0.4, tag: name });
    b.add(`brick:${k(8, 2)}`, COLORS.transClear, cx, 0, cz, { y: base + 1.6, m: "trans", tag: name });
    b.add(`tile:${k(8, 2)}`, COLORS.white, cx, 0, cz, { y: base + 2.8, tag: name });
  }
};

export const yOfPlates = yOf;
