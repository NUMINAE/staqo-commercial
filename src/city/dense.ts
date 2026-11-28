import { COLORS } from "../lego/constants";
import { Builder, car, house, plateFill, rng, tree, wallLayer, type WallCell } from "./builder";
import type { Palette } from "./palettes";
import type { Mat, Part } from "./types";

/*
 * Dense 40 x 40 stud city. Cells run -20..19. Roads cross at x,z = -2..1,
 * sidewalks at -3 and 2. Blocks are cut into 4-8 stud lots (binary space
 * partition) and every lot gets a building, so the streets read as a real,
 * packed downtown rather than models on a table.
 */

type Rect = { x0: number; z0: number; w: number; d: number };
type Lot = Rect & { street: number[] };
// sides: 0 = -z, 1 = +z, 2 = -x, 3 = +x

const bsp = (r: Rect, rand: () => number, min = 4, max = 8): Rect[] => {
  if (r.w <= max && r.d <= max) return [r];
  const splitX = r.w > max && (r.w >= r.d || r.d <= max);
  if (splitX) {
    const s = min + Math.floor(rand() * (r.w - 2 * min + 1));
    return [...bsp({ ...r, w: s }, rand, min, max), ...bsp({ ...r, x0: r.x0 + s, w: r.w - s }, rand, min, max)];
  }
  const s = min + Math.floor(rand() * (r.d - 2 * min + 1));
  return [...bsp({ ...r, d: s }, rand, min, max), ...bsp({ ...r, z0: r.z0 + s, d: r.d - s }, rand, min, max)];
};

const lotsOf = (block: Rect, rects: Rect[]): Lot[] =>
  rects.map((r) => {
    const street: number[] = [];
    if (r.z0 === block.z0) street.push(0);
    if (r.z0 + r.d === block.z0 + block.d) street.push(1);
    if (r.x0 === block.x0) street.push(2);
    if (r.x0 + r.w === block.x0 + block.w) street.push(3);
    return { ...r, street };
  });

const pick = <T,>(arr: T[], rand: () => number) => arr[Math.floor(rand() * arr.length) % arr.length];

// --------------------------------------------------------------- details

const roofDetails = (b: Builder, r: Rect, pl: number, rand: () => number, pal: Palette, glowSome: boolean) => {
  const { x0, z0, w, d } = r;
  if (w < 4 || d < 4) return;
  const pool = ["tank", "ac", "garden", "solar", "ac"];
  const opts = pool.sort(() => rand() - 0.5).slice(0, 1 + Math.floor(rand() * 2));
  if (rand() < 0.14) opts.push("antenna");
  const corners = [
    [x0 + 1, z0 + 1],
    [x0 + w - 3, z0 + d - 3],
    [x0 + w - 3, z0 + 1],
    [x0 + 1, z0 + d - 3],
  ];
  opts.forEach((o, i) => {
    const [cx, cz] = corners[i];
    if (o === "tank") {
      b.add("round:2:1", COLORS.darkGray, cx + 1, pl, cz + 1);
      b.add("round:2:3", pick(["#B98B5E", COLORS.lightGray, COLORS.white], rand), cx + 1, pl + 1, cz + 1);
      b.add("round:2:1", "#6E5238", cx + 1, pl + 4, cz + 1);
    } else if (o === "ac") {
      b.block("brick", cx, cz, 2, 2, pl, COLORS.lightGray);
      b.block("tile", cx, cz, 2, 2, pl + 3, COLORS.darkGray);
    } else if (o === "antenna") {
      b.add("round:1:1", COLORS.darkGray, cx + 0.5, pl, cz + 0.5);
      b.add("bar:14", COLORS.lightGray, cx + 0.5, pl + 1, cz + 0.5);
      b.add("round:1:1:n", COLORS.red, cx + 0.5, pl + 15, cz + 0.5, { m: glowSome ? "beacon" : "plastic", tag: "beacon" });
    } else if (o === "garden") {
      b.block("plate", cx, cz, 2, 2, pl, COLORS.brown);
      b.add("round:1:1", pick(pal.tree, rand), cx + 0.5, pl + 1, cz + 0.5);
      b.add("round:1:3", pick(pal.tree, rand), cx + 1.5, pl + 1, cz + 1.5);
      b.add("round:1:1", pick(pal.flowers, rand), cx + 1.5, pl + 1, cz + 0.5);
    } else {
      b.block("tile", cx, cz, 2, 2, pl, "#1E3A5F");
    }
  });
};

