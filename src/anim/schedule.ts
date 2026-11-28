import * as THREE from "three";
import { rng } from "../city/builder";
import type { Part } from "../city/types";
import { heroBrickYaw } from "./hero";
import { easeOutCubic, T } from "./timing";

/*
 * Assembly choreography. Every part gets a landing time; structures build
 * bottom-up in their own build order (walls course by course, then roof and
 * rooftop details), structures start in waves from the centre outward, and the
 * hero tower grows across the whole build. Each part flies in on a shared
 * clockwise vortex, slows down, hovers half a stud above its seat and snaps in.
 */

export const SNAP = 0.085; // seconds from hover to seated
export const HOVER = 0.55;

export type Sched = {
  tLand: number;
  t0: number; // appears (offscreen)
  t1: number; // reaches the hover point
  theta0: number;
  dTheta: number;
  r0: number;
  h0: number;
  arc: number;
  q0: THREE.Quaternion;
  spinAxis: THREE.Vector3;
  spin: number;
  ease: number; // per-part ease exponent
  growFrom?: number; // interior cores grow instead of flying
  growTo?: number;
  drive?: { axis: "x" | "z"; dir: number; speed: number };
  crane?: { cx: number; cz: number };
  orbit?: number; // train: angular speed around the city (rad/s)
};

const groupWindow = (group: string, dist: number, r: () => number, cx = 0, cz = 0): [number, number] => {
  if (group === "baseplate") return [T.buildStart, 0.2];
  if (group === "roads") return [4.15 + dist * 0.016, 0.5];
  if (group === "sidewalks") return [4.3 + dist * 0.016, 0.55];
  if (group === "markings") return [4.7 + dist * 0.012, 0.4];
  if (group === "skyscraper") return [T.heroStart, T.heroEnd - T.heroStart];
  if (group === "track") return [6.15, 0.95];
  if (group === "train") return [7.15, 0.4];
  if (group === "site" || group === "site-building") return [5.0 + r() * 0.2, 1.3];
  if (group === "crane") return [5.4, 1.4];
  if (group.startsWith("park") || group === "fountain" || group === "pond" || group === "benches") return [5.7 + r() * 0.5, 0.7];
  if (group.includes("tree")) return [6.2 + r() * 1.0, 0.32];
  if (group === "flowers") return [6.9, 0.6];
  if (group.startsWith("lamp") || group.startsWith("signal") || group.startsWith("hydrant")) return [6.85 + r() * 0.65, 0.28];
  if (group.startsWith("car") || group.startsWith("bus")) return [7.05 + r() * 0.55, 0.32];
  // lots lining the camera's street (east arm of the cross road) build first,
  // so the street shot frames finished walls with the tower still rising ahead
  if (cz > -13 && cz < 11 && cx > 2) return [4.2 + r() * 0.2, 0.75 + r() * 0.2];
  // ordinary lots: waves outward from the centre
  const start = 4.5 + dist * 0.045 + r() * 0.35;
  const dur = 1.25 + r() * 0.7;
  return [start, Math.min(dur, 7.75 - start)];
};

