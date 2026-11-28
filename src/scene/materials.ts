import * as THREE from "three";
import type { Mat } from "../city/types";

/** ABS plastic: low roughness with a light clear-coat gives the moulded sheen. */
export const makeMaterials = (glow: number, envScale = 1): Record<Mat, THREE.Material> => {
  const plastic = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.27,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.14,
    specularIntensity: 0.65,
    envMapIntensity: envScale,
  });
  const trans = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.55,
    clearcoat: 0.7,
    clearcoatRoughness: 0.04,
    envMapIntensity: 0.8 * envScale,
    depthWrite: false,
  });
  const glowMat =
    glow > 0
      ? new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.2, 0.72).multiplyScalar(glow), transparent: true, opacity: 0.8 })
      : trans;
  return { plastic, trans, glow: glowMat };
};
