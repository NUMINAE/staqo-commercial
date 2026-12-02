import { Composition, Still } from "remotion";
import { Film } from "./Film";
import { FPS, FRAMES } from "./anim/timing";
import { StyleFrame } from "./StyleFrame";
import { StudTest } from "./StudTest";
import { BrandSheet } from "./brand/BrandSheet";
import { Sting, StingFilm, STING_DUR, type StingVariant } from "./sting/Sting";
import edits from "./cuts/edits.json";

/** 6 s bumper, "Brick to city": four stretches of the film, back to back */
const BUMPER = { edit: edits.bumper as [number, number][], audio: "audio/bumper.wav", creditAt: 11.35 };
const BUMPER_FRAMES = Math.round(edits.bumper.reduce((n, [a, b]) => n + (b - a), 0) * FPS);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="BuildTheImpossible" component={Film} durationInFrames={FRAMES} fps={FPS} width={1920} height={1080} />
      <Composition id="BuildTheImpossibleVertical" component={Film} durationInFrames={FRAMES} fps={FPS} width={1080} height={1920} />
      <Composition id="BuildTheImpossibleSquare" component={Film} durationInFrames={FRAMES} fps={FPS} width={1080} height={1080} />
      <Composition id="BuildTheImpossibleFeed" component={Film} durationInFrames={FRAMES} fps={FPS} width={1080} height={1350} />
      <Composition id="BumperWide" component={Film} durationInFrames={BUMPER_FRAMES} fps={FPS} width={1920} height={1080} defaultProps={BUMPER} />
      <Composition id="BumperTall" component={Film} durationInFrames={BUMPER_FRAMES} fps={FPS} width={1080} height={1920} defaultProps={BUMPER} />
      <Composition id="BumperSquare" component={Film} durationInFrames={BUMPER_FRAMES} fps={FPS} width={1080} height={1080} defaultProps={BUMPER} />
      <Composition id="BumperFeed" component={Film} durationInFrames={BUMPER_FRAMES} fps={FPS} width={1080} height={1350} defaultProps={BUMPER} />
      <Composition id="StingWide" component={StingFilm} durationInFrames={Math.round(STING_DUR * FPS)} fps={FPS} width={1920} height={1080} />
      <Composition id="StingTall" component={StingFilm} durationInFrames={Math.round(STING_DUR * FPS)} fps={FPS} width={1080} height={1920} />
      <Composition id="StingSquare" component={StingFilm} durationInFrames={Math.round(STING_DUR * FPS)} fps={FPS} width={1080} height={1080} />
      <Composition id="StingFeed" component={StingFilm} durationInFrames={Math.round(STING_DUR * FPS)} fps={FPS} width={1080} height={1350} />
      <Composition id="Preview" component={Film} durationInFrames={FRAMES} fps={FPS} width={960} height={540} />
      <Still id="StyleFrame" component={StyleFrame} width={1920} height={1080} defaultProps={{ look: "macro" }} />
      <Still id="StudTest" component={StudTest} width={1200} height={800} />
      <Still id="StingSample" component={Sting} width={1920} height={1080} defaultProps={{ variant: "flat" as StingVariant, t: 1.6 }} />
      <Still id="BrandSheet" component={BrandSheet} width={1920} height={1080} />
    </>
  );
};
