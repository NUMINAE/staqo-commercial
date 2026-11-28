/** plastic | trans | glow0..glow3 (windows that switch on) | lamp | beacon */
export type Mat = string;

export type Part = {
  k: string; // geometry key
  c: string; // colour
  m: Mat;
  x: number; // centre x
  y: number; // bottom y
  z: number; // centre z
  r: number; // rotation about y
  group: string; // which structure it belongs to
  seq: number; // build order inside the structure
  tag?: string; // animation hooks: "car", "crane", "window", "lamp", "hero"...
};

export type CityStyle = "modern" | "classic";
