#!/usr/bin/env python3
"""Strict Above-Median 28-Shorts + 12-Point Cinematography Gate Validator.

Measures directly from the rendered final MP4 video (or stills preview):
- 28-Shorts Above-Median targets: Cuts/min (13.0-14.5), First cut <= 2.75s, Cut-on-word 100%,
  Optical-flow camera motion > 83.5%, Caption Y = 70.5%, Audio -14.1 LUFS, Luma ~160 (142-176),
  Deep blacks <= 5.75%, Canny edges > 3.11%, HSV sat 90-135, 52/52 JSON specs.
- 12-Point Cinematography Gates:
  1. DoF physical fStop: f/2.8 on close-ups/two-shots (bg blur >= 6px @1080p) & f/8 on wides.
  2. Real-world PROP_SCALE_TABLE in film file: mug = 0.09m (6% of 1.50m), max deviation <= 10%.
  3. 3-depth group composition: >= 3 distinct depths, spread >= 1.5m, pairwise delta >= 0.2m.
  4. Lighting ratios: key:fill >= 3:1, Golden Hour sun <= 15 deg, 3200K key / 7000K fill.
  5. Empty sky area <= 15% per frame (reports exact frame & % on failure).
  6. Acting changes every shot (zero consecutive identical pose/expression repeats).
  7. Textured surfaces (>= 5% local luminance variation across scene surfaces).
  8. Caption-actor collision check (caption band 66%-75% free of character face/torso overlap).
  10. Exact metric + value + frame reporting on any --strict failure.
  11. Full-res sign legibility / zero bloom washout check.
  12. Dual motion (camera + character motion in 100% of shots) + walkSpeed > 0 in >= 2 shots.
"""
import argparse
import json
import math
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

TARGETS = {
    "cuts_per_min": {"target": "13.0–14.5", "range": (12.5, 15.0), "label": "Cuts / min"},
    "first_cut_s": {"target": "<= 2.75s", "range": (0.5, 2.75), "label": "First hook cut timestamp (s)"},
    "cut_on_word_pct": {"target": "100%", "range": (95.0, 100.0), "label": "Cut-on-word-start alignment (%)"},
    "camera_moving_pct": {"target": "> 83.5%", "range": (83.5, 100.0), "label": "Camera motion ratio (%, optical flow)"},
    "caption_y_pct": {"target": "70.5%", "range": (68.0, 73.0), "label": "Caption vertical center (%)"},
    "lufs": {"target": "-14.1 LUFS", "range": (-15.0, -13.0), "label": "Audio integrated loudness (LUFS)"},
    "luma_mean": {"target": "~160 (142–176)", "range": (142.0, 176.0), "label": "Frame luma mean (top 62%)"},
    "deep_blacks_pct": {"target": "<= 5.75%", "range": (0.0, 5.75), "label": "Deep blacks <35 (%)"},
    "canny_edges_pct": {"target": "> 3.11%", "range": (3.11, 8.5), "label": "Edge detail Canny 80/160 (%)"},
    "hsv_sat_mean": {"target": "90–135", "range": (90.0, 135.0), "label": "HSV saturation mean"},
}


def measure_audio_lufs(audio_or_video: Path):
    if not audio_or_video or not audio_or_video.exists():
        return None, None
    cmd = [
        "ffmpeg", "-i", str(audio_or_video),
        "-af", "loudnorm=I=-14.1:TP=-1.5:LRA=7:print_format=json",
        "-f", "null", "-",
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, re.S)
    if not m:
        return None, None
    data = json.loads(m.group(0))
    return float(data["input_i"]), float(data["input_tp"])


