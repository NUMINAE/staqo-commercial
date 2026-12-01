# BUILD THE IMPOSSIBLE — STAQO

A 13.5-second 3D commercial made entirely in code, in 16:9 and 9:16. A single red brick seats on a turntable and separates into its eight pieces in bullet time. Streams of about 3,600 procedurally modelled bricks pour back in along the paths those pieces opened, and snap together into a miniature city with an raised train. The sun sets behind the skyline, windows switch on in a wave, and the sky turns STAQO yellow as the brand card locks in: **"EVERYTHING STARTS WITH ONE BRICK."**

[![BUILD THE IMPOSSIBLE — watch the film](docs/frames/sunset-reveal.jpg)](https://numinae.github.io/staqo-commercial/)

▶ **[Watch the film](https://numinae.github.io/staqo-commercial/)** (16:9 and 9:16) · Masters: [1080p60](https://github.com/NUMINAE/staqo-commercial/releases/download/v1.0/build-the-impossible.mp4) · [vertical](https://github.com/NUMINAE/staqo-commercial/releases/download/v1.0/build-the-impossible-9x16.mp4) · [all files](https://github.com/NUMINAE/staqo-commercial/releases/tag/v1.0)

| | | |
|---|---|---|
| ![Top-down grid assembly](docs/frames/top-down-grid.jpg) | ![Embossed STAQO logo on the studs](docs/frames/stud-logo-closeup.jpg) | ![End frame](docs/frames/end-frame-16x9.jpg) |

> Concept film by **Numinae Studio**. STAQO is a fictional brand created for this piece. The bricks are original procedural geometry following generic interlocking-brick proportions; no third-party models, footage, logos or music are used.

| | |
|---|---|
| Output | 1920×1080 and 1080×1920 · 60 fps · H.264 + AAC · 13.5 s |
| Stack | Remotion 4 · React 19 · React Three Fiber / Three.js · GSAP · postprocessing + N8AO · Python/NumPy for audio |
| Renders | `renders/` — 1080p60 masters in 16:9 and 9:16; `renders/web/` — web copies for the watch page |

## Storyboard

| Time | Scene | What happens |
|---|---|---|
| 0–2 s | **The first brick** | STAQO-yellow studio, a spotlight on one red 2×4 brick with STAQO embossed on every stud. It seats with a click and rises into the light while the musical hook is first whispered. |
| 2–4 s | **Bullet time** | The brick separates into its eight 1×1 pieces. Time slows to 20 % while the camera keeps moving, then snaps back. Streams of bricks pour in, each from one of the eight directions the pieces flew. The camera rises over the turntable. |
| 4–8 s | **Building the city** | Top-down: baseplates thud down and the street grid snaps together. The camera dives into the street while walls rise, and the tower grows ahead. Then it climbs out as the raised train loop and train assemble around the city. |
| 8–10 s | **Sunset reveal** | The last piece snaps onto the tower and the hook plays in full. The sun sets behind the skyline and windows switch on in a wave from the tower outward. Street lamps light, traffic drives, the train starts its loop and the crane slews with a red brick on its hook. |
| 10–13.5 s | **Brand ending** | The sky turns STAQO yellow. The whole city rests on its turntable as the three bars snap in (playing the first three notes of the hook), the wordmark lands on the long note, the tagline locks in, and a final click resolves home. |

## How it works

**Procedural bricks** (`src/bricks/geometry.ts`). Each brick is one closed rounded shell with an open underside, a cavity, and the tubes or rods that grip the studs below. One world unit is one stud pitch (8 mm), and every part uses real interlocking-brick proportions: 9.6 mm bricks, 3.2 mm plates, 4.8 mm studs with a chamfered top edge, 1.2 mm walls, hollow undersides with 6.51 mm tubes (2×N parts) or 3.2 mm rods (1×N), and 0.1 mm clearance. Part families: bricks, plates, tiles, baseplates, round bricks/plates, cones, 45° slopes, bars, wheels. Geometry is built once per shape and shared. Stud tops carry planar UVs (`aStud`); a shader patch turns a STAQO logo texture into a bump, so every stud shows the embossed brand at zero geometry cost.

**Instancing** (`src/scene/Parts.tsx`). The city is rendered as about 110 `InstancedMesh` batches (one per shape × material), with per-instance colour and a ±2.5% value jitter like real moulding batches. A frame's pose for all ~3,500 parts is computed in a layout effect before Remotion asks R3F to draw.

**The city** (`src/city/`). A 40×40-stud downtown on four baseplates, each block with its own colour character, plus a rooftop STAQO billboard and an raised train loop on the turntable. Blocks are cut into 4–8-stud lots by binary space partition, and every lot gets a building:
- office towers: glass bands, mullions, floor bands, set-back crowns
- brick buildings: shopfronts, doors, striped awnings
- gabled houses with stepped 45° slope roofs

Walls are laid in staggered bond with interlocking corners. Roofs get water tanks, AC units, antennas, solar tiles or gardens. Also included: a hero tower, a construction site with a working crane, a park with a fountain, pond and benches, street lamps, traffic lights, hydrants and traffic. There are two palettes (classic, pastel).

**Choreography** (`src/anim/`):
- `timing.ts`: one clock shared by picture and sound.
- `timing.ts` also holds the **bullet-time remap**: film time drives camera, light and sound, and scene time drives the bricks. Scene time drops to 20 % right after the split, then catches up exactly at 4.0 s.
- `schedule.ts`: gives every part a landing time. Structures build in their own order, starting in waves from the centre; the blocks along the camera's street build first. Every structure gets one **stream**: its bricks share a path that starts in one of the eight directions the first brick's pieces flew, staggered by build order so they arrive as a ribbon. They come in high, drop onto their seat and settle with a tiny bounce.
- `pose.ts`: evaluates that path per frame, plus traffic (with rolling wheels), the train circling on its raised loop, crane slewing and interior cores that grow with their building.
- `camera.ts`: the camera is a paused **GSAP** timeline seeked to each frame, so renders are deterministic.
- `lighting.ts`: drives the whole lighting rig: studio → sunset (sun disc in a world-space sky dome, low sun, long shadows) → STAQO-yellow ending. Windows switch on in eight waves rippling out from the tower, and the tower lights floor by floor.

**Look** (`src/scene/`). Lighting:
- custom PMREM studio environment with softbox panels for the plastic reflections
- shadowed sun, cool sky fill and hemisphere light
- world-space sky dome blended into fog
- spotlight for the opening

Post chain: N8AO ambient occlusion → depth of field (miniature look) → bloom → ACES tone mapping → slight chromatic aberration, vignette and grain → SMAA.

**Sound** (`sound/synth.py`). A five-note hook (D–F♯–A–B–A) runs through the film. It's whispered on the rise, played on mallets during the build and in full on bells when the last piece lands; the logo bars play its first three notes and the wordmark lands on the long one. Whooshes pan with the camera moves, and bullet time drops into a low swell. Every sound is synthesized: plastic clicks (transient + two resonant modes + body), thumps, swept whooshes, risers, mallets, plucks, bells, pads, kick and hats. Then a convolution reverb, glue compression and loudness normalization to −14 LUFS. `scripts/export-events.ts` writes the landing time of every brick to `sound/events.json`, so each snap you hear is a part landing on that frame; density-aware gain keeps the brick rain from clipping.

## Run it

Requirements: Node 20+, ffmpeg, and Python 3.10+ with `numpy scipy pyloudnorm` (only needed to rebuild the sound; `public/audio/score.wav` is included).

```bash
npm install
npm run dev                  # Remotion Studio: BuildTheImpossible, BuildTheImpossibleVertical, Preview, StyleFrame, BrandSheet, StudTest

# final renders, with audio
npm run render               # → renders/build-the-impossible.mp4        (1920×1080, 60 fps)
npm run render:vertical      # → renders/build-the-impossible-9x16.mp4   (1080×1920, 60 fps)

# rebuild the soundtrack after changing any timing
npm run sound
```

**GPU.** `remotion.config.ts` uses `angle`, which renders on the graphics card, on Windows and macOS, and `swangle` (software) on headless Linux. Override with `REMOTION_GL=angle|vulkan|egl|swangle`. On a CPU-only cloud machine one 1080p render took about 90 minutes; on a desktop GPU expect a small fraction of that. If a GPU render times out, lower parallel frames with `--concurrency=2`.

`scripts/render.sh final|vertical|preview` does a resumable chunked render (bash, for Linux/macOS/WSL).

## Project layout

```
src/
  Film.tsx               the commercial (pure function of the frame)
  Root.tsx               compositions
  anim/                  timing, schedule, poses, GSAP camera, lighting timeline
  brand/                 STAQO end card + brand-name sheet
  city/                  builder primitives, dense city generator, palettes
  bricks/                brick constants + procedural geometry
  scene/                 instanced parts, stage, turntable, intro, post chain, looks
  StyleFrame.tsx         look-development stills
scripts/                 event export, chunked render
sound/                   synth.py + events.json
public/audio/score.wav   generated soundtrack
renders/                 preview and final video
```

## Look development

The style frames used to choose the direction live in `docs/look-development/`: the four looks (cinematic macro, STAQO brand world, soft pastel, golden hour) and the three brand-name options. The film mixes the brand-world set, macro street shots and the golden-hour ending. The look stills can be re-rendered from the `StyleFrame` composition with `--props='{"look":"brand"}'`.

## Credits

Concept, direction and code: Numinae Studio. Built with [Remotion](https://www.remotion.dev) (check its license for company use), [three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs), [GSAP](https://gsap.com), [postprocessing](https://github.com/pmndrs/postprocessing) and [N8AO](https://github.com/N8python/n8ao). Fonts: Unbounded and Manrope (SIL Open Font License) via Fontsource.