export const buildSchedule = (parts: Part[]): Sched[] => {
  const r = rng(4242);
  // structure centres and sizes
  const info = new Map<string, { n: number; cx: number; cz: number }>();
  for (const p of parts) {
    const g = info.get(p.group) ?? { n: 0, cx: 0, cz: 0 };
    g.n++;
    g.cx += p.x;
    g.cz += p.z;
    info.set(p.group, g);
  }
  const windows = new Map<string, [number, number]>();
  for (const [g, v] of info) windows.set(g, groupWindow(g, Math.hypot(v.cx / v.n, v.cz / v.n), r, v.cx / v.n, v.cz / v.n));

  // vehicles: drive toward the centre along their lane after the reveal
  const driveOf = new Map<string, Sched["drive"]>();
  for (const [g, v] of info) {
    if (!g.startsWith("car") && !g.startsWith("bus")) continue;
    const wheel = parts.find((p) => p.group === g && p.k === "wheel")!;
    const axis = Math.abs(wheel.r) > 0.1 ? "x" : "z";
    const c = axis === "x" ? v.cx / v.n : v.cz / v.n;
    driveOf.set(g, { axis, dir: c > 0 ? -1 : 1, speed: g.startsWith("bus") ? 1.3 : 1.7 + r() * 0.6 });
  }

  /*
   * Streams. The eight 1x1 pieces of the first brick fly out in eight
   * directions; every structure's bricks come back in from one of those
   * directions as a single ribbon (shared path, staggered by build order),
   * so the city visibly pours in along the paths the first brick opened.
   */
  const yaw = heroBrickYaw(T.split);
  const exits: number[] = [];
  for (const x of [-0.5, 0.5])
    for (const z of [-1.5, -0.5, 0.5, 1.5]) {
      const vx = x * 1.6;
      const vz = z * 0.9;
      exits.push(Math.atan2(-vx * Math.sin(yaw) + vz * Math.cos(yaw), vx * Math.cos(yaw) + vz * Math.sin(yaw)));
    }
  const streams = new Map<string, ReturnType<typeof makeStream>>();
  const makeStream = () => ({
    theta: exits[Math.floor(r() * 8)] + (r() - 0.5) * 0.25,
    r0: 52 + r() * 16,
    h0: 18 + r() * 16,
    arc: 2 + r() * 5,
    flight: 1.45 + r() * 0.5,
    spin: 1 + r() * 1.8,
    ease: 2.4 + r() * 0.8,
    spinAxis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
    q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)),
  });
  const streamOf = (g: string) => {
    let s = streams.get(g);
    if (!s) {
      s = makeStream();
      streams.set(g, s);
    }
    return s;
  };

  return parts.map((p) => {
    const [start, dur] = windows.get(p.group)!;
    const n = info.get(p.group)!.n;
    let tLand = start + dur * (n > 1 ? p.seq / (n - 1) : 0);
    if (p.tag === "spire") tLand = T.final - 0.12 + (p.y > 40 ? 0.05 : 0);
    if (p.tag === "beacon" && p.group === "skyscraper") tLand = T.final;
    const big = p.k.startsWith("base");
    const st = streamOf(p.group);
    const late = /^(car|bus|lamp|signal|hydrant|flowers|train)/.test(p.group) || p.group.includes("tree");
    const flight = (big ? 1.3 : late ? 1.0 : st.flight) * (0.94 + r() * 0.12);
    const t1 = tLand - SNAP;
    const t0 = Math.max(T.split + 0.02 + r() * 0.08, t1 - flight);
    const thetaT = Math.atan2(p.z, p.x);
    let dth = st.theta - thetaT;
    dth = Math.atan2(Math.sin(dth), Math.cos(dth)); // shortest way round
    if (Math.abs(dth) < 0.35) dth += Math.sign(dth || 1) * 0.35;
    const q0 = st.q0.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 0.5));
    const s: Sched = {
      tLand,
      t0,
      t1,
      theta0: thetaT,
      // baseplates drop straight out of the sky onto the turntable
      dTheta: big ? 0.15 : dth + (r() - 0.5) * 0.06,
      r0: big ? Math.hypot(p.x, p.z) + 2 : st.r0 + (r() - 0.5) * 3,
      h0: big ? 70 : st.h0 + (r() - 0.5) * 2.5,
      arc: big ? 0 : st.arc + (r() - 0.5) * 0.8,
      q0,
      spinAxis: st.spinAxis,
      spin: big ? 0.6 : st.spin,
      ease: st.ease,
    };
    if (p.tag === "core") {
      s.growFrom = start;
      s.growTo = start + dur;
    }
    const d = driveOf.get(p.group);
    if (d) s.drive = d;
    if (p.tag === "train") s.orbit = 0.26;
    if (p.tag?.startsWith("crane:")) {
      const [, cx, cz] = p.tag.split(":");
      s.crane = { cx: Number(cx), cz: Number(cz) };
    }
    return s;
  });
};

/** Landing times for the sound design (exported to JSON by a script). */
export const landingEvents = (parts: Part[], sched: Sched[]) =>
  parts.map((p, i) => ({ t: sched[i].tLand, k: p.k, group: p.group, tag: p.tag ?? "" })).filter((e) => e.k !== "core:0:0:0");

export { easeOutCubic };
