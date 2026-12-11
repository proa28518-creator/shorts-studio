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

## Round 7 (v10) — Real-Video Histogram Cut Fixes & Canny Detail Upgrade (Post-Run 48727954736)

- **Root Cause (Run 48727954736 measured 16/18 on merged MP4):**
  - `cuts_per_min = 12.04` (gate `12.5–15.0`, target `13.0–14.5`): The `14a -> 14b` split at `59.32s` stayed on the same `PORCH_EVENING` lighting and nearly identical framing, so `measure_short.py`'s 2D HSV histogram detector (`HISTCMP_CORREL < 0.72` on top 62%) did not register it as a hard cut.
  - `canny_edges_pct = 3.01%` (gate `> 3.11%`, target `>= 3.5%`): Porch close-ups had smooth low-contrast clapboard siding behind characters.
- **Exact Shot & Scene Changes (Why the Video Detector Sees Them):**
  1. **Added word-locked hard cut `06a_jerry_thinks_porch` -> `06b_jerry_buick_flash` at `21.55s` (word `"عربية"`):**
     - Split Shot 6 (`19.02s–25.94s`) directly on `"عربية"` (`W.buickWord = 21.55s`), cutting from the sunny wooden porch (`PORCH_DAY`) to a hero 3/4 tracking flash-cut of the teal 1958 Buick on the scorching Texas highway (`DESERT_HOT`), then back to `PORCH_GOLDEN` at `25.94s`.
     - **Measured HSV correlation across `06a -> 06b`: `0.3196` (`< 0.72` -> reliably detected)**, with high camera angle keeping empty sky `< 8%`.
  2. **Redesigned `14a_harvey_names_paradox` -> `14b_paradox_payoff_hold` at `59.32s` (word `"أربعة"`):**
     - Created new `PARADOX_FINALE` look (`src/films/abilene/looks.ts`) — crisp cool indigo-teal twilight (`keyColor: '#9ad8ff'`, `hemiSky: '#58c0ff'`, `lamp: 0.06`, `warm: -0.14`) contrasted against warm amber `PORCH_EVENING` (`lamp: 0.68`) in `14a`, paired with a 3/4 side camera angle tucked under the porch roof (`empty sky = 0%`).
     - **Measured HSV correlation across `14a -> 14b`: `-0.0472` (`< 0.72` -> reliably detected)**.
  3. **Real Architectural & Surface Edge Detail (`src/films/abilene/world.ts`, `looks.ts`):**
     - Upgraded `makeClapboardMaterial()` with deeper plank lap bevel shadows, horizontal wood grain streaks, vertical board seams, and nail heads.
     - Added readable vintage `"COLEMAN, TEXAS • JULY 1974 / ROUTE 84 -> ABILENE"` framed map plaque (`x = +1.85`) and a wooden porch wall shelf with 4 mason jars & spice tins (`x = -2.05`) behind close-up character positions.
     - Tuned micro-edge `ink: 0.40`, `contrast: 1.10–1.11`, and night `lift: 0.142–0.145` (keeping deep blacks safely `< 5.75%`).
- **Real-Video Verification (`measure_short.py --film abilene --video out/abilene_v10_verify.mp4 --strict`, 1080×1920 merged MP4):**
  - `cuts_per_min`: **13.85** (15 detected shots / 14 hard cuts, up from 12.04 — **PASS**)
  - `canny_edges_pct`: **4.02%** (up from 3.01%, `+0.91%` margin above `3.11%` — **PASS**)
  - `max_empty_sky_pct`: **12.08%** (preserved `<= 15.0%` — **PASS**)
  - Preserved: Creatorize acting system (`acting.ts`, `specDraw.ts`, `cast.ts`), `timeout-minutes: 60` + `--concurrency 4` in `render-fleet.yml`, and `scripts/merge_shards.py`.

## Round 8 (v11) — Deep Blacks Shadow-Floor Lift (`looks.ts` Only, Post-Run 48812237100)

- **Root Cause (Run 48812237100 measured 17/18 on merged 30fps MP4):**
  - All v10 fixes passed (`cuts_per_min = 13.9`, `canny_edges_pct = 3.99%`, `cut_on_word_pct = 100.0%`, `max_empty_sky_pct = 12.11%`).
  - Only `deep_blacks_pct = 6.61%` failed (limit `<= 5.75%`, target `<= 5.0%`). Per-frame video profiling showed `PARADOX_FINALE` (`14b_paradox_payoff_hold`, frames `60.0s–64.5s`) had `29%–31.4%` pixels `< 35`, and `PORCH_EVENING` (`42.5s–52.5s`) had `8.6%–16.5%` pixels `< 35`.
- **Exact Changes (`src/films/abilene/looks.ts` ONLY — zero changes to `film.ts`, `world.ts`, cuts, camera angles, sky, or Creatorize acting):**
  - **`PARADOX_FINALE` (affects Shot `14b_paradox_payoff_hold`, `59.32s–64.79s`):** Raised shadow floor (`lift: 0.145 -> 0.218`, `hemiGround: '#1f364c' -> '#4a7094'`, `hemi: 0.88 -> 1.32`, `env: 1.02 -> 1.26`, `lamp: 0.06 -> 0.10`, `contrast: 1.11 -> 1.04`) while keeping cool blue-teal hue (`warm: -0.14`, `liftTint: [0.76, 0.96, 1.22]`). Measured `14a -> 14b` HSV correlation = **`-0.0198`** (`< 0.72` -> cut preserved 100%).
  - **`PORCH_EVENING` (affects Shots `10`, `11`, `12`, `13`, `14a`, `38.05s–59.32s`):** Raised shadow floor (`lift: 0.142 -> 0.188`, `hemiGround: '#2c294a' -> '#4c4a78'`, `hemi: 0.78 -> 1.06`, `contrast: 1.10 -> 1.05`).
  - **`PORCH_GOLDEN` (affects Shots `07`, `08`, `25.94s–32.84s`):** Raised `lift: 0.102 -> 0.148`, `hemiGround: '#6c4d52' -> '#88666a'`, `contrast: 1.11 -> 1.06`.
  - **`PORCH_DAY` (affects Shots `03`, `04`, `05`, `06a`, `6.14s–21.55s`):** Raised `lift: 0.102 -> 0.132`, `contrast: 1.11 -> 1.07`.
- **Real-Video Verification (`measure_short.py --film abilene --video out/abilene_v11_verify.mp4 --strict`, 1080×1920 merged MP4):**
  - `deep_blacks_pct`: **`1.17%`** (down from `6.61%`, huge margin below `5.0%` target & `5.75%` gate — **PASS**)
  - `cuts_per_min`: **`13.85`** (**PASS**)
  - `canny_edges_pct`: **`3.87%`** (**PASS**, `+0.76%` margin above `3.11%`)
  - `luma_mean`: **`152.25`** (**PASS**, dead-center inside `142–176`)
  - `max_empty_sky_pct`: **`12.11%`** (**PASS**)
  - `cut_on_word_pct`: `100.0%` at 30fps (`film.ts` cut timestamps untouched from Fleet Run `48812237100`).