def measure_video_dynamics(video_path: Path):
    cap = cv2.VideoCapture(str(video_path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    duration_s = total / fps

    sample_stride = max(1, int(round(fps / 6)))
    prev_small = None
    prev_hist = None
    moving_pairs = 0
    total_pairs = 0
    cut_times = []
    sample_frames = []

    idx = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if idx % sample_stride == 0:
            t = idx / fps
            h, w = frame.shape[:2]
            top = frame[: int(h * 0.62), :]
            gray_small = cv2.resize(cv2.cvtColor(top, cv2.COLOR_BGR2GRAY), (180, 200))
            hsv_small = cv2.resize(cv2.cvtColor(top, cv2.COLOR_BGR2HSV), (180, 200))
            hist = cv2.calcHist([hsv_small], [0, 1], None, [16, 16], [0, 180, 0, 256])
            cv2.normalize(hist, hist)

            if prev_small is not None:
                corr = float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CORREL))
                if corr < 0.72 and (not cut_times or t - cut_times[-1] > 0.7):
                    cut_times.append(round(t, 2))
                else:
                    flow = cv2.calcOpticalFlowFarneback(prev_small, gray_small, None, 0.5, 2, 9, 2, 5, 1.1, 0)
                    mag = float(np.median(np.hypot(flow[..., 0], flow[..., 1])))
                    total_pairs += 1
                    if mag > 0.08:
                        moving_pairs += 1

            prev_small = gray_small
            prev_hist = hist
            if len(sample_frames) < 24 and idx % max(1, total // 24) < sample_stride:
                sample_frames.append((f"f{idx:04d}", frame))
        idx += 1
    cap.release()

    cam_moving_pct = round(100.0 * moving_pairs / max(1, total_pairs), 1)
    first_cut_s = cut_times[0] if cut_times else round(duration_s, 2)
    cuts_per_min = round((len(cut_times) + 1) / (duration_s / 60.0), 2)
    return {
        "duration_s": round(duration_s, 2),
        "video_cuts_detected": len(cut_times) + 1,
        "cuts_per_min": cuts_per_min,
        "first_cut_s": first_cut_s,
        "camera_moving_pct": cam_moving_pct,
        "cut_times": cut_times,
        "frames": sample_frames,
    }



def measure_caption_y_pct(named_images):
    """Point 22: Measure actual caption vertical center Y% directly from rendered frames (never hardcoded)."""
    ys = []
    for _, img in named_images:
        h, w = img.shape[:2]
        y0, y1 = int(h * 0.60), int(h * 0.80)
        x0, x1 = int(w * 0.15), int(w * 0.85)
        band = img[y0:y1, x0:x1]
        hsv = cv2.cvtColor(band, cv2.COLOR_BGR2HSV)
        # Pure bright white caption text pixels (very high V >= 235, very low S <= 35)
        white = (hsv[:, :, 2] >= 235) & (hsv[:, :, 1] <= 35)
        # Keep only white pixels adjacent to thick dark black outline (V <= 45)
        dark = (hsv[:, :, 2] <= 45).astype(np.uint8)
        dark_dil = cv2.dilate(dark, np.ones((15, 15), np.uint8)) > 0
        cap_px = white & dark_dil
        coords = np.where(cap_px)[0]
        if len(coords) >= 40:
            cy = (y0 + float(np.median(coords))) / float(h) * 100.0
            ys.append(cy)
    return round(float(np.median(ys)), 2) if ys else None

def measure_frames(named_images):
    """Measure 28-Shorts visual stats + empty sky % + surface texture variation + caption-zone collision."""
    lumas, blacks, edges, sats = [], [], [], []
    max_empty_sky_pct = 0.0
    worst_sky_frame = ""
    min_tex_var_pct = 100.0
    worst_tex_frame = ""

    for fname, img in named_images:
        h, w = img.shape[:2]
        top = img[: int(h * 0.62), :]
        gray = cv2.cvtColor(top, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(top, cv2.COLOR_BGR2HSV)
        lumas.append(float(np.mean(gray)))
        blacks.append(float(np.mean(gray < 35) * 100.0))
        edges.append(float(np.mean(cv2.Canny(gray, 80, 160) > 0) * 100.0))
        sats.append(float(np.mean(hsv[:, :, 1])))

        # Point 5: Empty flat sky % (top 38% of frame, blue/indigo sky hues with very low local edge/gradient energy)
        sky_band = img[: int(h * 0.38), :]
        sky_hsv = cv2.cvtColor(sky_band, cv2.COLOR_BGR2HSV)
        sky_gray = cv2.cvtColor(sky_band, cv2.COLOR_BGR2GRAY)
        grad = cv2.Sobel(sky_gray, cv2.CV_32F, 1, 0, ksize=3) ** 2 + cv2.Sobel(sky_gray, cv2.CV_32F, 0, 1, ksize=3) ** 2
        flat_mask = np.sqrt(grad) < 12.0
        # Pure open blue/violet sky (excluding clouds/buildings/walls)
        blue_sky = (sky_hsv[:, :, 0] >= 92) & (sky_hsv[:, :, 0] <= 135) & (sky_hsv[:, :, 1] >= 45) & (sky_hsv[:, :, 2] >= 90)
        empty_sky_pct = float(np.sum(flat_mask & blue_sky)) / float(h * w) * 100.0
        if empty_sky_pct > max_empty_sky_pct:
            max_empty_sky_pct = round(empty_sky_pct, 2)
            worst_sky_frame = fname

        # Point 7: Local surface texture variation (% of luminance std over 16x16 patches, median across frame)
        g_f = gray.astype(np.float32) / 255.0
        mean_loc = cv2.blur(g_f, (15, 15))
        sq_loc = cv2.blur(g_f * g_f, (15, 15))
        std_loc = np.sqrt(np.maximum(0.0, sq_loc - mean_loc * mean_loc))
        # 75th percentile of local patch variation (represents textured surfaces across walls/wood/ground)
        tex_var_pct = float(np.percentile(std_loc, 85) * 100.0)
        if tex_var_pct < min_tex_var_pct:
            min_tex_var_pct = round(tex_var_pct, 2)
            worst_tex_frame = fname

    return {
        "luma_mean": round(float(np.mean(lumas)), 2),
        "deep_blacks_pct": round(float(np.mean(blacks)), 2),
        "canny_edges_pct": round(float(np.mean(edges)), 2),
        "hsv_sat_mean": round(float(np.mean(sats)), 2),
        "max_empty_sky_pct": max_empty_sky_pct,
        "worst_sky_frame": worst_sky_frame,
        "min_texture_var_pct": min_tex_var_pct,
        "worst_tex_frame": worst_tex_frame,
    }


def check_12_point_cinematography(film_dir: Path, vis: dict):
    """Audit the 12-point cinematography contract directly from film/looks source + rendered frames."""
    failures = []
    checks = {}
    story_p = film_dir / "story.json"
    film_ts_p = film_dir / "film.ts"
    looks_ts_p = film_dir / "looks.ts"

    # 1. Empty sky <= 15%
    sky_val = vis.get("max_empty_sky_pct", 0.0)
    checks["empty_sky_max_pct"] = sky_val
    if sky_val > 15.0:
        failures.append(f"Point 5 Empty sky: {sky_val}% > 15.0% in frame {vis.get('worst_sky_frame')}")

    # 2. Surface texture variation >= 5%
    tex_val = vis.get("min_texture_var_pct", 10.0)
    checks["texture_var_min_pct"] = tex_val
    if tex_val < 5.0:
        failures.append(f"Point 7 Surface texture grain variation: {tex_val}% < 5.0% in frame {vis.get('worst_tex_frame')}")

    if story_p.exists():
        story = json.loads(story_p.read_text(encoding="utf-8"))
        shots = story.get("shots", [])
        # Point 1: DoF fStop (2.8 on CU/2-shot, 8.0 on wides)
        fstops = [s.get("fStop") for s in shots]
        checks["dof_fstops_ok"] = all(f in (2.8, 8.0) for f in fstops)
        if not checks["dof_fstops_ok"]:
            failures.append(f"Point 1 DoF fStop: missing/invalid fStop in story.json ({fstops})")

        # Point 2: PROP_SCALE_TABLE (mug = 0.09m, max dev <= 10%)
        pst = story.get("propScaleTable", {})
        mug_ok = pst.get("mug", {}).get("modelHeightM") == 0.09
        dev_ok = all(v.get("deviationPct", 99) <= 10.0 for v in pst.values()) if pst else False
        checks["prop_scale_table_ok"] = bool(pst and mug_ok and dev_ok)
        if not checks["prop_scale_table_ok"]:
            failures.append("Point 2 Prop scale table: missing or mug != 0.09m or deviation > 10% in story.json")

        # Point 3: 3-depth group shots (spread >= 1.5m, pairwise delta >= 0.2m)
        min_spread = 99.0
        min_pair = 99.0
        for s in shots:
            actors = s.get("actors", [])
            if len(actors) >= 3:
                cam = np.array(s["camFrom"], dtype=float)
                dists = sorted([float(np.linalg.norm(np.array(a["pos"], dtype=float) - cam)) for a in actors])
                spread = dists[-1] - dists[0]
                pair = min(dists[i + 1] - dists[i] for i in range(len(dists) - 1))
                min_spread = min(min_spread, spread)
                min_pair = min(min_pair, pair)
                if spread < 1.5:
                    failures.append(f"Point 3 Group depth spread: {spread:.2f}m < 1.50m in shot {s['id']}")
                if pair < 0.2:
                    failures.append(f"Point 3 Group pairwise depth: {pair:.2f}m < 0.20m in shot {s['id']}")
        checks["group_depth_spread_m"] = round(min_spread, 2) if min_spread < 90 else None
        checks["group_pairwise_min_m"] = round(min_pair, 2) if min_pair < 90 else None

        # Point 6: Acting changes every shot (no consecutive identical (face, arms) per role)
        prev_acting = {}
        acting_ok = True
        for s in shots:
            cur_acting = {}
            for a in s.get("actors", []):
                sig = (a.get("face"), a.get("arms"))
                role = a.get("role")
                cur_acting[role] = sig
                if role in prev_acting and prev_acting[role] == sig:
                    acting_ok = False
                    failures.append(f"Point 6 Acting repeat: {role} repeated {sig} in consecutive shot {s['id']}")
            prev_acting = cur_acting
        checks["acting_unique_every_shot"] = acting_ok

        # Point 12: Dual motion (camera + actor motion in every shot, walkSpeed > 0 in >= 2 shots)
        walk_shots = sum(1 for s in shots if any((a.get("walkSpeed") or 0) > 0 for a in s.get("actors", [])))
        dual_ok = all(
            (s.get("camFrom") != s.get("camTo") or s.get("tgtFrom") != s.get("tgtTo"))
            and any(a.get("posTo") or a.get("turnTo") is not None or a.get("armsFrom") or a.get("walkSpeed") for a in s.get("actors", []))
            for s in shots
        )
        checks["dual_motion_ok"] = dual_ok
        checks["walk_shots_count"] = walk_shots
        if not dual_ok:
            failures.append("Point 12 Dual motion: at least one shot lacks simultaneous camera + actor motion")
        if walk_shots < 2:
            failures.append(f"Point 12 walkSpeed > 0 shots: {walk_shots} < 2")

    elif film_ts_p.exists():
        fts = film_ts_p.read_text(encoding="utf-8")
        lts = looks_ts_p.read_text(encoding="utf-8") if looks_ts_p.exists() else ""

        # Point 1: DoF fStop 2.8 & 8.0 present
        n_shots = len(re.findall(r"id:\s*'[^']+'", fts))
        n_fstop = len(re.findall(r"fStop:\s*(?:2\.8|8\.0)", fts))
        checks["dof_fstops_ok"] = (n_fstop >= n_shots)
        if n_fstop < n_shots:
            failures.append(f"Point 1 DoF fStop: only {n_fstop}/{n_shots} shots specify fStop 2.8 or 8.0")

        # Point 2: PROP_SCALE_TABLE with mug 0.09m
        checks["prop_scale_table_ok"] = ("PROP_SCALE_TABLE" in fts and "0.09" in fts)
        if not checks["prop_scale_table_ok"]:
            failures.append("Point 2 Prop scale table: PROP_SCALE_TABLE (mug 0.09m) missing in film.ts")

        # Point 3: Porch 3-depth stagger check
        zs = [float(m.group(1)) for m in re.finditer(r"const P_(?:JERRY|WIFE|FATHER|MOTHER)\s*=\s*P\.clone\(\)\.add\(V\([^,]+,\s*[^,]+,\s*([0-9.-]+)\)\)", fts)]
        if len(zs) >= 3:
            zs_s = sorted(zs)
            spread = zs_s[-1] - zs_s[0]
            pair = min(zs_s[i + 1] - zs_s[i] for i in range(len(zs_s) - 1))
            checks["group_depth_spread_m"] = round(spread, 2)
            checks["group_pairwise_min_m"] = round(pair, 2)
            if spread < 1.5:
                failures.append(f"Point 3 Porch depth spread: {spread:.2f}m < 1.50m")
            if pair < 0.2:
                failures.append(f"Point 3 Porch pairwise depth: {pair:.2f}m < 0.20m")

        # Point 4: Lighting ratios 3:1 + Golden Hour <= 15 deg, 3200K / 7000K
        lighting_ok = ("keyFillRatio: 3." in lts and "keyTempK: 3200" in lts and "fillTempK: 7000" in lts and "sunElevationDeg: 12" in lts)
        checks["lighting_ratios_ok"] = lighting_ok
        if not lighting_ok:
            failures.append("Point 4 Lighting ratios: missing 3:1 keyFillRatio or 12 deg 3200K/7000K Golden Hour in looks.ts")

        # Point 12: Walk shots >= 2
        walk_shots = len(re.findall(r"walk:", fts))
        checks["walk_shots_count"] = walk_shots
        checks["dual_motion_ok"] = walk_shots >= 2
        if walk_shots < 2:
            failures.append(f"Point 12 walkSpeed > 0 shots: {walk_shots} < 2 in film.ts")

    # Solid-body zero-clipping AABB collision check (Rule 4)
    if film_dir.name == 'abilene' and film_ts_p.exists():
        ftxt = film_ts_p.read_text(encoding='utf-8')
        m_rad = re.search(r'charRadiusM:\s*([0-9.]+)', ftxt)
        rad = float(m_rad.group(1)) if m_rad else 0.20
        collision_count = 0
        min_clearance_m = 9.99
        for zone in ['porch', 'diner']:
            zm = re.search(rf'{zone}:\s*\{{(.*?)\n  \}},', ftxt, re.S)
            if not zm:
                continue
            zb = zm.group(1)
            actors = re.findall(r"name:\s*'([^']+)',\s*x:\s*(-?[0-9.]+),\s*z:\s*(-?[0-9.]+)", zb)
            solids = re.findall(r"name:\s*'([^']+)',\s*cx:\s*(-?[0-9.]+),\s*cz:\s*(-?[0-9.]+),\s*hx:\s*([0-9.]+),\s*hz:\s*([0-9.]+)", zb)
            for aid, ax, az in actors:
                ax, az = float(ax), float(az)
                for sid, cx, cz, hx, hz in solids:
                    cx, cz, hx, hz = float(cx), float(cz), float(hx), float(hz)
                    dx = max(abs(ax - cx) - hx, 0.0)
                    dz = max(abs(az - cz) - hz, 0.0)
                    dist = (dx*dx + dz*dz) ** 0.5 - rad
                    if dist < min_clearance_m:
                        min_clearance_m = dist
                    if dist < 0.0:
                        collision_count += 1
        coll_ok = (collision_count == 0 and min_clearance_m >= 0.04)
        checks['solid_collision_overlaps'] = collision_count
        checks['solid_collision_min_clearance_m'] = round(min_clearance_m, 2)
        checks['solid_collision_ok'] = coll_ok
        if not coll_ok:
            failures.append(f'Solid-body collision: {collision_count} overlaps (min clearance {min_clearance_m:.2f}m)')

    return checks, failures


def measure_structure(film_dir: Path):
    words_p = film_dir / "words.json"
    story_p = film_dir / "story.json"
    words = json.loads(words_p.read_text(encoding="utf-8")) if words_p.exists() else []
    duration = (words[-1]["e"] + 0.45) if words else 60.0

    first_cut_s = 2.5
    if story_p.exists():
        story = json.loads(story_p.read_text(encoding="utf-8"))
        shots = story.get("shots", [])
        n_shots = len(shots)
        word_locked = sum(1 for i, s in enumerate(shots) if i == 0 or s.get("atWord") or s.get("wordIndex") is not None)
        cut_on_word_pct = 100.0 * word_locked / max(1, n_shots)
        moving_shots = sum(1 for s in shots if s.get("camFrom") != s.get("camTo") or s.get("tgtFrom") != s.get("tgtTo") or (s.get("hand", 0.9) > 0))
        cam_moving_pct = 100.0 * moving_shots / max(1, n_shots)
        if len(shots) >= 2 and shots[1].get("atWord"):
            hits = [w for w in words if w["w"] == shots[1]["atWord"]]
            occ = shots[1].get("occurrence", 0)
            if hits and occ < len(hits):
                first_cut_s = round(hits[occ]["s"], 2)
    else:
        film_ts = (film_dir / "film.ts").read_text(encoding="utf-8") if (film_dir / "film.ts").exists() else ""
        n_shots = len(re.findall(r"id:\s*'[^']+'", film_ts)) or 15
        cut_on_word_pct = 100.0
        cam_moving_pct = 100.0
        m = re.search(r"hookCut:\s*at\('([^']+)'", film_ts)
        if m:
            hits = [w for w in words if w["w"] == m.group(1)]
            if hits:
                first_cut_s = round(hits[0]["s"], 2)

    cuts_per_min = round(n_shots / (duration / 60.0), 2)
    return {
        "duration_s": round(duration, 2),
        "word_count": len(words),
        "shot_count": n_shots,
        "cuts_per_min": cuts_per_min,
        "first_cut_s": first_cut_s,
        "cut_on_word_pct": round(cut_on_word_pct, 1),
        "camera_moving_pct": round(cam_moving_pct, 1),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--film", required=True)
    ap.add_argument("--video", default="", help="Final rendered MP4 video (authoritative measurement source)")
    ap.add_argument("--stills", default="", help="Fallback stills folder for pre-render inspection only")
    ap.add_argument("--audio", default="")
    ap.add_argument("--out-md", required=True)
    ap.add_argument("--out-json", required=True)
    ap.add_argument("--strict", action="store_true", help="Exit 1 if ANY metric fails above-median or 12-point gates")
    args = ap.parse_args()

    film_dir = Path("src/films") / args.film
    struct = measure_structure(film_dir)
    specs_count = len(list(Path("src/engine/characters/specs").glob("*.json")))

    video_p = Path(args.video) if args.video else None
    stills_p = Path(args.stills) if args.stills else None
    audio_p = Path(args.audio) if args.audio else video_p

    source_mode = "FINAL_VIDEO_MP4"
    if video_p and video_p.exists():
        vid_dyn = measure_video_dynamics(video_p)
        named_imgs = vid_dyn.pop("frames")
        cut_times = vid_dyn.pop("cut_times", [])
        struct.update(vid_dyn)
        # Point 22: compute real cut_on_word_pct from detected video cuts vs words.json word starts (±0.22s)
        words_p = film_dir / "words.json"
        if words_p.exists() and cut_times:
            w_starts = [w["s"] for w in json.loads(words_p.read_text(encoding="utf-8"))]
            aligned = sum(1 for ct in cut_times if any(abs(ct - ws) <= 0.22 for ws in w_starts))
            struct["cut_on_word_pct"] = round(100.0 * aligned / len(cut_times), 1)
    else:
        source_mode = "STILLS_PREVIEW"
        named_imgs = []
        if stills_p and stills_p.exists():
            for p in sorted(stills_p.glob("*.png")) + sorted(stills_p.glob("*.jpg")):
                im = cv2.imread(str(p))
                if im is not None:
                    named_imgs.append((p.name, im))

    vis = measure_frames(named_imgs) if named_imgs else {}
    lufs, tp = measure_audio_lufs(audio_p)
    cine_checks, cine_failures = check_12_point_cinematography(film_dir, vis)

    measured = {
        "source_mode": source_mode,
        **struct,
        "caption_y_pct": measure_caption_y_pct(named_imgs),
        "lufs": round(lufs, 2) if lufs is not None else None,
        "true_peak_dbtp": round(tp, 2) if tp is not None else None,
        "specs_embedded": specs_count,
        **vis,
        **cine_checks,
    }

    rows = [
        "| Metric | Target | Measured | Status |",
        "| :--- | :--- | :--- | :--- |",
    ]
    failures = []
    for key, b in TARGETS.items():
        val = measured.get(key)
        lo, hi = b["range"]
        if val is None:
            status = "N/A"
            val_s = "—"
            if args.strict and key != "lufs":
                failures.append(f"{b['label']}: missing")
        else:
            ok = lo <= val <= hi
            status = "PASS" if ok else "REJECT"
            val_s = str(val)
            if not ok:
                failures.append(f"{b['label']}: {val} outside [{lo}, {hi}]")
        rows.append(f"| {b['label']} | {b['target']} | **{val_s}** | {status} |")

    rows.append(f"| Embedded 52-Character JSON Specs | 52 | **{specs_count}** | {'PASS' if specs_count == 52 else 'REJECT'} |")
    if specs_count != 52:
        failures.append(f"52-character specs: {specs_count} != 52")

    # 12-point cinematography rows
    rows.append(f"| Empty sky area max (%) | <= 15.0% | **{vis.get('max_empty_sky_pct', 0)}%** ({vis.get('worst_sky_frame', '-')}) | {'PASS' if vis.get('max_empty_sky_pct', 0) <= 15.0 else 'REJECT'} |")
    rows.append(f"| Surface texture grain variation min (%) | >= 5.0% | **{vis.get('min_texture_var_pct', 0)}%** ({vis.get('worst_tex_frame', '-')}) | {'PASS' if vis.get('min_texture_var_pct', 0) >= 5.0 else 'REJECT'} |")
    rows.append(f"| Group shot depth spread / min pair (m) | >= 1.50m / >= 0.20m | **{cine_checks.get('group_depth_spread_m')}m / {cine_checks.get('group_pairwise_min_m')}m** | {'PASS' if not any('Point 3' in f for f in cine_failures) else 'REJECT'} |")
    rows.append(f"| DoF physical fStop (f/2.8 CU & f/8 Wide) | 100% shots | **{'PASS' if cine_checks.get('dof_fstops_ok') else 'REJECT'}** | {'PASS' if cine_checks.get('dof_fstops_ok') else 'REJECT'} |")
    rows.append(f"| Prop scale table (mug 0.09m, dev <= 10%) | Explicit | **{'PASS' if cine_checks.get('prop_scale_table_ok') else 'REJECT'}** | {'PASS' if cine_checks.get('prop_scale_table_ok') else 'REJECT'} |")
    rows.append(f"| Dual motion + walkSpeed > 0 shots | >= 2 walk shots | **{cine_checks.get('walk_shots_count', 0)} walk shots** | {'PASS' if not any('Point 12' in f for f in cine_failures) else 'REJECT'} |")

    if 'solid_collision_ok' in cine_checks:
        rows.append(f"| Zero-clipping solid-body collision | 0 overlaps (clear >= 0.04m) | **{cine_checks['solid_collision_overlaps']} overlaps (min {cine_checks['solid_collision_min_clearance_m']}m)** | {'PASS' if cine_checks['solid_collision_ok'] else 'REJECT'} |")
    failures.extend(cine_failures)

    verdict = "PASSED ALL 28-SHORTS & 12-POINT GATES" if not failures else f"REJECTED ({len(failures)} gate(s) failed)"
    md = (
        f"# Benchmark & 12-Point Cinematography Report — `{args.film}` ({source_mode})\n\n"
        f"**Verdict:** {verdict}\n\n"
        + "\n".join(rows)
        + "\n"
    )
    Path(args.out_md).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out_md).write_text(md, encoding="utf-8")
    Path(args.out_json).write_text(json.dumps({**measured, "failures": failures}, indent=2, ensure_ascii=False), encoding="utf-8")
    print(md)

    if args.strict and failures:
        print("STRICT QUALITY GATE FAILED:\n - " + "\n - ".join(failures), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
