import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  EDGE_R,
  GAP,
  PLATE_H,
  ROD_R,
  STUD_H,
  STUD_R,
  TOP,
  TUBE_R_IN,
  TUBE_R_OUT,
  WALL,
} from "./constants";

/*
 * Procedural building-brick geometry.
 * Every part has its origin at the centre of its bottom face, so a part
 * placed at y sits on top of whatever occupies y. Geometry is built once per
 * shape key and shared by an InstancedMesh, so a city of a thousand parts
 * costs a few dozen draw calls.
 */

const clean = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) {
    if (k !== "position" && k !== "normal" && k !== "uv" && k !== "aStud") n.deleteAttribute(k);
  }
  // aStud = (u, v, isStudTop): planar UVs on stud tops for the embossed logo
  if (!n.getAttribute("aStud")) n.setAttribute("aStud", new THREE.Float32BufferAttribute(new Float32Array(n.getAttribute("position").count * 3), 3));
  return n;
};

const merge = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts.map(clean), false);
  if (!g) throw new Error("merge failed");
  g.computeBoundingSphere();
  return g;
};

const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = EDGE_R) => {
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  g.translate(x, y + h / 2, z);
  return g;
};

// Stud: lathe profile with a small chamfer on the top edge.
const studProfile = (r: number, h: number) => [
  new THREE.Vector2(0, h),
  new THREE.Vector2(r - 0.03, h),
  new THREE.Vector2(r - 0.008, h - 0.008),
  new THREE.Vector2(r, h - 0.03),
  new THREE.Vector2(r, -0.02),
];
let studCache: THREE.BufferGeometry | null = null;
export const studGeometry = () => {
  if (!studCache) {
    const g = new THREE.LatheGeometry(studProfile(STUD_R, STUD_H).reverse(), 18).toNonIndexed();
    const pos = g.getAttribute("position");
    const a = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      a[i * 3] = x / (2 * STUD_R) + 0.5;
      a[i * 3 + 1] = 0.5 - z / (2 * STUD_R);
      a[i * 3 + 2] = y > STUD_H - 0.009 ? 1 : 0;
    }
    g.setAttribute("aStud", new THREE.Float32BufferAttribute(a, 3));
    studCache = g;
  }
  return studCache;
};
const stud = (x: number, y: number, z: number) => {
  const g = studGeometry().clone();
  g.translate(x, y, z);
  return g;
};

// Hollow tube under 2xN parts: ring cross-section turned on a lathe.
const tube = (x: number, z: number, h: number) => {
  const p = [
    new THREE.Vector2(TUBE_R_IN, h),
    new THREE.Vector2(TUBE_R_OUT, h),
    new THREE.Vector2(TUBE_R_OUT, 0.015),
    new THREE.Vector2(TUBE_R_OUT - 0.015, 0),
    new THREE.Vector2(TUBE_R_IN, 0),
    new THREE.Vector2(TUBE_R_IN, h),
  ];
  const g = new THREE.LatheGeometry(p.reverse(), 16);
  g.translate(x, 0, z);
  return g;
};

const rod = (x: number, z: number, h: number) => {
  const g = new THREE.CylinderGeometry(ROD_R, ROD_R, h, 12, 1, false);
  g.translate(x, h / 2, z);
  return g;
};

const studGrid = (w: number, d: number, y: number) => {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < w; i++)
    for (let j = 0; j < d; j++) out.push(stud(i + 0.5 - w / 2, y, j + 0.5 - d / 2));
  return out;
};

/** flip a geometry inside out (cavity walls seen from inside) */
const inverted = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  const pos = n.getAttribute("position");
  const nor = n.getAttribute("normal");
  const uv = n.getAttribute("uv");
  for (let i = 0; i < pos.count; i += 3) {
    for (const a of [pos, nor, uv]) {
      if (!a) continue;
      for (let c = 0; c < a.itemSize; c++) {
        const t = a.array[(i + 1) * a.itemSize + c];
        (a.array as Float32Array)[(i + 1) * a.itemSize + c] = a.array[(i + 2) * a.itemSize + c];
        (a.array as Float32Array)[(i + 2) * a.itemSize + c] = t;
      }
    }
  }
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  return n;
};

/** drop triangles facing straight down (the open underside) */
const withoutBottom = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  const pos = n.getAttribute("position");
  const nor = n.getAttribute("normal");
  const uv = n.getAttribute("uv");
  const keep: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const down = nor.getY(i) < -0.9 && nor.getY(i + 1) < -0.9 && nor.getY(i + 2) < -0.9;
    if (!down) keep.push(i, i + 1, i + 2);
  }
  const out = new THREE.BufferGeometry();
  const copy = (a: THREE.BufferAttribute) => new THREE.Float32BufferAttribute(keep.flatMap((k) => Array.from({ length: a.itemSize }, (_, c) => a.array[k * a.itemSize + c])), a.itemSize);
  out.setAttribute("position", copy(pos as THREE.BufferAttribute));
  out.setAttribute("normal", copy(nor as THREE.BufferAttribute));
  if (uv) out.setAttribute("uv", copy(uv as THREE.BufferAttribute));
  return out;
};

