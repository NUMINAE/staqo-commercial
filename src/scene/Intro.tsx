import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { heroBrickY, heroBrickYaw } from "../anim/hero";
import { smooth, T } from "../anim/timing";
import { getGeometry } from "../bricks/geometry";
import { applyStudLogo } from "./filmMaterials";

/*
 * Scene 1-2 hero: one red 2x4 brick seats with a click, rises into the light,
 * then separates into its eight 1x1 components which burst outward, followed
 * by a soft shockwave ring.
 */
const RED = new THREE.Color("#C91A09").convertSRGBToLinear();
const CELLS: [number, number][] = [];
for (const x of [-0.5, 0.5]) for (const z of [-1.5, -0.5, 0.5, 1.5]) CELLS.push([x, z]);


export const Intro: React.FC<{ t: number; material: THREE.Material }> = ({ t, material }) => {
  const objs = useMemo(() => {
    const brick = new THREE.Mesh(getGeometry("brick:4:2"), applyStudLogo((material as THREE.MeshPhysicalMaterial).clone()));
    (brick.material as THREE.MeshPhysicalMaterial).color.copy(RED);
    brick.castShadow = true;
    brick.receiveShadow = true;
    const shards = new THREE.InstancedMesh(getGeometry("brick:1:1"), applyStudLogo((brick.material as THREE.MeshPhysicalMaterial).clone()), 8);
    shards.castShadow = true;
    shards.frustumCulled = false;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.035, 8, 96),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.6), transparent: true, depthWrite: false }),
    );
    ring.rotation.x = Math.PI / 2;
    const dirs = CELLS.map(([x, z], i) => {
      const v = new THREE.Vector3(x * 1.6, 0.55 + (i % 3) * 0.25, z * 0.9).normalize();
      return { v, axis: new THREE.Vector3(Math.sin(i * 7), Math.cos(i * 3), Math.sin(i * 5)).normalize(), spin: 4 + (i % 4) * 2 };
    });
    return { brick, shards, ring, dirs };
  }, [material]);

  useLayoutEffect(() => {
    const { brick, shards, ring, dirs } = objs;
    const y = heroBrickY(t);
    const yaw = heroBrickYaw(Math.min(t, T.split));
    brick.visible = t < T.split;
    brick.position.set(0, y, 0);
    brick.rotation.set(0, yaw, 0);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qs = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    shards.visible = t >= T.split && t < 4;
    const dt = Math.max(0, t - T.split);
    CELLS.forEach(([cx, cz], i) => {
      const base = new THREE.Vector3(cx, 0, cz).applyQuaternion(yawQ);
      const d = dirs[i];
      const k = 0.75;
      const travel = (24 * (1 - Math.exp(-k * dt))) / k;
      const crack = smooth(0, 0.08, dt) * 0.12; // a hair-line opening first
      p.copy(base).addScaledVector(new THREE.Vector3(cx, 0, cz).applyQuaternion(yawQ).normalize(), crack);
      p.addScaledVector(d.v.clone().applyQuaternion(yawQ), smooth(0.05, 0.12, dt) * travel);
      p.y += y;
      q.copy(yawQ);
      qs.setFromAxisAngle(d.axis, d.spin * Math.max(0, dt - 0.06));
      q.multiply(qs);
      const sc = 1 - smooth(1.2, 1.7, dt);
      m.compose(p, q, s.set(sc, sc, sc));
      shards.setMatrixAt(i, m);
    });
    shards.instanceMatrix.needsUpdate = true;

    const rk = smooth(T.split, T.split + 0.7, t);
    ring.visible = t > T.split && rk < 1;
    ring.position.set(0, y + 0.6, 0);
    ring.scale.setScalar(1 + rk * 34);
    (ring.material as THREE.MeshBasicMaterial).opacity = (1 - rk) * 0.9;
  }, [objs, t]);

  return (
    <>
      <primitive object={objs.brick} />
      <primitive object={objs.shards} />
      <primitive object={objs.ring} />
    </>
  );
};
