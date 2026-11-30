import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import type { LightState } from "../anim/lighting";
import { LOOKS } from "./looks";

/** Studio for the film: gradient sky, floor, sun, fill, sky light and the opening spotlight. */
/** shadowSize: the web city uses a smaller shadow map on phones; the film keeps 4096. */
export const FilmStage: React.FC<{ L: LightState; plinthDrop: number; shadowSize?: number }> = ({ L, plinthDrop, shadowSize = 4096 }) => {
  const { gl, scene } = useThree();
  const env = useMemo(() => {
    const look = LOOKS.brand;
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), new THREE.MeshBasicMaterial({ color: look.env.base, side: THREE.BackSide })));
    for (const p of look.env.panels) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(p.size[0], p.size[1]),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.intensity), side: THREE.DoubleSide }),
      );
      m.position.set(...p.pos);
      m.lookAt(0, 8, 0);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return t;
  }, [gl]);

  const sky = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunAmt: { value: 0 } },
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: [
        "uniform vec3 top;",
        "uniform vec3 horizon;",
        "uniform vec3 sunDir;",
        "uniform float sunAmt;",
        "varying vec3 vP;",
        "void main() {",
        "  float h = clamp(normalize(vP).y, 0.0, 1.0);",
        "  float k = pow(h, 0.55);",
        "  vec3 col = mix(horizon, top, k);",
        "  float d = max(dot(normalize(vP), normalize(sunDir)), 0.0);",
        "  vec3 sunCol = vec3(1.0, 0.72, 0.42);",
        "  col += sunCol * sunAmt * (pow(d, 6.0) * 0.35 + pow(d, 90.0) * 0.9);",
        "  col += vec3(1.0, 0.9, 0.75) * sunAmt * smoothstep(0.99955, 0.99975, d) * 6.0;",
        "  gl_FragColor = vec4(col, 1.0);",
        "}",
      ].join("\n"),
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), mat);
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    return { mesh, mat };
  }, []);

  const lights = useMemo(() => {
    const key = new THREE.DirectionalLight("#fff", 3);
    key.castShadow = true;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    const cam = key.shadow.camera as THREE.OrthographicCamera;
    cam.left = -44;
    cam.right = 44;
    cam.top = 44;
    cam.bottom = -44;
    cam.near = 1;
    cam.far = 260;
    key.shadow.bias = -0.0003;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3;
    const fill = new THREE.DirectionalLight("#fff", 1);
    fill.position.set(40, 20, -30);
    const hemi = new THREE.HemisphereLight("#fff", "#888", 0.5);
    const spot = new THREE.SpotLight("#FFF6E8", 0, 40, 0.3, 0.85, 1.2);
    spot.position.set(-3, 15, 7);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0004;
    const fog = new THREE.Fog("#fff", 100, 260);
    return { key, fill, hemi, spot, fog };
  }, [shadowSize]);

  useLayoutEffect(() => {
    sky.mat.uniforms.top.value.copy(L.bgTop);
    sky.mat.uniforms.horizon.value.copy(L.fog);
    sky.mat.uniforms.sunDir.value.copy(L.sun.dir);
    sky.mat.uniforms.sunAmt.value = L.sun.amount;
    scene.background = null;
    scene.environment = env;
    scene.environmentIntensity = L.env;
    lights.fog.color.copy(L.fog);
    lights.fog.near = L.fogNear;
    lights.fog.far = L.fogFar;
    scene.fog = lights.fog;
    lights.key.color.copy(L.key.color);
    lights.key.intensity = L.key.intensity;
    lights.key.position.copy(L.key.pos);
    lights.fill.color.copy(L.fill.color);
    lights.fill.intensity = L.fill.intensity;
    lights.hemi.color.copy(L.hemi.sky);
    lights.hemi.groundColor.copy(L.hemi.ground);
    lights.hemi.intensity = L.hemi.intensity;
    lights.spot.intensity = L.spot * 900;
    lights.spot.visible = L.spot > 0.001;
  }, [L, sky, env, scene, lights]);

  return (
    <>
      <primitive object={sky.mesh} />
      <primitive object={lights.key} />
      <primitive object={lights.key.target} position={[0, 0, 0]} />
      <primitive object={lights.fill} />
      <primitive object={lights.hemi} />
      <primitive object={lights.spot} />
      <primitive object={lights.spot.target} position={[0, 0.6, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -plinthDrop - 0.002, 0]} receiveShadow>
        <planeGeometry args={[1200, 1200]} />
        <meshStandardMaterial color={L.floor} roughness={0.82} />
      </mesh>
    </>
  );
};

/** The turntable the city stands on. */
export const Plinth: React.FC<{ radius: number; height: number }> = ({ radius, height }) => (
  <group position={[0, -height, 0]}>
    <mesh position={[0, height / 2, 0]} receiveShadow castShadow>
      <cylinderGeometry args={[radius, radius, height, 160, 1, true]} />
      <meshPhysicalMaterial color="#C91A09" roughness={0.42} clearcoat={0.15} clearcoatRoughness={0.4} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, height - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[radius, 160]} />
      <meshLambertMaterial color="#F2EFE8" />
    </mesh>
    <mesh position={[0, height, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <torusGeometry args={[radius, 0.14, 12, 160]} />
      <meshLambertMaterial color="#C91A09" />
    </mesh>
  </group>
);
