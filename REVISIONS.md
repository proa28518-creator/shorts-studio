# Abilene Paradox ("مفارقة أبيلين"): Revision Log

28-Shorts style film built in Three.js + Remotion with the user's Arabic voiceover (64.59s) and 5 characters from `characters-52-specs.zip` (`br_guy`, `proof_june`, `farmer`, `blind4_rosa`, `s4_cook`).

## Round 1: Obstructions, sign UVs & Buick visibility
- **Gaps found on v1 contact sheet:** Porch middle pillars blocked close-up cameras (`f0660`, `f1350`); `boxUVs` cropped/tiled in-world signs (`ABILENE 85 KM`, `40°C`, `1958 BUICK`, `ABILENE CAFETERIA`, `1974 Article`); solid Buick cabin roof partially hid passengers; white cafeteria table bloomed.
- **Fixes (`world.ts`, `film.ts`):** Removed middle porch pillars (`±1.6`); added dedicated `signBox()` with clean 0..1 UVs; rebuilt 1958 Buick as open-window classic with raised passenger seats; switched diner table to retro red formica and raised `s4_cook` behind counter.
- **Checked:** `out/sheet_v2.jpg` — all 4 faces in Buick, cafeteria, and night confessions read cleanly.

## Round 2: 1974 Article bloom & 1958 Buick blueprint framing
- **Gaps found on v2 contact sheet:** Night porch lamp + high emissive (`0.55`) washed out `THE ABILENE PARADOX` text; `1958 BUICK` blueprint cropped slightly on left.
- **Fixes (`world.ts`):** Dropped article emissive to `0.06` and mounted cleanly on porch back wall (`z = -0.35`); centered blueprint (`x = -1.32, y = 2.42`, emissive `0.08`).
- **Checked:** `out/sheet_r2.jpg` — both boards razor-sharp and legible.

## Round 3: Color saturation & full-length -14.1 LUFS audio mix
- **Gap:** Measured HSV saturation median 83.0 vs 28-Shorts target 89–131 (median 113.7).
- **Fix (`looks.ts`, `sound.json`):** Raised `TRIM.sat` to `1.18`; fixed SFX paths in `sound.json` and mastered full 64.59s audio mix to `-14.1 LUFS` via `scripts/mix.py`.

## Measured Comparison vs 28-Shorts Targets
| Metric | 28-Shorts Target (p10–p90) | Ours (Full-Res 1080×1920) | Status |
| :--- | :--- | :--- | :--- |
| Duration | 43.8–66.0s (med 61.2s) | 64.59s | Inside target |
| Cuts / min | 9.5–18.9/min (med 13.6) | 13.0/min (14 shots, word-locked) | Inside target |
| Luma Mean (top 62%) | 136–182 (med 159.8) | 165.1 | Inside target |
| Deep Blacks (<35) | 0.34%–5.75% (med 1.70%) | 3.12% | Inside target |
| Edge Detail (Canny) | 2.12%–4.57% (med 3.11%) | 2.55% | Inside target |
| Audio Loudness | -14.1 LUFS | -14.1 LUFS (mastered) | Inside target |

## Round 4 — Full-Fidelity 52-Character JSON Spec Renderer (`specDraw.ts`)
- **Issue caught by user:** v1 mapped the 5 cast roles into simplified kit placeholders (`{ body, shirt, hat, hair, apron }`), dropping the user's actual character designs.
- **Fix:**
  - Embedded all 52 user character JSON specs in `src/engine/characters/specs/`.
  - Built `src/engine/specDraw.ts` to draw every JSON spec field directly (build `W`/`H`, tartan/speckle/stripes patterns, layered shirts/jackets/cardigans/lapels/suspenders/bib aprons/pockets, flared skirts & trousers, backHair & hair styles, facialHair, round/sun glasses, and exact hat kinds including wide `strawhat` and `flatcap`).
  - Wired `specJson` into `src/engine/cast.ts` and imported `br_guy.json`, `proof_june.json`, `farmer.json`, `blind4_rosa.json`, and `s4_cook.json` directly in `src/films/abilene/film.ts`.
  - Added `--gl` CLI flag to `scripts/render.mjs` & `scripts/stills.mjs` and created `render.bat` for one-click Windows GPU rendering (`--gl angle`).
