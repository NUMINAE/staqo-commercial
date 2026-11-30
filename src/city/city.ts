import { COLORS } from "../bricks/constants";
import { Builder, car, house, lamp, skyscraper, tower, tree } from "./builder";
import type { CityStyle, Mat, Part } from "./types";

/*
 * 36 x 36 stud city on four 18x18 baseplates.
 * Cells run -18..17 on x and z. Two roads cross at x=2..5 and z=2..5.
 */

export const CITY = { min: -18, max: 18 };
const inRoadX = (x: number) => x >= 2 && x <= 5;
const inRoadZ = (z: number) => z >= 2 && z <= 5;

const ground = (b: Builder) => {
  b.setGroup("baseplate");
  for (const [x, z] of [
    [-18, -18],
    [0, -18],
    [-18, 0],
    [0, 0],
  ])
    b.add("base:18:18", COLORS.baseGreen, x + 9, 0, z + 9, { y: 0 });

  // roads: dark grey plates
  b.setGroup("roads");
  for (let x = -18; x < 18; x += 4) {
    if (inRoadX(x) || inRoadX(x + 3)) continue;
    b.block("plate", x, 2, 4, 4, 0, COLORS.darkGray);
  }
  for (let z = -18; z < 18; z += 4) {
    if (inRoadZ(z) || inRoadZ(z + 3)) continue;
    b.block("plate", 2, z, 4, 4, 0, COLORS.darkGray);
  }
  b.block("plate", 2, 2, 4, 4, 0, COLORS.darkGray);
  // fill road gaps near intersection (x=-2..1 etc. covered by loop at multiples of 4 from -18)
  // lane dashes
  b.setGroup("markings");
  for (let x = -17; x < 17; x += 4) if (!inRoadX(x) && !inRoadX(x + 1)) b.block("tile", x, 3, 2, 1, 1, COLORS.white);
  for (let z = -17; z < 17; z += 4) if (!inRoadZ(z) && !inRoadZ(z + 1)) b.block("tile", 3, z, 1, 2, 1, COLORS.white);
  // zebra crossing
  for (const z of [2, 4]) b.block("tile", 7, z, 2, 1, 1, COLORS.white);
  for (const x of [2, 4]) b.block("tile", x, 7, 1, 2, 1, COLORS.white);

  // sidewalks: plate + tile, light grey
  b.setGroup("sidewalks");
  const walk = (x0: number, z0: number, w: number, d: number) => {
    const runs: [number, number, number, number][] = [];
    if (w > d) for (let x = 0; x < w; x += 4) runs.push([x0 + x, z0, Math.min(4, w - x), d]);
    else for (let z = 0; z < d; z += 4) runs.push([x0, z0 + z, w, Math.min(4, d - z)]);
    for (const [x, z, ww, dd] of runs) b.block("plate", x, z, ww, dd, 0, COLORS.lightGray);
    for (const [x, z, ww, dd] of runs) b.block("tile", x, z, ww, dd, 1, COLORS.lightGray);
  };
  walk(-18, 1, 19, 1);
  walk(7, 1, 11, 1);
  walk(-18, 6, 19, 1);
  walk(7, 6, 11, 1);
  walk(1, -18, 1, 19);
  walk(6, -18, 1, 19);
  walk(1, 7, 1, 11);
  walk(6, 7, 1, 11);
  for (const [x, z] of [
    [1, 1],
    [6, 1],
    [1, 6],
    [6, 6],
  ]) {
    b.block("plate", x, z, 1, 1, 0, COLORS.lightGray);
    b.block("tile", x, z, 1, 1, 1, COLORS.lightGray);
  }
};

export type CityOptions = { style: CityStyle; litWindows: boolean };

