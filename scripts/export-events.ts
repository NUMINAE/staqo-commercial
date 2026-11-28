/* Writes the landing time of every part so the sound design hits the same frames as the picture. */
import { writeFileSync, mkdirSync } from "node:fs";
import { buildSchedule } from "../src/anim/schedule";
import { T } from "../src/anim/timing";
import { generateDenseCity } from "../src/city/dense";
import { CLASSIC } from "../src/city/palettes";

const parts = generateDenseCity({ palette: CLASSIC, litRatio: 0.42 });
const sched = buildSchedule(parts);
const events = parts
  .map((p, i) => ({ t: +sched[i].tLand.toFixed(4), k: p.k, group: p.group, tag: p.tag ?? "" }))
  .filter((e) => e.tag !== "core");
mkdirSync("sound", { recursive: true });
writeFileSync("sound/events.json", JSON.stringify({ T, events }, null, 0));
console.log("events", events.length);