const awning = (b: Builder, r: Rect, side: number, pl: number, color: string) => {
  const { x0, z0, w, d } = r;
  const along = side <= 1;
  const L = (along ? w : d) - 2;
  for (let i = 0; i < L; i++) {
    const c = i % 2 === 0 ? color : COLORS.white;
    if (side === 0) b.block("plate", x0 + 1 + i, z0 - 1, 1, 1, pl, c);
    if (side === 1) b.block("plate", x0 + 1 + i, z0 + d, 1, 1, pl, c);
    if (side === 2) b.block("plate", x0 - 1, z0 + 1 + i, 1, 1, pl, c);
    if (side === 3) b.block("plate", x0 + w, z0 + 1 + i, 1, 1, pl, c);
  }
};

type Kind = "office" | "brick";

const building = (
  b: Builder,
  name: string,
  lot: Lot,
  kind: Kind,
  H: number,
  pal: Palette,
  seed: number,
  litRatio: number,
  opts: { incomplete?: boolean } = {},
) => {
  const rand = rng(seed);
  const { x0, z0, w, d, street } = lot;
  const wave = waveOf(x0 + w / 2, z0 + d / 2);
  const lit = (): Mat => (rand() < litRatio ? `glow${wave}` : "trans");
  const wall = pick(kind === "office" ? pal.offices : pal.walls, rand);
  let accent = pick(pal.accents, rand);
  if (accent === wall) accent = pal.accents[(pal.accents.indexOf(accent) + 1) % pal.accents.length];
  const glass = rand() > 0.5 ? pal.glass : pal.glassAlt;
  const mullion = rand() > 0.5;
  const band = rand() > 0.4;
  b.setGroup(name);
  let pl = 0;
  plateFill(b, "plate", x0, z0, w, d, pl, accent);
  pl += 1;
  b.add(`core:${w - 2}:${d - 2}:${H * 3}`, COLORS.interior, x0 + w / 2, pl, z0 + d / 2, { tag: "core" });
  const shopLit = lit();
  for (let l = 0; l < H; l++) {
    const rowMat = lit();
    let pattern: (i: number, L: number, side: number) => WallCell;
    let color = wall;
    if (kind === "office") {
      const solidRow = l % 3 === 2;
      if (solidRow && band) color = accent;
      pattern = (i, L) => (i === 0 || i === L - 1 || solidRow || (mullion && i % 3 === 0) ? "solid" : "glass");
    } else {
      if (l === 0)
        pattern = (i, L, side) =>
          i === 0 || i === L - 1 ? "solid" : street.includes(side) ? (i === Math.floor(L / 2) ? "door" : "glass") : "solid";
      else if (l === 1) {
        color = accent;
        pattern = () => "solid";
      } else pattern = (i, L) => ((l - 2) % 3 === 0 || i === 0 || i === L - 1 || i % 3 === 0 ? "solid" : "glass");
    }
    if (opts.incomplete && l === H - 1) {
      // half-built top course
      const keep = (i: number) => i < 3;
      const base = pattern;
      pattern = (i, L, s) => (keep(i) ? base(i, L, s) : "solid");
      wallLayer(b, x0, z0, w, Math.min(d, 2), pl, l, color, glass, pattern, rowMat);
      pl += 3;
      break;
    }
    wallLayer(b, x0, z0, w, d, pl, l, color, glass, pattern, l === 0 ? shopLit : rowMat);
    if (kind === "brick" && l === 1) for (const s of street) awning(b, lot, s, pl, pick(pal.awnings, rand));
    pl += 3;
  }
  if (opts.incomplete) return pl;
  plateFill(b, "plate", x0, z0, w, d, pl, kind === "office" ? accent : pick(pal.roofs, rand));
  pl += 1;
  const crown = rand();
  // art-deco stepped crown with a needle
  if (kind === "office" && H >= 10 && w >= 5 && d >= 5 && crown < 0.4) {
    for (let k = 1; k <= 2; k++) {
      const r = { x0: x0 + k, z0: z0 + k, w: w - 2 * k, d: d - 2 * k };
      if (r.w < 2 || r.d < 2) break;
      wallLayer(b, r.x0, r.z0, r.w, r.d, pl, k, k === 1 ? accent : wall, glass, () => "solid", "trans");
      pl += 3;
      plateFill(b, "plate", r.x0, r.z0, r.w, r.d, pl, accent);
      pl += 1;
    }
    b.add("round:1:3", accent, x0 + w / 2, pl, z0 + d / 2);
    b.add("bar:8", COLORS.lightGray, x0 + w / 2, pl + 3, z0 + d / 2);
    return pl;
  }
  // office crown: a set-back top
  if (kind === "office" && H >= 12 && w >= 5 && d >= 5) {
    const inner = { x0: x0 + 1, z0: z0 + 1, w: w - 2, d: d - 2 };
    for (let l = 0; l < 3; l++) {
      wallLayer(b, inner.x0, inner.z0, inner.w, inner.d, pl, l, l === 2 ? accent : wall, glass, (i, L) => (i === 0 || i === L - 1 || l === 2 ? "solid" : "glass"), lit());
      pl += 3;
    }
    plateFill(b, "plate", inner.x0, inner.z0, inner.w, inner.d, pl, accent);
    pl += 1;
    roofDetails(b, { ...inner, w: Math.max(inner.w, 4), d: Math.max(inner.d, 4) }, pl, rand, pal, litRatio > 0);
  } else roofDetails(b, lot, pl, rand, pal, litRatio > 0);
  return pl;
};

