import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";

export type CamShot = { pos: [number, number, number]; target: [number, number, number]; fov: number; roll?: number };

/** Places the camera for the current frame (called before R3F draws). */
export const CameraRig: React.FC<{ shot: CamShot }> = ({ shot }) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.position.set(...shot.pos);
    c.up.set(Math.sin(shot.roll ?? 0), Math.cos(shot.roll ?? 0), 0);
    c.lookAt(...shot.target);
    if (c.fov !== shot.fov) {
      c.fov = shot.fov;
      c.updateProjectionMatrix();
    }
  }, [camera, shot]);
  return null;
};
