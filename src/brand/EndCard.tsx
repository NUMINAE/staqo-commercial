import "@fontsource/unbounded/700.css";
import "@fontsource/unbounded/800.css";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/700.css";
import { AbsoluteFill, interpolate, spring, useVideoConfig } from "remotion";
import { FPS, T } from "../anim/timing";

/*
 * STAQO brand ending, set in the sky as it turns STAQO yellow. The three bars
 * of the mark drop in and snap like bricks, the wordmark rises letter by
 * letter, the tagline locks in word by word, then the whole mark gives one
 * last "click". Three layouts: wide (16:9), tall (9:16), and a middle one
 * for the square and 4:5 feed cuts.
 */
const NAVY = "#14213D";
const BARS = [
  { x: 4, y: 80, color: "#0055BF" },
  { x: 22, y: 44, color: "#F2CD37" },
  { x: 40, y: 8, color: "#C91A09" },
];
const WORD = "staqo".split("");
const TAG = "EVERYTHING STARTS WITH ONE BRICK.".split(" ");

export const EndCard: React.FC<{ t: number; creditAt?: number }> = ({ t, creditAt = T.credit }) => {
  const { width, height } = useVideoConfig();
  const aspect = width / height;
  const mode: "wide" | "mid" | "tall" = aspect >= 1.5 ? "wide" : aspect <= 0.7 ? "tall" : "mid";
  const vertical = mode === "tall";
  /** value for wide, mid and tall layouts */
  const L = <V,>(wide: V, mid: V, tall: V) => (mode === "wide" ? wide : mode === "mid" ? mid : tall);
  const W = mode === "wide" ? 1920 : 1080;
  const H = mode === "wide" ? 1080 : mode === "tall" ? 1920 : Math.round(1080 / aspect);
  const k = width / W;
  const f = (sec: number) => Math.round((t - sec) * FPS);
  const sp = (sec: number, damping = 13, mass = 0.6) => spring({ frame: f(sec), fps: FPS, config: { damping, mass, stiffness: 170 } });
  const pulse = t > T.finalClick ? 1 + 0.05 * Math.sin(Math.min(1, (t - T.finalClick) / 0.24) * Math.PI) : 1;
  const fade = (a: number, b: number) => interpolate(t, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (t < 10.1) return null;

  const mark = (
    <svg width={L(150, 124, 190)} height={L(145, 120, 184)} viewBox="0 0 124 120" style={{ overflow: "visible", filter: "drop-shadow(0 10px 16px rgba(120,70,0,0.22))" }}>
      {BARS.map((b, i) => {
        const s = sp(T.bars[i], 11, 0.5);
        // the bar that just landed gives a tiny squash, like a brick seating
        const squash = 1 - 0.08 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - T.bars[i] - 0.12) / 0.14)) * Math.PI));
        return (
          <rect
            key={i}
            x={b.x}
            y={b.y + interpolate(s, [0, 1], [-80, 0]) + (1 - squash) * 17}
            width={80}
            height={34 * squash}
            rx={14}
            fill={b.color}
            opacity={t >= T.bars[i] - 0.12 ? Math.min(1, s * 3) : 0}
          />
        );
      })}
    </svg>
  );
  const word = (
    <div style={{ display: "flex", fontFamily: "Unbounded", fontWeight: 800, fontSize: L(130, 108, 150), color: NAVY, letterSpacing: -4, lineHeight: 1 }}>
      {WORD.map((ch, i) => {
        const s = sp(T.word + i * 0.055, 14, 0.5);
        return (
          <span key={i} style={{ display: "inline-block", transform: `translateY(${interpolate(s, [0, 1], [46, 0])}px)`, opacity: Math.min(1, s * 1.6) }}>
            {ch}
          </span>
        );
      })}
    </div>
  );
  const tagWords = TAG.map((w, i) => {
    const s = sp(T.tagline + i * 0.085, 16, 0.5);
    return (
      <span key={i} style={{ display: "inline-block", opacity: s, transform: `translateY(${interpolate(s, [0, 1], [18, 0])}px) scale(${interpolate(s, [0, 1], [0.92, 1])})` }}>
        {w}
      </span>
    );
  });

  return (
    <AbsoluteFill style={{ width: W, height: H, transform: `scale(${k})`, transformOrigin: "0 0" }}>
      <div style={{ position: "absolute", top: L(46, H > 1200 ? 92 : 52, 200), left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ marginBottom: L(22, 20, 34), fontFamily: "Manrope", fontWeight: 700, fontSize: L(20, 19, 26), letterSpacing: 9, color: "rgba(20,33,61,0.62)", opacity: fade(T.bars[0] - 0.2, T.bars[0] + 0.3) }}>
          BUILD THE IMPOSSIBLE
        </div>
        <div style={{ display: "flex", flexDirection: vertical ? "column" : "row", alignItems: "center", gap: L(34, 26, 28), transform: `scale(${pulse})` }}>
          {mark}
          {word}
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            columnGap: 18,
            rowGap: 6,
            maxWidth: L(1600, 1000, 760),
            marginTop: L(32, 28, 46),
            fontFamily: "Unbounded",
            fontWeight: 700,
            fontSize: L(34, 29, 44),
            letterSpacing: 4,
            color: NAVY,
            lineHeight: 1.25,
          }}
        >
          {tagWords}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          bottom: L(26, 28, 70),
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: "Manrope",
          fontWeight: 500,
          fontSize: L(18, 18, 24),
          letterSpacing: 1.5,
          color: "rgba(20,33,61,0.6)",
          opacity: fade(creditAt + 0.2, creditAt + 0.8),
        }}
      >
        Concept film by Numinae Studio · STAQO is a fictional brand
      </div>
    </AbsoluteFill>
  );
};