/** window switch-on wave (0-7) for a structure, rippling out from the hero tower */
const waveOf = (cx: number, cz: number) => Math.min(7, Math.floor((Math.hypot(cx + 7, cz + 7) / 37) * 8));

// ----------------------------------------------------------- hero tower

const heroTower = (b: Builder, x0: number, z0: number, pal: Palette, litRatio: number) => {
  const rand = rng(77);
  b.setGroup("skyscraper");
  const wall = pal.name === "classic" ? COLORS.white : "#F7F4EE";
  const accent = pal.name === "classic" ? COLORS.blue : "#9F8AD1";
  const glass = pal.glass;
  let pl = 0;
  plateFill(b, "plate", x0 - 1, z0 - 1, 8, 8, pl, pal.walk, 8);
  pl += 1;
  let layerNo = 0;
  const sections = [
    { x: x0, z: z0, w: 6, d: 6, layers: 18 },
    { x: x0 + 1, z: z0 + 1, w: 4, d: 4, layers: 10 },
    { x: x0 + 2, z: z0 + 2, w: 2, d: 2, layers: 4 },
  ];
  for (const s of sections) {
    if (s.w >= 4) b.add(`core:${s.w - 2}:${s.d - 2}:${s.layers * 3}`, COLORS.interior, s.x + s.w / 2, pl, s.z + s.d / 2, { tag: "core" });
    for (let l = 0; l < s.layers; l++) {
      const glassRow = l % 4 !== 3;
      const pattern = (i: number, L: number): WallCell => (!glassRow || s.w < 4 || i === 0 || i === L - 1 ? "solid" : "glass");
      // the tower lights up floor by floor, bottom to top
      const floorWave = `glow${Math.min(7, Math.floor((layerNo++ / 32) * 8))}`;
      wallLayer(b, s.x, s.z, s.w, s.d, pl, l, l % 4 === 3 ? accent : wall, glass, pattern, rand() < litRatio + 0.25 ? floorWave : "trans");
      pl += 3;
    }
    plateFill(b, "plate", s.x, s.z, s.w, s.d, pl, accent);
    pl += 1;
  }
  b.add("round:1:3", COLORS.lightGray, x0 + 3, pl, z0 + 3, { tag: "spire" });
  b.add("bar:10", COLORS.lightGray, x0 + 3, pl + 3, z0 + 3, { tag: "spire" });
  b.add("round:1:1:n", COLORS.red, x0 + 3, pl + 13, z0 + 3, { m: litRatio > 0 ? "beacon" : "plastic", tag: "beacon" });
  return pl;
};

