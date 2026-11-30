import { ThreeCanvas } from "@remotion/three";
import { useMemo } from "react";
import { useVideoConfig } from "remotion";
import * as THREE from "three";
import { getGeometry } from "./bricks/geometry";
import { makeFilmMaterials } from "./scene/filmMaterials";

/** Close-up check of the embossed stud logo. */
export const StudTest: React.FC = () => {
  const { width, height } = useVideoConfig();
  const film = useMemo(() => makeFilmMaterials(), []);
  const mesh = useMemo(() => {
    const m = new THREE.Mesh(getGeometry("brick:2:2"), (film.mats.plastic as THREE.MeshPhysicalMaterial).clone());
    (m.material as THREE.MeshPhysicalMaterial).onBeforeCompile = (film.mats.plastic as THREE.MeshPhysicalMaterial).onBeforeCompile;
    (m.material as THREE.MeshPhysicalMaterial).color.set("#C91A09");
    return m;
  }, [film]);
  return (
    <ThreeCanvas width={width} height={height} camera={{ fov: 30, position: [1.2, 3.2, 2.0] }} onCreated={({ camera }) => camera.lookAt(0, 1.2, 0)}>
      <color attach="background" args={["#F2E6C0"]} />
      <directionalLight position={[-3, 5, 2]} intensity={3} />
      <hemisphereLight args={["#fff", "#886", 0.6]} />
      <primitive object={mesh} />
    </ThreeCanvas>
  );
};
