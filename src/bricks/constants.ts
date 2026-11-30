// One world unit = one stud pitch (8 mm). All dimensions follow real
// building-brick proportions so the parts read as the real thing.
export const PITCH = 1;
export const PLATE_H = 0.4; // 3.2 mm
export const BRICK_H = 1.2; // 9.6 mm
export const GAP = 0.0125; // 0.1 mm clearance per side
export const STUD_R = 0.3; // 4.8 mm diameter
export const STUD_H = 0.2125; // 1.7 mm
export const WALL = 0.15; // 1.2 mm
export const TOP = 0.125; // 1.0 mm
export const TUBE_R_OUT = 0.4069; // 6.51 mm diameter
export const TUBE_R_IN = 0.3;
export const ROD_R = 0.2; // 3.2 mm diameter (1xN underside)
export const EDGE_R = 0.022; // soft moulded edge

export const COLORS = {
  red: "#C91A09",
  yellow: "#F2CD37",
  blue: "#0055BF",
  green: "#237841",
  white: "#F4F4F0",
  black: "#1B1D22",
  lightGray: "#A3A7AB",
  darkGray: "#5E6266",
  tan: "#E4CD9E",
  orange: "#FE8A18",
  lime: "#A5CA18",
  azure: "#36AEBF",
  darkGreen: "#2C6A3E",
  interior: "#39404C",
  windowLit: "#FFD69A",
  brown: "#5F3A22",
  sand: "#D9C9A3",
  baseGreen: "#3E8A3A",
  coral: "#FF6D5A",
  transClear: "#CFE3EA",
  transBlue: "#6FB2D6",
  transYellow: "#F7E27A",
  transOrange: "#FFB347",
} as const;
