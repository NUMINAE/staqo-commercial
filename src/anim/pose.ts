import * as THREE from "three";
import type { Part } from "../city/types";
import type { PartPose } from "../scene/Parts";
import { HOVER, SNAP, type Sched } from "./schedule";
import { clamp01, smooth, T } from "./timing";

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const qFinal = new THREE.Quaternion();
const qT = new THREE.Quaternion();
const qS = new THREE.Quaternion();
const qR = new THREE.Quaternion();

const pose: PartPose = { x: 0, y: 0, z: 0, q: new THREE.Quaternion(), s: 1 };

/** Where a part is at time t (seconds). Returns a shared object: copy before keeping. */
/**
 * cam: camera position in the city's local frame. Bricks still in flight fade
 * out as they come within a few studs of the lens, so nothing smears across
 * the frame when the camera moves through a stream.
 */
export const partPose = (p: Part, s: Sched, t: number, cam?: THREE.Vector3): PartPose | null => {
  pose.sx = pose.sy = pose.sz = undefined;
  // interior volumes grow with their building, never fly
  if (s.growFrom !== undefined) {
    if (t < s.growFrom) return null;
    const k = clamp01((t - s.growFrom) / (s.growTo! - s.growFrom));
    pose.x = p.x;
    pose.y = p.y;
    pose.z = p.z;
    pose.q.setFromAxisAngle(UP, p.r);
    pose.s = 1;
    pose.sx = 1;
    pose.sy = Math.max(0.001, k);
    pose.sz = 1;
    return pose;
  }
  if (t < s.t0) return null;
  qFinal.setFromAxisAngle(UP, p.r);

  let x = p.x;
  let y = p.y;
  let z = p.z;
  if (t < s.t1) {
    const u = clamp01((t - s.t0) / (s.t1 - s.t0));
    const e = 1 - Math.pow(1 - u, s.ease);
    const rT = Math.hypot(p.x, p.z);
    const th = s.theta0 + s.dTheta * Math.pow(1 - e, 1.6);
    const rad = rT + (s.r0 - rT) * Math.pow(1 - e, 2.2);
    x = Math.cos(th) * rad;
    z = Math.sin(th) * rad;
    const lift = Math.max(s.h0 - p.y, 12);
    y = p.y + HOVER + lift * Math.pow(1 - e, 0.9) + s.arc * Math.sin(Math.PI * u) * (1 - e);
    qT.copy(s.q0);
    qS.setFromAxisAngle(s.spinAxis, s.spin * (1 - e) * 3);
    qT.multiply(qS);
    pose.q.slerpQuaternions(qT, qFinal, smooth(0, 0.92, e));
    pose.s = clamp01(u / 0.12);
    if (cam) {
      const dc = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
      pose.s *= smooth(4, 11, dc);
    }
  } else if (t < s.tLand) {
    const k = (t - s.t1) / SNAP;
    y = p.y + HOVER * (1 - k * k);
    pose.q.copy(qFinal);
    pose.s = 1;
  } else {
    const dt = t - s.tLand;
    y = p.y + 0.05 * Math.exp(-dt * 38) * Math.sin(dt * 70);
    pose.q.copy(qFinal);
    pose.s = 1;
  }

  // after the reveal: traffic and the crane come alive
  if (s.drive && t > T.drive) {
    const dt = t - T.drive;
    const ramp = dt < 0.8 ? (dt * dt) / 1.6 : dt - 0.4; // ease into motion
    const d = s.drive.dir * s.drive.speed * ramp;
    if (s.drive.axis === "x") x += d;
    else z += d;
    if (p.k === "wheel" || p.k === "hub") {
      qR.setFromAxisAngle(X, (-d / 0.46) * s.drive.dir);
      pose.q.multiply(qR);
    }
  }
  if (s.orbit && t > T.train) {
    const dt = t - T.train;
    const a = s.orbit * (dt < 1 ? (dt * dt) / 2 : dt - 0.5);
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const nx = x * c - z * sn;
    z = x * sn + z * c;
    x = nx;
    qR.setFromAxisAngle(UP, -a);
    pose.q.premultiply(qR);
  }
  if (s.crane && t > s.tLand) {
    const a = smooth(8.4, 12.8, t) * 0.95;
    const dx = x - s.crane.cx;
    const dz = z - s.crane.cz;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    x = s.crane.cx + dx * c + dz * sn;
    z = s.crane.cz - dx * sn + dz * c;
    qR.setFromAxisAngle(UP, a);
    pose.q.premultiply(qR);
  }
  pose.x = x;
  pose.y = y;
  pose.z = z;
  return pose;
};
