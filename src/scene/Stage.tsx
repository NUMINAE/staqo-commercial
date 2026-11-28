import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import type { LookConfig } from "./looks";

const gradientTexture = (top: string, bottom: string) => {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** A virtual photo studio for reflections: dim room + emissive softbox panels. */
const buildEnvScene = (look: LookConfig) => {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(120, 32, 16),
    new THREE.MeshBasicMaterial({ color: look.env.base, side: THREE.BackSide }),
  );
  s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: look.floor }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.5;
  s.add(floor);
  for (const p of look.env.panels) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(p.size[0], p.size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.intensity), side: THREE.DoubleSide }),
    );
    m.position.set(...p.pos);
    m.lookAt(0, 8, 0);
    s.add(m);
  }
  return s;
};

export const Stage: React.FC<{ look: LookConfig }> = ({ look }) => {
  const { gl, scene } = useThree();
  const env = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(buildEnvScene(look), 0.02).texture;
    pm.dispose();
    return t;
  }, [gl, look]);
  const bg = useMemo(() => gradientTexture(look.bgTop, look.bgBottom), [look.bgTop, look.bgBottom]);

  useLayoutEffect(() => {
    scene.environment = env;
    scene.environmentIntensity = look.env.intensity;
    scene.background = bg;
    scene.fog = new THREE.Fog(look.fog, look.fogNear, look.fogFar);
  }, [scene, env, bg, look]);

  const keyLight = useMemo(() => {
    const l = new THREE.DirectionalLight(look.key.color, look.key.intensity);
    l.castShadow = true;
    l.shadow.mapSize.set(4096, 4096);
    const c = l.shadow.camera as THREE.OrthographicCamera;
    const s = look.key.size;
    c.left = -s;
    c.right = s;
    c.top = s;
    c.bottom = -s;
    c.near = 1;
    c.far = 300;
    l.shadow.bias = -0.0003;
    l.shadow.normalBias = 0.03;
    l.shadow.radius = look.key.radius;
    return l;
  }, [look]);

  const floorY = look.plinth ? -look.plinth.height : 0;
  return (
    <>
      <primitive object={keyLight} position={look.key.pos} />
      <primitive object={keyLight.target} position={[0, 0, 0]} />
      <directionalLight color={look.fill.color} intensity={look.fill.intensity} position={look.fill.pos} />
      <hemisphereLight args={[look.hemi.sky, look.hemi.ground, look.hemi.intensity]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY - 0.001, 0]} receiveShadow>
        <planeGeometry args={[1000, 1000]} />
        <meshStandardMaterial color={look.floor} roughness={look.floorRough} metalness={0} />
      </mesh>
      {look.plinth ? (
        <group position={[0, -look.plinth.height, 0]}>
          <mesh position={[0, look.plinth.height / 2, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[look.plinth.radius, look.plinth.radius, look.plinth.height, 128, 1, true]} />
            <meshPhysicalMaterial color={look.plinth.side} roughness={0.35} clearcoat={0.5} />
          </mesh>
          <mesh position={[0, look.plinth.height - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[look.plinth.radius, 128]} />
            <meshPhysicalMaterial color={look.plinth.top} roughness={0.5} clearcoat={0.3} />
          </mesh>
          <mesh position={[0, look.plinth.height + 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[look.plinth.radius, 0.12, 12, 128]} />
            <meshPhysicalMaterial color={look.plinth.side} roughness={0.3} />
          </mesh>
        </group>
      ) : null}
    </>
  );
};