// ----------------------------------------------------------- crane site

const constructionSite = (b: Builder, lot: Lot, pal: Palette) => {
  const { x0, z0 } = lot;
  b.setGroup("site");
  plateFill(b, "plate", x0, z0, lot.w, lot.d, 0, COLORS.tan, 8);
  // half-finished building
  building(b, "site-building", { x0: x0 + 3, z0: z0 + 2, w: 5, d: 5, street: [] }, "brick", 4, pal, 991, 0, { incomplete: true });
  // brick pallet
  b.setGroup("site");
  b.block("plate", x0 + 1, z0 + lot.d - 2, 2, 2, 1, COLORS.brown);
  b.block("brick", x0 + 1, z0 + lot.d - 2, 2, 2, 2, COLORS.red);
  b.block("brick", x0 + 1, z0 + lot.d - 2, 1, 2, 5, COLORS.red);
  // crane: lattice mast of four bars with 2x2 plates between segments
  b.setGroup("crane");
  const mx = x0 + 1;
  const mz = z0 + 1;
  b.block("brick", mx, mz, 2, 2, 1, COLORS.lightGray);
  let pl = 4;
  for (let seg = 0; seg < 3; seg++) {
    for (const [dx, dz] of [
      [0.5, 0.5],
      [1.5, 0.5],
      [0.5, 1.5],
      [1.5, 1.5],
    ])
      b.add("bar:12", COLORS.yellow, mx + dx, pl, mz + dz);
    pl += 12;
    b.block("plate", mx, mz, 2, 2, pl, COLORS.yellow);
    pl += 1;
  }
  // slewing top (rotates): cab, jib, counter-jib, counterweight, hook
  const cx = mx + 1;
  const cz = mz + 1;
  const jib = (k: string, c: string, x: number, p: number, z: number, m: Mat = "plastic") =>
    b.add(k, c, x, p, z, { m, tag: `crane:${cx}:${cz}` });
  jib("brick:2:2", COLORS.yellow, cx, pl, cz);
  jib("brick:1:2", COLORS.transClear, cx + 0.5, pl + 3, cz, "trans");
  jib("brick:1:2", COLORS.yellow, cx - 0.5, pl + 3, cz);
  jib("plate:8:2", COLORS.yellow, cx + 4, pl + 6, cz);
  jib("plate:6:2", COLORS.yellow, cx + 11, pl + 6, cz);
  jib("plate:4:2", COLORS.yellow, cx - 3, pl + 6, cz);
  jib("brick:2:2", COLORS.darkGray, cx - 4, pl + 7, cz);
  jib("brick:2:2", COLORS.darkGray, cx - 4, pl + 10, cz);
  jib("bar:22", COLORS.black, cx + 12, pl - 16, cz);
  jib("round:1:1", COLORS.darkGray, cx + 12, pl - 17, cz);
  jib("brick:2:4", pal.hero, cx + 12, pl - 20, cz);
};

// ----------------------------------------------------------------- park