/** flat downward ring between two rectangles at y = 0 */
const bottomRim = (W: number, D: number, w: number, d: number) => {
  const parts: THREE.BufferGeometry[] = [];
  const quad = (x: number, z: number, sx: number, sz: number) => {
    const q = new THREE.PlaneGeometry(sx, sz);
    q.rotateX(Math.PI / 2); // facing down
    q.translate(x, 0.0005, z);
    parts.push(q);
  };
  quad(0, -(D + d) / 4, W, (D - d) / 2);
  quad(0, (D + d) / 4, W, (D - d) / 2);
  quad(-(W + w) / 4, 0, (W - w) / 2, d);
  quad((W + w) / 4, 0, (W - w) / 2, d);
  return parts;
};

/**
 * Brick / plate / tile. One seamless rounded shell (no crease between top and
 * walls), an open underside with a 1.2 mm wall rim, the cavity, and the tubes
 * or rods that grip the studs below. h is in plates.
 */
export const blockGeometry = (w: number, d: number, h: number, studs: boolean) => {
  const W = w - 2 * GAP;
  const D = d - 2 * GAP;
  const H = h * PLATE_H;
  const top = Math.min(TOP, H * 0.5);
  const shell = new RoundedBoxGeometry(W, H, D, 3, Math.min(EDGE_R, W / 2.01, H / 2.01, D / 2.01));
  shell.translate(0, H / 2, 0);
  const iw = W - 2 * WALL;
  const id = D - 2 * WALL;
  const ih = H - top;
  const cavity = withoutBottom(new THREE.BoxGeometry(iw, ih, id));
  cavity.translate(0, ih / 2, 0);
  const parts: THREE.BufferGeometry[] = [withoutBottom(shell), inverted(cavity), ...bottomRim(W - 2 * EDGE_R, D - 2 * EDGE_R, iw, id)];
  // close the thin gap between the rounded bottom edge and the rim
  parts.push(...bottomRim(W - 0.002, D - 0.002, W - 2 * EDGE_R + 0.002, D - 2 * EDGE_R + 0.002));
  const innerH = ih + 0.005;
  if (w >= 2 && d >= 2) {
    for (let i = 1; i < w; i++)
      for (let j = 1; j < d; j++) parts.push(tube(i - w / 2, j - d / 2, innerH));
  } else if (w * d > 1) {
    const long = Math.max(w, d);
    for (let i = 1; i < long; i++) {
      const c = i - long / 2;
      parts.push(w >= d ? rod(c, 0, innerH) : rod(0, c, innerH));
    }
  }
  if (studs) parts.push(...studGrid(w, d, H));
  return merge(parts);
};

/** Large thin baseplate (solid underside, it never flips). */
export const baseplateGeometry = (w: number, d: number) => {
  const H = 0.16;
  return merge([box(w - 2 * GAP, H, d - 2 * GAP, 0, 0, 0, 0.03), ...studGrid(w, d, H)]);
};

/** Round brick / plate of diameter dia (studs where they fit inside the circle). */
export const roundGeometry = (dia: number, h: number, studs: boolean) => {
  const H = h * PLATE_H;
  const r = dia / 2 - GAP;
  const prof = [
    new THREE.Vector2(0, H),
    new THREE.Vector2(r - 0.03, H),
    new THREE.Vector2(r, H - 0.03),
    new THREE.Vector2(r, 0.02),
    new THREE.Vector2(r - 0.02, 0),
    new THREE.Vector2(0, 0),
  ];
  const parts: THREE.BufferGeometry[] = [new THREE.LatheGeometry(prof.reverse(), Math.max(20, dia * 14))];
  if (studs) {
    for (let i = 0; i < dia; i++)
      for (let j = 0; j < dia; j++) {
        const x = i + 0.5 - dia / 2;
        const z = j + 0.5 - dia / 2;
        if (Math.hypot(x, z) + STUD_R <= r + 0.02) parts.push(stud(x, H, z));
      }
  }
  return merge(parts);
};