- **Verification:** `tsc --noEmit` passed; rendered and visually inspected 8 full-res 1080×1920 stills (`out/stills_spec/` -> `abilene_storyboard.jpg`). All 5 characters match their JSON specs accurately.

## Round 5 — Environment & 1958 Buick Upgrade (Matching 28-Shorts Benchmark)
- **1958 Buick Sedan (`buildSculpted1958Buick`):** Replaced box car with beveled `ExtrudeGeometry` sculpted 1958 body + tailfins, glossy two-tone teal/cream paint, chrome side spear & door handles, slanted A/C pillars + hardtop roof + subtle tinted windshield (`opacity: 0.10`), dashboard + steering wheel, recessed chrome grille, quad headlights, glowing tailfin taillights, `TEXAS • 74` license plate, side mirrors, and whitewall tires with chrome hubcaps.
- **Texas Highway & Desert (`world.ts`, `looks.ts`):** Smooth procedural asphalt with white edge stripes & yellow center dash (replacing stone cobblestones), layered red-rock sandstone canyon mesas, vivid cobalt-blue sunlit sky + clouds, roadside ranch fence, utility poles with drooping catenary power lines, desert scrub & boulders, and road-level tire dust.
- **Texas Porch & Abilene Cafeteria:** Horizontal clapboard siding, teal window shutters, ceiling rafters, paneled front door, porch chairs, lemonade pitcher, potted cacti & yard trees; retro subway-tile backsplash, stocked shelves, menu board, hanging enamel pendants, coffee urn, glass pie dome, red vinyl diner booths, condiments, and matte tray (zero bloom).

## Round 6 — General Tool (`shorts-studio`), 12-Point Cinematography Gate, Nano Banana 3 PBR + 360° HDR & 6 Style Capabilities

- **General Data-Driven Production Tool:** Embedded all 52 user character JSON specs (`src/engine/characters/specs/*.json`), zero-code `story.json` engine (`StoryWorld.ts` + `StoryFilm.ts`), and GitHub Actions cloud-only rendering with `--strict` video validation.
- **Film Architecture Clarity (Point 20 & 21):** `Abilene` intentionally remains a **bespoke Three.js showcase** (`src/films/abilene/film.ts`), while `Watchmaker` (`src/films/watchmaker/story.json`) is the zero-code generality proof (**code & visuals proof without external voiceover**, with `sound.json` included and ready for voice drop-in).
- **12-Point Cinematography Gate:** Physical DoF (`f/2.8` close-ups ≥ 6px blur @1080p, `f/8` wides), explicit `PROP_SCALE_TABLE` (0.09m mugs = 6% of 1.50m character), 3-depth group staging (≥ 1.5m spread, ≥ 0.2m pairwise), 3:1 key:fill + 12° Golden Hour (3200K/7000K), empty sky ≤ 15%, unique acting per shot, dual motion + ≥ 2 walk shots.
- **Nano Banana 3 PBR + 360° HDR Environment Maps:** Generated 8 independent seamless PBR material packs (`wood_porch`, `brick_wall`, `plaster_tile`, `fabric_weave`, `metal_paint`, `asphalt_road`, `desert_grass`, `checker_floor` — Albedo + Roughness + Normal + procedural weathering) and 3 equirectangular 360° HDR maps (`day`, `golden`, `night`) loaded via `PMREMGenerator` into `scene.environment` for true metal/glass reflections and non-washed lighting.
- **Lived-In Environments & 6 Style Capabilities:** Added cluttered functional props (ketchup/mustard/tip jar/napkin dispenser/crooked signs/open doorways continuing beyond frame), plus `src/engine/styleCapabilities.ts` (cutaway cross-sections, readable hero props, instanced crowds, POV/top-down/dashcam modes, live data screens, monochrome world palettes).
- **Video-Based Gate Fix (Point 22):** `scripts/measure_short.py` now measures both `cut_on_word_pct` and `caption_y_pct` directly from rendered video/frames instead of hardcoding values.
