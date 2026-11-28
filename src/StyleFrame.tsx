import { ThreeCanvas } from "@remotion/three";
import { useMemo } from "react";
import { useVideoConfig } from "remotion";
import { generateDenseCity } from "./city/dense";
import { CLASSIC, PASTEL } from "./city/palettes";
import { CameraRig } from "./scene/CameraRig";
import { LOOKS } from "./scene/looks";
import { makeMaterials } from "./scene/materials";
import { Parts } from "./scene/Parts";
import { Post } from "./scene/Post";
import { Stage } from "./scene/Stage";

export type StyleFrameProps = { look: string };

export const StyleFrame: React.FC<StyleFrameProps> = ({ look: id }) => {
  const { width, height } = useVideoConfig();
  const look = LOOKS[id];
  const parts = useMemo(() => generateDenseCity({ palette: look.palette === "pastel" ? PASTEL : CLASSIC, litRatio: look.litRatio }), [look]);
  const mats = useMemo(() => makeMaterials(look.glow), [look]);
  return (
    <ThreeCanvas
      width={width}
      height={height}
      gl={{ antialias: false, preserveDrawingBuffer: true, stencil: false }}
      shadows
      camera={{ fov: look.shot.fov, near: 0.5, far: 800, position: look.shot.pos }}
    >
      <Stage look={look} />
      <CameraRig shot={look.shot} />
      <Parts parts={parts} materials={mats} />
      <Post s={{ focus: look.shot.focus, range: look.shot.range, bokeh: look.shot.bokeh, ...look.post }} />
    </ThreeCanvas>
  );
};
