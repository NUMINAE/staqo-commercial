import { useFrame, useThree } from "@react-three/fiber";
import { N8AOPostPass } from "n8ao";
import {
  BlendFunction,
  BloomEffect,
  ChromaticAberrationEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";

export type PostSettings = {
  focus: number;
  range: number;
  bokeh: number;
  bloom: number;
  vignette: number;
  ao: number;
  aoRadius: number;
  grain: number;
  exposure: number;
};

/**
 * Lens and film chain: ambient occlusion (contact shadows between bricks),
 * depth of field (the miniature look), bloom for practical lights, ACES
 * tone mapping, a touch of chromatic aberration, vignette and fine grain.
 * The composer renders when Remotion advances R3F, once per frame.
 * lite (web city on phones): skips ambient occlusion, depth of field,
 * chromatic aberration and grain; the colour pipeline stays the same.
 */
export const Post: React.FC<{ s: PostSettings; lite?: boolean }> = ({ s, lite = false }) => {
  const { gl, scene, camera, size } = useThree();
  const fx = useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping;
    const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    composer.addPass(new RenderPass(scene, camera));
    const ao = new N8AOPostPass(scene, camera, size.width, size.height);
    ao.configuration.aoRadius = s.aoRadius;
    ao.configuration.distanceFalloff = 1.2;
    ao.configuration.intensity = s.ao;
    ao.configuration.aoSamples = 16;
    ao.configuration.denoiseSamples = 8;
    ao.configuration.denoiseRadius = 8;
    ao.configuration.halfRes = false;
    ao.configuration.gammaCorrection = false;
    if (!lite) composer.addPass(ao);
    const dof = new DepthOfFieldEffect(camera, { worldFocusDistance: s.focus, worldFocusRange: s.range, bokehScale: s.bokeh });
    const bloom = new BloomEffect({ intensity: s.bloom, luminanceThreshold: 0.9, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.75 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0007, 0.0005), radialModulation: true, modulationOffset: 0.35 });
    const vig = new VignetteEffect({ offset: 0.28, darkness: s.vignette });
    const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
    noise.blendMode.opacity.value = s.grain;
    if (!lite) composer.addPass(new EffectPass(camera, dof));
    composer.addPass(new EffectPass(camera, bloom, tone));
    composer.addPass(lite ? new EffectPass(camera, vig) : new EffectPass(camera, ca, vig, noise));
    composer.addPass(new EffectPass(camera, new SMAAEffect()));
    return { composer, dof, bloom, vig, noise, ao };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, lite]);

  useLayoutEffect(() => {
    fx.composer.setSize(size.width, size.height);
  }, [fx, size.width, size.height]);

  useLayoutEffect(() => {
    const cof = fx.dof.cocMaterial as unknown as { worldFocusDistance: number; worldFocusRange: number };
    cof.worldFocusDistance = s.focus;
    cof.worldFocusRange = s.range;
    fx.dof.bokehScale = s.bokeh;
    fx.bloom.intensity = s.bloom;
    fx.vig.darkness = s.vignette;
    fx.noise.blendMode.opacity.value = s.grain;
    fx.ao.configuration.intensity = s.ao;
    fx.ao.configuration.aoRadius = s.aoRadius;
    gl.toneMappingExposure = s.exposure;
  }, [fx, s, gl]);

  useFrame(() => {
    fx.composer.render();
  }, 1);
  return null;
};
