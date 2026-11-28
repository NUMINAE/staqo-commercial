import { easeInOutCubic, smooth, T } from "./timing";

/** The first brick: seats with a click, rises into the light, turns slowly. */
export const heroBrickY = (t: number) => {
  const seat = 0.09 * (1 - smooth(0.32, T.seat, t)) + (t > T.seat ? 0.035 * Math.exp(-(t - T.seat) * 30) * Math.sin((t - T.seat) * 60) : 0);
  const rise = 1.25 * easeInOutCubic(smooth(T.riseStart, T.riseEnd, t));
  const bob = t > T.riseEnd ? 0.04 * Math.sin((t - T.riseEnd) * 7) : 0;
  return seat + rise + bob;
};
export const heroBrickYaw = (t: number) => 0.55 + 0.3 * easeInOutCubic(smooth(0.8, 2.0, t));