/** Cone 1x1 / 2x2 (tree tops, roof finials). */
export const coneGeometry = (dia: number, h: number) => {
  const H = h * PLATE_H;
  const r = dia / 2 - GAP;
  const top = Math.max(0.24, r * 0.32);
  const prof = [
    new THREE.Vector2(0, H),
    new THREE.Vector2(top, H),
    new THREE.Vector2(r, 0.04),
    new THREE.Vector2(r - 0.03, 0),
    new THREE.Vector2(0, 0),
  ];
  return merge([new THREE.LatheGeometry(prof.reverse(), 24), stud(0, H, 0)]);
};

/** 45-degree slope, w wide (x) and 2 deep (z); low side faces -z. h = 3 plates. */
export const slopeGeometry = (w: number) => {
  const W = w - 2 * GAP;
  const b = 0.012;
  const s = new THREE.Shape();
  const z0 = -1 + GAP + b;
  const z1 = 1 - GAP - b;
  s.moveTo(z0, b);
  s.lineTo(z1, b);
  s.lineTo(z1, 1.2 - b);
  s.lineTo(0 + b, 1.2 - b);
  s.lineTo(z0, 0.2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: W - 2 * b,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 1,
  });
  // shape-x -> world z, shape-y -> world y, extrusion -> world x
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)));
  g.translate((W - 2 * b) / 2, 0, 0);
  const parts: THREE.BufferGeometry[] = [g];
  for (let i = 0; i < w; i++) parts.push(stud(i + 0.5 - w / 2, 1.2, 0.5));
  return merge(parts);
};

/** Tyre (axis along x) and hub. */
export const wheelGeometry = () => {
  const g = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 22, 1, false);
  g.rotateZ(Math.PI / 2);
  g.translate(0, 0.46, 0);
  const t = new THREE.TorusGeometry(0.38, 0.09, 8, 22);
  t.rotateY(Math.PI / 2);
  t.scale(2.1, 1, 1);
  t.translate(0, 0.46, 0);
  return merge([g, t]);
};
export const hubGeometry = () => {
  const g = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 16, 1, false);
  g.rotateZ(Math.PI / 2);
  g.translate(0, 0.46, 0);
  return merge([g]);
};

/** Thin bar (lamp posts, antennas): radius 0.16, h in plates, stud-less. */
export const barGeometry = (h: number) => {
  const g = new THREE.CylinderGeometry(0.16, 0.16, h * PLATE_H, 12, 1, false);
  g.translate(0, (h * PLATE_H) / 2, 0);
  return merge([g]);
};

/** Interior volume seen through windows (never animated on its own). */
export const coreGeometry = (w: number, d: number, h: number) => {
  const g = new THREE.BoxGeometry(w, h * PLATE_H, d);
  g.translate(0, (h * PLATE_H) / 2, 0);
  return merge([g]);
};

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * Shape keys:
 *  brick:w:d   plate:w:d   tile:w:d   base:w:d
 *  round:dia:h(plates):s|n   cone:dia:h   slope:w   wheel   hub
 */
export const getGeometry = (key: string): THREE.BufferGeometry => {
  const hit = cache.get(key);
  if (hit) return hit;
  const [kind, a, b, c] = key.split(":");
  const A = Number(a);
  const B = Number(b);
  let g: THREE.BufferGeometry;
  switch (kind) {
    case "brick":
      g = blockGeometry(A, B, 3, true);
      break;
    case "plate":
      g = blockGeometry(A, B, 1, true);
      break;
    case "tile":
      g = blockGeometry(A, B, 1, false);
      break;
    case "base":
      g = baseplateGeometry(A, B);
      break;
    case "round":
      g = roundGeometry(A, B, c !== "n");
      break;
    case "cone":
      g = coneGeometry(A, B);
      break;
    case "slope":
      g = slopeGeometry(A);
      break;
    case "wheel":
      g = wheelGeometry();
      break;
    case "bar":
      g = barGeometry(A);
      break;
    case "core":
      g = coreGeometry(A, B, Number(c));
      break;
    case "board": {
      const g0 = new THREE.BoxGeometry(A - 0.1, B * 0.8, 0.22);
      g0.translate(0, (B * 0.8) / 2, 0);
      g = merge([g0]);
      break;
    }
    case "hub":
      g = hubGeometry();
      break;
    default:
      throw new Error("unknown part " + key);
  }
  cache.set(key, g);
  return g;
};

/** Height of a part in world units (for stacking). */
export const partHeight = (key: string) => {
  const [kind, , b] = key.split(":");
  if (kind === "brick" || kind === "slope") return 1.2;
  if (kind === "plate" || kind === "tile") return PLATE_H;
  if (kind === "base") return 0.16;
  if (kind === "round" || kind === "cone") return Number(b) * PLATE_H;
  if (kind === "bar") return Number(key.split(":")[1]) * PLATE_H;
  return 0.9;
};
