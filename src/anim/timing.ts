/** One clock for picture and sound. All times in seconds. */
export const FPS = 60;
export const DURATION = 13.5;
export const FRAMES = Math.round(DURATION * FPS);

export const T = {
  seat: 0.55, // first brick seats with a click
  riseStart: 1.15,
  riseEnd: 1.85,
  split: 2.0, // brick separates
  buildStart: 4.0, // baseplates land
  heroStart: 4.45,
  heroEnd: 7.95,
  final: 8.14, // last piece (beacon) snaps
  goldenStart: 8.0,
  goldenEnd: 9.7,
  drive: 8.3,
  windows: [8.42, 8.6, 8.78, 8.96, 9.14, 9.32, 9.5, 9.68], // per-building switch-on waves
  lamps: 8.7,
  blink: 9.0,
  train: 8.3,
  brand: 10.0, // sky turns STAQO yellow for the ending
  bars: [10.3, 10.52, 10.74], // logo bars snap
  word: 10.95,
  tagline: 11.45,
  credit: 12.15,
  finalClick: 12.55,
};

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/*
 * Bullet time. Film time t drives the camera, light and sound; scene time
 * tau drives the bricks. Right after the split the bricks slow to 20 % speed
 * while the camera keeps moving, then catch up so tau === t again from 4.0 s.
 */
const REMAP = (() => {
  const a = 2.0;
  const b = 4.0;
  const n = 2000;
  const dt = (b - a) / n;
  const slow = (t: number) => smooth(2.0, 2.07, t) * (1 - smooth(2.55, 2.85, t));
  const fast = (t: number) => smooth(2.7, 3.1, t) * (1 - smooth(3.55, 3.95, t));
  // solve the catch-up gain so the scene arrives exactly at 4.0 s
  let loss = 0;
  let gainArea = 0;
  for (let i = 0; i < n; i++) {
    const t = a + (i + 0.5) * dt;
    loss += 0.8 * slow(t) * dt;
    gainArea += fast(t) * dt;
  }
  const k = loss / gainArea;
  const table = new Float64Array(n + 1);
  table[0] = a;
  for (let i = 0; i < n; i++) {
    const t = a + (i + 0.5) * dt;
    table[i + 1] = table[i] + (1 - 0.8 * slow(t) + k * fast(t)) * dt;
  }
  return { a, b, n, dt, table };
})();

export const sceneTime = (t: number) => {
  if (t <= REMAP.a || t >= REMAP.b) return t;
  const x = (t - REMAP.a) / REMAP.dt;
  const i = Math.floor(x);
  return lerp(REMAP.table[i], REMAP.table[Math.min(i + 1, REMAP.n)], x - i);
};

/** film time at which the scene reaches tau (for the sound design) */
export const filmTime = (tau: number) => {
  if (tau <= REMAP.a || tau >= REMAP.b) return tau;
  let lo = REMAP.a;
  let hi = REMAP.b;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (sceneTime(m) < tau) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};