const park = (b: Builder, r: Rect, pal: Palette, rand: () => number) => {
  const { x0, z0, w, d } = r;
  const fx = x0 + 8;
  const fz = z0 + 5;
  b.setGroup("park-paths");
  for (let x = x0; x < x0 + w; x += 2) if (Math.abs(x + 1 - fx) > 2.5) b.block("tile", x, fz - 1, Math.min(2, x0 + w - x), 2, 0, pal.path);
  for (let z = z0; z < z0 + d; z += 2) if (Math.abs(z + 1 - fz) > 2.5) b.block("tile", fx - 1, z, 2, Math.min(2, z0 + d - z), 0, pal.path);
  b.setGroup("fountain");
  b.add("round:4:1", COLORS.lightGray, fx, 0, fz);
  b.add("round:4:1", COLORS.lightGray, fx, 1, fz);
  b.add("round:3:1", COLORS.transBlue, fx, 2, fz, { m: "trans" });
  b.add("round:1:3", COLORS.white, fx, 2, fz);
  b.add("round:2:1", COLORS.white, fx, 5, fz);
  b.add("cone:1:2", COLORS.transClear, fx, 6, fz, { m: "trans" });
  b.setGroup("pond");
  for (let x = 0; x < 6; x += 2) for (let z = 0; z < 4; z += 2) b.block("plate", x0 + 10 + x, z0 + 7 + z, 2, 2, 0, COLORS.transBlue, "trans");
  b.add("round:1:1", pal.tree[0], x0 + 11.5, 1, z0 + 8.5);
  b.add("round:1:1", pal.tree[1], x0 + 14.5, 1, z0 + 9.5);
  const spots: [number, number][] = [
    [x0 + 1, z0 + 1],
    [x0 + 4, z0 + 1],
    [x0 + 1, z0 + 7],
    [x0 + 4, z0 + 9],
    [x0 + 12, z0 + 1],
    [x0 + 15, z0 + 2],
    [x0 + 1, z0 + 4],
    [x0 + 6, z0 + 8],
    [x0 + 15, z0 + 5],
  ];
  spots.forEach(([x, z], i) => {
    if (i < 0) return;
    tree(b, `park-tree-${i}`, x, z, rand() > 0.45 ? "round" : "pine", 300 + i, pal);
  });
  b.setGroup("benches");
  for (const bx of [x0 + 2, x0 + 12]) {
    b.block("plate", bx, fz - 2, 1, 1, 0, COLORS.darkGray);
    b.block("plate", bx + 2, fz - 2, 1, 1, 0, COLORS.darkGray);
    b.block("tile", bx, fz - 2, 3, 1, 1, COLORS.brown);
  }
  b.setGroup("flowers");
  for (let i = 0; i < 14; i++) {
    const x = x0 + Math.floor(rand() * w);
    const z = z0 + Math.floor(rand() * d);
    if (Math.abs(x + 0.5 - fx) < 3 || Math.abs(z + 0.5 - fz) < 2) continue;
    if (x >= x0 + 10 && z >= z0 + 7) continue;
    b.add("round:1:1", pick(pal.flowers, rand), x + 0.5, 0, z + 0.5);
  }
};

// ------------------------------------------------------------- streets

