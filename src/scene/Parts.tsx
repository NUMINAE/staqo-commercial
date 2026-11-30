import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import type { Mat, Part } from "../city/types";
import { getGeometry } from "../bricks/geometry";

export type PartPose = { x: number; y: number; z: number; q: THREE.Quaternion; s: number; sx?: number; sy?: number; sz?: number };
export type PoseFn = (p: Part, index: number) => PartPose | null; // null = hidden

type Batch = { key: string; mat: Mat; idx: number[]; mesh: THREE.InstancedMesh };

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Renders any number of parts with one InstancedMesh per (shape, material).
 * Poses are recomputed in a layout effect for every frame, before Remotion
 * asks React Three Fiber to draw it.
 */
export const Parts: React.FC<{
  parts: Part[];
  materials: Record<Mat, THREE.Material>;
  pose?: PoseFn;
  frameKey?: number;
}> = ({ parts, materials, pose, frameKey }) => {
  const batches = useMemo(() => {
    const map = new Map<string, Batch>();
    parts.forEach((p, i) => {
      const id = `${p.k}|${p.m}`;
      let b = map.get(id);
      if (!b) {
        b = { key: p.k, mat: p.m, idx: [], mesh: null as unknown as THREE.InstancedMesh };
        map.set(id, b);
      }
      b.idx.push(i);
    });
    const color = new THREE.Color();
    for (const b of map.values()) {
      const mesh = new THREE.InstancedMesh(getGeometry(b.key), materials[b.mat] ?? materials.trans, b.idx.length);
      mesh.castShadow = (b.mat === "plastic" || b.mat === "matte") && !b.key.startsWith("core");
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      b.idx.forEach((pi, j) => {
        // real bricks vary slightly batch to batch: +-2.5% value jitter
        const h = Math.sin(pi * 12.9898) * 43758.5453;
        const jitter = 1 + ((h - Math.floor(h)) - 0.5) * 0.05;
        mesh.setColorAt(j, color.set(parts[pi].c).convertSRGBToLinear().multiplyScalar(jitter));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.renderOrder = b.mat === "plastic" || b.mat === "matte" ? 0 : 1;
      if (b.key.startsWith("base")) mesh.castShadow = false;
      b.mesh = mesh;
    }
    return [...map.values()];
  }, [parts, materials]);

  useLayoutEffect(() => {
    for (const b of batches) {
      b.idx.forEach((pi, j) => {
        const p = parts[pi];
        if (!pose) {
          _q.setFromAxisAngle(_up, p.r);
          _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(1, 1, 1));
          b.mesh.setMatrixAt(j, _m);
          return;
        }
        const ps = pose(p, pi);
        if (!ps || ps.s <= 0.0001) {
          b.mesh.setMatrixAt(j, ZERO);
          return;
        }
        _m.compose(_p.set(ps.x, ps.y, ps.z), ps.q, _s.set(ps.sx ?? ps.s, ps.sy ?? ps.s, ps.sz ?? ps.s));
        b.mesh.setMatrixAt(j, _m);
      });
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }, [batches, parts, pose, frameKey]);

  return (
    <>
      {batches.map((b) => (
        <primitive key={b.key + b.mat} object={b.mesh} />
      ))}
    </>
  );
};
