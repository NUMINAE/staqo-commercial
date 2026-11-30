import { COLORS } from "../bricks/constants";

export type Palette = {
  name: string;
  walls: string[];
  offices: string[];
  accents: string[];
  roofs: string[];
  awnings: string[];
  base: string;
  road: string;
  walk: string;
  glass: string;
  glassAlt: string;
  tree: string[];
  pine: string;
  trunk: string;
  cars: string[];
  flowers: string[];
  path: string;
  hero: string; // colour of the very first brick
};

export const CLASSIC: Palette = {
  name: "classic",
  walls: [COLORS.red, COLORS.yellow, COLORS.blue, COLORS.white, COLORS.tan, COLORS.orange, COLORS.azure, COLORS.green, "#AA7D55", "#720E0F"],
  offices: [COLORS.white, COLORS.blue, COLORS.azure, COLORS.lightGray, COLORS.darkGray, COLORS.black],
  accents: [COLORS.white, COLORS.lightGray, COLORS.darkGray],
  roofs: [COLORS.darkGray, COLORS.lightGray, COLORS.black],
  awnings: [COLORS.red, COLORS.yellow, COLORS.blue, COLORS.green, COLORS.white, COLORS.orange],
  base: COLORS.baseGreen,
  road: COLORS.darkGray,
  walk: COLORS.lightGray,
  glass: COLORS.transBlue,
  glassAlt: COLORS.transClear,
  tree: [COLORS.green, COLORS.lime, "#4B9F4A"],
  pine: COLORS.darkGreen,
  trunk: COLORS.brown,
  cars: [COLORS.red, COLORS.yellow, COLORS.blue, COLORS.white, COLORS.orange, COLORS.azure, COLORS.green, COLORS.black],
  flowers: [COLORS.red, COLORS.yellow, COLORS.white, COLORS.coral, COLORS.orange],
  path: COLORS.tan,
  hero: COLORS.red,
};

export const PASTEL: Palette = {
  name: "pastel",
  walls: ["#C9A7E0", "#A9DDC2", "#F2B8CF", "#F6E39B", "#A9C8EC", "#FFA48F", "#F7F4EE", "#E3D3B4", "#BFE3E8"],
  offices: ["#F7F4EE", "#A9C8EC", "#BFE3E8", "#F7F4EE", "#A9DDC2"],
  accents: ["#F7F4EE", "#E6DED2"],
  roofs: ["#B6AFC6", "#F7F4EE", "#9FA9BD"],
  awnings: ["#FFA48F", "#F6E39B", "#A9DDC2", "#C9A7E0", "#F2B8CF"],
  base: "#9CC7A4",
  road: "#8F8C9B",
  walk: "#E9E3D9",
  glass: "#B8DDF0",
  glassAlt: "#E3F1F5",
  tree: ["#7FC79A", "#A6D98F", "#6FB98C"],
  pine: "#4F9A73",
  trunk: "#9B7357",
  cars: ["#FFA48F", "#F6E39B", "#A9C8EC", "#F7F4EE", "#C9A7E0", "#A9DDC2"],
  flowers: ["#FFA48F", "#F6E39B", "#F7F4EE", "#F2B8CF"],
  path: "#E3D3B4",
  hero: "#FF6F61",
};