const streets = (b: Builder, pal: Palette) => {
  b.setGroup("baseplate");
  for (const [x, z] of [
    [-20, -20],
    [0, -20],
    [-20, 0],
    [0, 0],
  ])
    b.add("base:20:20", pal.base, x + 10, 0, z + 10, { y: 0 });
  b.setGroup("roads");
  const inR = (v: number) => v >= -2 && v <= 1;
  for (let x = -20; x < 20; x += 4) if (!inR(x)) b.block("plate", x, -2, 4, 4, 0, pal.road);
  for (let z = -20; z < 20; z += 4) if (!inR(z)) b.block("plate", -2, z, 4, 4, 0, pal.road);
  b.block("plate", -2, -2, 4, 4, 0, pal.road);
  b.setGroup("markings");
  for (let x = -19; x < 19; x += 4) if (x < -7 || x > 4) b.block("tile", x, -1, 2, 1, 1, COLORS.white);
  for (let z = -19; z < 19; z += 4) if (z < -7 || z > 4) b.block("tile", -1, z, 1, 2, 1, COLORS.white);
  for (const z of [-2, 0]) {
    b.block("tile", -6, z, 2, 1, 1, COLORS.white);
    b.block("tile", 3, z, 2, 1, 1, COLORS.white);
  }
  for (const x of [-2, 0]) {
    b.block("tile", x, -6, 1, 2, 1, COLORS.white);
    b.block("tile", x, 3, 1, 2, 1, COLORS.white);
  }
  b.setGroup("sidewalks");
  const walk = (x0: number, z0: number, w: number, d: number) => {
    const long = Math.max(w, d);
    for (let i = 0; i < long; i += 4) {
      const n = Math.min(4, long - i);
      const [x, z, ww, dd] = w > d ? [x0 + i, z0, n, 1] : [x0, z0 + i, 1, n];
      b.block("plate", x, z, ww, dd, 0, pal.walk);
      b.block("tile", x, z, ww, dd, 1, pal.walk);
    }
  };
  walk(-20, -3, 18, 1);
  walk(2, -3, 18, 1);
  walk(-20, 2, 18, 1);
  walk(2, 2, 18, 1);
  walk(-3, -20, 1, 17);
  walk(2, -20, 1, 17);
  walk(-3, 3, 1, 17);
  walk(2, 3, 1, 17);
  for (const [x, z] of [
    [-3, -3],
    [2, -3],
    [-3, 2],
    [2, 2],
  ]) {
    b.block("plate", x, z, 1, 1, 0, pal.walk);
    b.block("tile", x, z, 1, 1, 1, pal.walk);
  }
};

const lampPost = (b: Builder, name: string, x: number, z: number, glow: boolean) => {
  b.setGroup(name);
  b.add("round:1:1", COLORS.darkGray, x + 0.5, 2, z + 0.5);
  b.add("bar:9", COLORS.black, x + 0.5, 3, z + 0.5, { tag: "pole" });
  b.add("round:1:1:n", COLORS.transYellow, x + 0.5, 11.2, z + 0.5, { m: glow ? "lamp" : "trans", tag: "lamp" });
  b.add("round:1:1:n", COLORS.black, x + 0.5, 12, z + 0.5);
};

const trafficLight = (b: Builder, name: string, x: number, z: number, glow: boolean) => {
  b.setGroup(name);
  b.add("round:1:1", COLORS.darkGray, x + 0.5, 2, z + 0.5);
  b.add("bar:8", COLORS.black, x + 0.5, 3, z + 0.5);
  b.block("brick", x, z, 1, 1, 11, COLORS.black);
  b.add("round:1:1:n", COLORS.red, x + 0.5, 14, z + 0.5, { m: glow ? "beacon" : "plastic", tag: "signal" });
};

const hydrant = (b: Builder, name: string, x: number, z: number) => {
  b.setGroup(name);
  b.add("round:1:3", COLORS.red, x + 0.5, 2, z + 0.5);
  b.add("cone:1:1", COLORS.red, x + 0.5, 5, z + 0.5);
};

// ------------------------------------------------------------- the city

export type DenseOptions = { palette: Palette; litRatio: number; seed?: number };

