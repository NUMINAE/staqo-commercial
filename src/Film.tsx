import { ThreeCanvas } from "@remotion/three";
import { useCallback, useMemo } from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { cameraAt } from "./anim/camera";
import { lightAt } from "./anim/lighting";
import { partPose } from "./anim/pose";
import { buildSchedule } from "./anim/schedule";
import { FPS, sceneTime, smooth } from "./anim/timing";
import { EndCard } from "./brand/EndCard";
import { generateDenseCity } from "./city/dense";
import { CLASSIC } from "./city/palettes";
import type { Part } from "./city/types";
import { CameraRig } from "./scene/CameraRig";
import { FilmStage, Plinth } from "./scene/FilmStage";
import { makeFilmMaterials } from "./scene/filmMaterials";
import { Intro } from "./scene/Intro";
import { Parts } from "./scene/Parts";
import { Post } from "./scene/Post";

const PLINTH = { radius: 34, height: 2.4 };

/**
 * BUILD THE IMPOSSIBLE — the whole 13.5 s film is a pure function of the frame.
 */
export type FilmProps = {
  /** play only these [from, to] stretches of film time, back to back (the bumper) */
  edit?: [number, number][];
  /** sound file in public/ */
  audio?: string;
  /** when the "concept film" credit starts to fade in */
  creditAt?: number;
};

/** output frame -> film time, following the edit list */
const filmTimeAt = (frame: number, edit?: [number, number][]) => {
  const sec = frame / FPS;
  if (!edit) return sec;
  let acc = 0;
  for (const [a, b] of edit) {
    if (sec < acc + (b - a) - 1e-9) return a + (sec - acc);
    acc += b - a;
  }
  const [, last] = edit[edit.length - 1];
  return last;
};

export const Film: React.FC<FilmProps> = ({ edit, audio = "audio/score.wav", creditAt }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = filmTimeAt(frame, edit); // film time: camera, light, sound, titles
  const tau = sceneTime(t); // scene time: the bricks (slowed at the split)

  const parts = useMemo(() => generateDenseCity({ palette: CLASSIC, litRatio: 0.42 }), []);
  const sched = useMemo(() => buildSchedule(parts), [parts]);
  const film = useMemo(() => makeFilmMaterials(), []);
  const L = lightAt(t);
  film.update(L);
  const cam = cameraAt(t, width / height);
  const turn = smooth(8.2, 13.5, t) * 0.42;

  // camera position in the turntable's frame (the city group rotates by `turn`)
  const camLocal = useMemo(() => new THREE.Vector3(cam.px, cam.py, cam.pz).applyAxisAngle(new THREE.Vector3(0, 1, 0), -turn), [cam.px, cam.py, cam.pz, turn]);
  const pose = useCallback((p: Part, i: number) => partPose(p, sched[i], tau, camLocal), [sched, tau, camLocal]);

  return (
    <AbsoluteFill>
      <ThreeCanvas
        width={width}
        height={height}
        gl={{ antialias: false, preserveDrawingBuffer: true, stencil: false }}
        shadows={{ type: THREE.PCFShadowMap }}
        camera={{ fov: cam.fov, near: 0.3, far: 900, position: [cam.px, cam.py, cam.pz] }}
      >
        <FilmStage L={L} plinthDrop={PLINTH.height} />
        <CameraRig shot={{ pos: [cam.px, cam.py, cam.pz], target: [cam.tx, cam.ty, cam.tz], fov: cam.fov, roll: cam.roll }} />
        <group rotation={[0, turn, 0]}>
          <Plinth {...PLINTH} />
          <Parts parts={parts} materials={film.mats} pose={pose} frameKey={frame} />
          <Intro t={tau} material={film.mats.plastic} />
        </group>
        <Post
          s={{
            focus: cam.focus,
            range: cam.range,
            bokeh: cam.bokeh,
            bloom: L.bloom,
            vignette: L.vignette,
            ao: 2.6,
            aoRadius: 2.2,
            grain: 0.035,
            exposure: L.exposure,
          }}
        />
      </ThreeCanvas>
      <EndCard t={t} creditAt={creditAt} />
      <Audio src={staticFile(audio)} />
    </AbsoluteFill>
  );
};