export const generateCity = ({ style, litWindows }: CityOptions): Part[] => {
  const b = new Builder();
  const lit = (r: () => number): Mat => (litWindows ? (r() > 0.5 ? "glow" : "trans") : "trans");
  ground(b);

  skyscraper(b, -6, -6, style, lit);

  if (style === "modern") {
    tower(b, "tower-a", -16, -16, 6, 6, 7, { wall: COLORS.red, accent: COLORS.white, glass: COLORS.transBlue, roof: COLORS.darkGray }, style, lit, 1);
    tower(b, "tower-b", -16, -7, 4, 6, 4, { wall: COLORS.yellow, accent: COLORS.white, glass: COLORS.transClear, roof: COLORS.lightGray }, style, lit, 2);
    tower(b, "tower-c", 9, -16, 6, 6, 9, { wall: COLORS.azure, accent: COLORS.white, glass: COLORS.transBlue, roof: COLORS.darkGray }, style, lit, 3);
    tower(b, "tower-d", 9, -7, 6, 6, 3, { wall: COLORS.green, accent: COLORS.white, glass: COLORS.transClear, roof: COLORS.lightGray }, style, lit, 4);
    tower(b, "tower-e", -16, 9, 6, 6, 4, { wall: COLORS.orange, accent: COLORS.white, glass: COLORS.transClear, roof: COLORS.lightGray }, style, lit, 5);
    tower(b, "tower-f", 9, 7, 6, 6, 6, { wall: COLORS.white, accent: COLORS.blue, glass: COLORS.transBlue, roof: COLORS.darkGray }, style, lit, 6);
    house(b, "house-a", 10, 14, 6, 4, COLORS.red, COLORS.darkGray, lit, 7, 1);
  } else {
    house(b, "house-a", -16, -16, 6, 6, COLORS.yellow, COLORS.red, lit, 11);
    house(b, "house-b", -16, -6, 6, 4, COLORS.white, COLORS.blue, lit, 12);
    tower(b, "fire-station", 9, -16, 6, 6, 3, { wall: COLORS.red, accent: COLORS.white, glass: COLORS.transClear, roof: COLORS.darkGray }, style, lit, 13);
    house(b, "house-c", 9, -6, 6, 4, COLORS.blue, COLORS.red, lit, 14);
    house(b, "house-d", -16, 9, 6, 4, COLORS.red, COLORS.darkGray, lit, 15);
    house(b, "house-e", -16, 14, 6, 4, COLORS.tan, COLORS.green, lit, 16);
    tower(b, "shop", 9, 7, 6, 6, 2, { wall: COLORS.white, accent: COLORS.yellow, glass: COLORS.transClear, roof: COLORS.lightGray }, style, lit, 17);
    house(b, "house-f", 10, 14, 6, 4, COLORS.yellow, COLORS.blue, lit, 18, 1);
  }

  // park (south-west block, east half) and street trees
  const trees: [number, number, "round" | "pine"][] = [
    [-8, 9, "round"],
    [-4, 10, "pine"],
    [-7, 14, "pine"],
    [-3, 15, "round"],
    [-10, 12, "round"],
    [-9, -15, "pine"],
    [-9, -10, "round"],
    [15, -9, "round"],
    [16, 13, "pine"],
    [-1, -15, "round"],
    [-2, -11, "pine"],
    [16, 8, "round"],
  ];
  trees.forEach(([x, z, k], i) => tree(b, `tree-${i}`, x, z, k, 100 + i));

  // flowers in the park
  b.setGroup("flowers");
  const fl: [number, number, string][] = [
    [-6, 11, COLORS.red],
    [-5, 12, COLORS.yellow],
    [-2, 12, COLORS.red],
    [-6, 16, COLORS.yellow],
    [-1, 9, COLORS.white],
    [-9, 15, COLORS.coral],
  ];
  for (const [x, z, c] of fl) b.add("round:1:1", c, x + 0.5, 0, z + 0.5);

  // street lamps on the sidewalks (sidewalk top = 2 plates)
  const lamps: [number, number][] = [
    [-15, 1],
    [-9, 1],
    [-3, 6],
    [-12, 6],
    [10, 1],
    [15, 6],
    [1, -14],
    [1, -8],
    [6, -12],
    [6, 10],
    [1, 13],
  ];
  lamps.forEach(([x, z], i) => lamp(b, `lamp-${i}`, x, z, 2));

  // vehicles (road top = 1 plate)
  car(b, "car-1", -13, 2, true, COLORS.red);
  car(b, "car-2", 10, 4, true, COLORS.yellow);
  car(b, "car-3", 4, 10, false, COLORS.blue);
  car(b, "bus-1", 2, -15, false, COLORS.yellow, "bus");
  car(b, "car-4", -4, 4, true, COLORS.white);

  return b.parts;
};