export const generateDenseCity = ({ palette: pal, litRatio, seed = 7 }: DenseOptions): Part[] => {
  const b = new Builder();
  const rand = rng(seed);
  const glow = litRatio > 0;
  streets(b, pal);

  const blocks = {
    nw: { x0: -20, z0: -20, w: 17, d: 17 },
    ne: { x0: 3, z0: -20, w: 17, d: 17 },
    sw: { x0: -20, z0: 3, w: 17, d: 17 },
    se: { x0: 3, z0: 3, w: 17, d: 17 },
  };

  // NW: hero skyscraper reserved at the corner nearest the intersection
  heroTower(b, -10, -10, pal, litRatio);
  const nwRects = [...bsp({ x0: -20, z0: -20, w: 17, d: 9 }, rand), ...bsp({ x0: -20, z0: -11, w: 9, d: 8 }, rand)];
  // NE: construction site near the intersection
  const site: Lot = { x0: 3, z0: -11, w: 8, d: 8, street: [1, 2] };
  constructionSite(b, site, pal);
  const neRects = [...bsp({ x0: 3, z0: -20, w: 17, d: 9 }, rand), ...bsp({ x0: 11, z0: -11, w: 9, d: 8 }, rand)];
  const swRects = bsp(blocks.sw, rand);
  // SE: a row of shops on the north edge, park behind
  const seRects = bsp({ x0: 3, z0: 3, w: 17, d: 6 }, rand);
  park(b, { x0: 3, z0: 9, w: 17, d: 11 }, pal, rand);

  const all: [Rect, Rect[]][] = [
    [blocks.nw, nwRects],
    [blocks.ne, neRects],
    [blocks.sw, swRects],
    [blocks.se, seRects],
  ];
  const blockPal = (block: Rect): Palette => {
    if (pal.name !== "classic") return pal;
    if (block === blocks.nw) return { ...pal, walls: [COLORS.white, COLORS.lightGray, COLORS.tan, COLORS.blue, "#720E0F"], offices: [COLORS.white, COLORS.lightGray, COLORS.blue, "#0A3463", COLORS.white] };
    if (block === blocks.ne) return { ...pal, walls: [COLORS.red, "#720E0F", COLORS.tan, COLORS.orange, "#AA7D55"], offices: [COLORS.tan, "#AA7D55", COLORS.white, COLORS.red] };
    if (block === blocks.sw) return { ...pal, walls: [COLORS.yellow, COLORS.red, COLORS.blue, COLORS.green, COLORS.white, COLORS.orange, COLORS.azure], offices: [COLORS.white, COLORS.azure] };
    return { ...pal, walls: [COLORS.azure, COLORS.green, COLORS.yellow, COLORS.white, COLORS.coral], offices: [COLORS.white, COLORS.azure, COLORS.green] };
  };
  let board: { lot: Lot; top: number; name: string } | null = null;
  let n = 0;
  for (const [block, rects] of all) {
    const bp = blockPal(block);
    for (const lot of lotsOf(block, rects)) {
      const cx = lot.x0 + lot.w / 2;
      const cz = lot.z0 + lot.d / 2;
      const dist = Math.hypot(cx, cz);
      const name = `lot-${n++}`;
      const roll = rand();
      const nearSW = block === blocks.sw;
      if (nearSW && (lot.d === 4 || lot.d === 6) && roll < 0.45 && lot.w >= 4) {
        const wall = pick(bp.walls, rand);
        const roof = pick(pal.name === "classic" ? [COLORS.red, COLORS.blue, COLORS.darkGray, COLORS.green] : [...pal.roofs, ...pal.awnings], rand);
        house(b, name, lot.x0, lot.z0, lot.w, lot.d, wall, roof, () => (rand() < litRatio ? `glow${waveOf(cx, cz)}` : "trans"), 500 + n, lot.street.includes(1) ? 1 : -1);
        continue;
      }
      if (roll < 0.08 && lot.w * lot.d <= 30) {
        // pocket plaza with a tree
        b.setGroup(name);
        plateFill(b, "tile", lot.x0, lot.z0, lot.w, lot.d, 0, pal.walk);
        tree(b, `${name}-tree`, lot.x0 + Math.floor(lot.w / 2) - 1, lot.z0 + Math.floor(lot.d / 2) - 1, "round", 700 + n, pal);
        continue;
      }
      const office = dist < 18 ? roll < 0.55 : roll < 0.25;
      const H = office ? Math.round(Math.max(7, Math.min(22, 24 - dist * 0.6 + (rand() - 0.5) * 12))) : 4 + Math.floor(rand() * 5);
      const top = building(b, name, lot, office ? "office" : "brick", H, bp, 1000 + n * 7, litRatio);
      // the STAQO billboard goes on the widest low building facing the park
      if (block === blocks.se && !office && (!board || lot.w > board.lot.w)) board = { lot, top, name };
    }
  }

  // rooftop billboard (lands last with its building)
  if (board) {
    const { lot, top, name } = board;
    b.setGroup(name);
    b.seq = 10000;
    const bw = Math.min(6, lot.w - 1);
    const cx = lot.x0 + lot.w / 2;
    const bz = lot.z0 + lot.d - 1.5;
    b.add("bar:7", COLORS.darkGray, cx - bw / 2 + 0.6, top, bz);
    b.add("bar:7", COLORS.darkGray, cx + bw / 2 - 0.6, top, bz);
    b.add(`board:${bw}:3`, COLORS.white, cx, top + 6, bz + 0.25, { m: "board", tag: "billboard" });
  }

  // elevated train loop around the city, on the turntable
  b.setGroup("track");
  const R = 30.5;
  const SEG = 48;
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    if (i % 4 === 2)
      for (let k = 0; k < 3; k++) b.add("round:2:3", COLORS.lightGray, Math.cos(a) * R, 0, Math.sin(a) * R, { y: k * 1.2, m: "matte" });
    b.add("plate:4:2", COLORS.darkGray, Math.cos(a) * R, 0, Math.sin(a) * R, { y: 3.6, r: -(a + Math.PI / 2), m: "matte" });
  }
  b.setGroup("train");
  const carriages = [COLORS.red, COLORS.white, COLORS.white];
  carriages.forEach((col, i) => {
    const a = 0.55 + i * (7.3 / R); // spacing leaves clear gaps between cars on the curve
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R;
    const r = -(a + Math.PI / 2);
    b.add("plate:6:2", COLORS.darkGray, x, 0, z, { y: 4.0, r, tag: "train" });
    b.add("brick:6:2", col, x, 0, z, { y: 4.4, r, tag: "train" });
    b.add("brick:6:2", COLORS.transClear, x, 0, z, { y: 5.6, r, m: "glow7", tag: "train" });
    b.add("tile:6:2", i === 0 ? COLORS.yellow : COLORS.red, x, 0, z, { y: 6.8, r, tag: "train" });
  });

  // street furniture
  const lamps: [number, number][] = [
    [-18, -3],
    [-12, -3],
    [-6, 2],
    [-15, 2],
    [6, -3],
    [12, 2],
    [17, -3],
    [-3, -16],
    [-3, 8],
    [2, -14],
    [2, 13],
    [-3, 16],
    [2, 7],
    [-3, -8],
  ];
  lamps.forEach(([x, z], i) => lampPost(b, `lamp-${i}`, x, z, glow));
  trafficLight(b, "signal-0", -3, -3, glow);
  trafficLight(b, "signal-1", 2, 2, glow);
  hydrant(b, "hydrant-0", -9, 2);
  hydrant(b, "hydrant-1", 2, -9);
  hydrant(b, "hydrant-2", 9, -3);

  // traffic (road top is one plate up)
  const cars: [number, number, boolean, "car" | "bus"][] = [
    [-17, -2, true, "car"],
    [-10, 0, true, "car"],
    [7, -2, true, "car"],
    [14, 0, true, "car"],
    [-2, -17, false, "car"],
    [0, -11, false, "car"],
    [-2, 8, false, "car"],
    [0, 4, false, "bus"],
    [9, 0, true, "car"],
    [-2, 14, false, "car"],
  ];
  cars.forEach(([x, z, ax, k], i) => car(b, `${k}-${i}`, x, z, ax, pick(pal.cars, rand), k));

  return b.parts;
};
