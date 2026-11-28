import * as THREE from "three";
import type { LightState } from "../anim/lighting";

/*
 * Materials for the film. Window glass that will light up is the same clear
 * plastic as the rest until its group's emissive ramps up at golden hour.
 */
const WARM = new THREE.Color("#FFB866");

/* ---------------------------------------------------------------- stud logo
 * Every stud carries a small embossed STAQO wordmark, like real bricks. The
 * stud tops have planar UVs (aStud attribute); the logo texture is turned
 * into a bump on the shading normal, so it costs no geometry. */
let logoTex: THREE.CanvasTexture | null = null;
const studLogo = () => {
  if (logoTex) return logoTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "900 58px 'Arial Black', 'Helvetica Neue', Arial, sans-serif";
  g.save();
  g.translate(128, 128);
  g.scale(1, 1.35);
  g.fillText("STAQO", 0, 2);
  g.restore();
  logoTex = new THREE.CanvasTexture(c);
  logoTex.anisotropy = 8;
  logoTex.generateMipmaps = true;
  return logoTex;
};

export const applyStudLogo = (m: THREE.MeshPhysicalMaterial, strength = 1) => {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.studLogo = { value: studLogo() };
    sh.uniforms.studLogoStrength = { value: strength };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aStud;\nvarying vec3 vStud;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStud = aStud;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform sampler2D studLogo;
uniform float studLogoStrength;
varying vec3 vStud;
vec3 staqoBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 R1 = cross(vSigmaY, surf_norm);
  vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
float studH = 0.0;
if (vStud.z > 0.5) {
  studH = texture2D(studLogo, vStud.xy).a;
  vec2 dH = vec2(dFdx(studH), dFdy(studH)) * 0.9 * studLogoStrength;
  normal = staqoBump(-vViewPosition, normal, dH, faceDirection);
}`,
      )
      .replace(
        "#include <clearcoat_normal_fragment_begin>",
        `#include <clearcoat_normal_fragment_begin>
#ifdef USE_CLEARCOAT
if (vStud.z > 0.5) clearcoatNormal = normal;
#endif`,
      );
  };
  m.customProgramCacheKey = () => `stud-logo-${m.clearcoat > 0 ? "cc" : "plain"}`;
  return m;
};

/* billboard face: the STAQO mark on brand yellow */
const boardTexture = () => {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#F7CF3B";
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#14213D";
  g.fillRect(0, 0, 1024, 18);
  g.fillRect(0, 494, 1024, 18);
  const bars: [number, number, string][] = [
    [120, 300, "#0055BF"],
    [160, 228, "#F2CD37"],
    [200, 156, "#C91A09"],
  ];
  for (const [x, y, col] of bars) {
    g.fillStyle = col === "#F2CD37" ? "#FFFFFF" : col;
    g.beginPath();
    g.roundRect(x, y, 170, 62, 28);
    g.fill();
  }
  g.fillStyle = "#14213D";
  g.font = "900 190px 'Arial Black', Arial, sans-serif";
  g.textBaseline = "middle";
  g.fillText("staqo", 420, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

export const makeFilmMaterials = () => {
  const plastic = applyStudLogo(
    new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.27,
      metalness: 0,
      clearcoat: 0.5,
      clearcoatRoughness: 0.14,
      specularIntensity: 0.65,
    }),
  );
  const glass = () =>
    new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.55,
      clearcoat: 0.7,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.8,
      depthWrite: false,
      emissive: WARM.clone(),
      emissiveIntensity: 0,
    });
  const trans = glass();
  const glows = Array.from({ length: 8 }, () => glass());
  const lamp = glass();
  lamp.emissive = new THREE.Color("#FFD27A");
  const beacon = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.3, emissive: new THREE.Color("#FF2A10"), emissiveIntensity: 0 });
  const bt = boardTexture();
  const board = new THREE.MeshStandardMaterial({ map: bt, emissiveMap: bt, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0, roughness: 0.45 });
  // weathered, matte plastic for the train track: no hot glints against the low sun
  const matte = applyStudLogo(new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.85, metalness: 0, clearcoat: 0, specularIntensity: 0.15, envMapIntensity: 0.4 }), 0.6);
  const mats: Record<string, THREE.Material> = { plastic, trans, lamp, beacon, board, matte };
  glows.forEach((m, i) => (mats[`glow${i}`] = m));
  const update = (L: LightState) => {
    glows.forEach((m, i) => {
      m.emissiveIntensity = L.windows[i] * 1.1;
      m.opacity = 0.55 + L.windows[i] * 0.3;
    });
    lamp.emissiveIntensity = L.lamps * 1.5;
    lamp.opacity = 0.55 + L.lamps * 0.35;
    beacon.emissiveIntensity = L.beacon * 4;
    board.emissiveIntensity = L.lamps * 0.55;
  };
  return { mats, update };
};
