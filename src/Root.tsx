import { Composition, Still } from "remotion";
import { Film } from "./Film";
import { FPS, FRAMES } from "./anim/timing";
import { StyleFrame } from "./StyleFrame";
import { StudTest } from "./StudTest";
import { BrandSheet } from "./brand/BrandSheet";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="BuildTheImpossible" component={Film} durationInFrames={FRAMES} fps={FPS} width={1920} height={1080} />
      <Composition id="BuildTheImpossibleVertical" component={Film} durationInFrames={FRAMES} fps={FPS} width={1080} height={1920} />
      <Composition id="Preview" component={Film} durationInFrames={FRAMES} fps={FPS} width={960} height={540} />
      <Still id="StyleFrame" component={StyleFrame} width={1920} height={1080} defaultProps={{ look: "macro" }} />
      <Still id="StudTest" component={StudTest} width={1200} height={800} />
      <Still id="BrandSheet" component={BrandSheet} width={1920} height={1080} />
    </>
  );
};
