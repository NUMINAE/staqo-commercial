import "@fontsource/unbounded/700.css";
import "@fontsource/unbounded/800.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/800.css";
import { AbsoluteFill } from "remotion";

const NAVY = "#14213D";
const RED = "#C91A09";
const YEL = "#F2CD37";
const BLUE = "#0055BF";

const Stud: React.FC<{ cx: number; cy: number; r: number; fill: string; shade: string }> = ({ cx, cy, r, fill, shade }) => (
  <g>
    <circle cx={cx} cy={cy + r * 0.16} r={r} fill={shade} />
    <circle cx={cx} cy={cy} r={r} fill={fill} />
    <ellipse cx={cx - r * 0.25} cy={cy - r * 0.3} rx={r * 0.4} ry={r * 0.22} fill="#fff" opacity={0.35} />
  </g>
);

/** NUBBO — a 2x2 brick seen from above + soft lowercase wordmark */
export const NubboMark: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 26 * scale }}>
    <svg width={120 * scale} height={120 * scale} viewBox="0 0 120 120">
      <rect x="4" y="10" width="112" height="106" rx="26" fill="#C9A21E" />
      <rect x="4" y="4" width="112" height="106" rx="26" fill={YEL} />
      {[34, 86].map((x) => [34, 82].map((y) => <Stud key={`${x}${y}`} cx={x} cy={y - 3} r={17} fill="#FFDB55" shade="#C9A21E" />))}
    </svg>
    <div style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 104 * scale, color: NAVY, letterSpacing: -3 * scale, lineHeight: 1 }}>nubbo</div>
  </div>
);

/** BRIKKA — isometric red brick + confident uppercase wordmark */
export const BrikkaMark: React.FC<{ scale?: number }> = ({ scale = 1 }) => {
  // isometric 2x4 brick
  const top = "60,8 118,38 60,68 2,38";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 24 * scale }}>
      <svg width={124 * scale} height={124 * scale} viewBox="0 0 120 120">
        <polygon points="2,38 60,68 60,112 2,82" fill="#9E1406" />
        <polygon points="60,68 118,38 118,82 60,112" fill="#B51708" />
        <polygon points={top} fill={RED} />
        {[
          [60, 22],
          [83, 34],
          [37, 34],
          [60, 46],
        ].map(([x, y]) => (
          <g key={`${x}${y}`}>
            <ellipse cx={x} cy={y + 5} rx={11} ry={6} fill="#9E1406" />
            <rect x={x - 11} y={y - 1} width={22} height={6} fill="#9E1406" />
            <ellipse cx={x} cy={y - 1} rx={11} ry={6} fill="#E0301E" />
          </g>
        ))}
      </svg>
      <div style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 92 * scale, color: BLUE, letterSpacing: 2 * scale, lineHeight: 1 }}>BRIKKA</div>
    </div>
  );
};

/** STAQO — three stacked rounded bricks stepping up + lowercase wordmark */
export const StaqoMark: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 26 * scale }}>
    <svg width={124 * scale} height={120 * scale} viewBox="0 0 124 120">
      <rect x="4" y="80" width="80" height="34" rx="14" fill={BLUE} />
      <rect x="22" y="44" width="80" height="34" rx="14" fill={YEL} />
      <rect x="40" y="8" width="80" height="34" rx="14" fill={RED} />
    </svg>
    <div style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 104 * scale, color: "#111318", letterSpacing: -4 * scale, lineHeight: 1 }}>staqo</div>
  </div>
);

const Card: React.FC<{ file: string; name: string; note: string; children: React.ReactNode }> = ({ file, name, note, children }) => (
  <div
    style={{
      flex: "1 1 0",
      minWidth: 0,
      background: "#FFFFFF",
      borderRadius: 40,
      boxShadow: "0 30px 60px rgba(20,25,40,0.10), 0 4px 12px rgba(20,25,40,0.06)",
      display: "flex",
      flexDirection: "column",
      padding: "56px 48px 44px",
    }}
  >
    <div style={{ fontFamily: "Manrope", fontWeight: 800, fontSize: 22, color: "#8A8F98", letterSpacing: 3 }}>{file}</div>
    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", transform: "scale(0.7)" }}>{children}</div>
    <div style={{ height: 2, background: "#EEECE7", margin: "0 0 28px" }} />
    <div style={{ fontFamily: "Unbounded", fontWeight: 700, fontSize: 17, color: "#14213D", letterSpacing: 1.2, textAlign: "center" }}>
      EVERYTHING STARTS WITH ONE BRICK.
    </div>
    <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 24, color: "#5B616B", textAlign: "center", marginTop: 22, lineHeight: 1.4 }}>
      <b style={{ color: "#14213D" }}>{name}</b> — {note}
    </div>
  </div>
);

export const BrandSheet: React.FC = () => (
  <AbsoluteFill style={{ background: "#F2EFE9", padding: 72, display: "flex", flexDirection: "column", gap: 48 }}>
    <div style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 44, color: "#14213D" }}>
      Brand name options <span style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 28, color: "#7A808A" }}>· BUILD THE IMPOSSIBLE · concept film by Numinae Studio</span>
    </div>
    <div style={{ flex: 1, display: "flex", gap: 40 }}>
      <Card file="brand-01-nubbo" name="NUBBO" note="from “nub”, the stud on top of every brick. Friendly and soft, the most playful of the three.">
        <NubboMark />
      </Card>
      <Card file="brand-02-brikka" name="BRIKKA" note="says “brick” right away. Bold and classic, closest to a big toy-brand feel.">
        <BrikkaMark />
      </Card>
      <Card file="brand-03-staqo" name="STAQO" note="from “stack”. The most modern and design-led; the mark is the build itself.">
        <StaqoMark />
      </Card>
    </div>
  </AbsoluteFill>
);
