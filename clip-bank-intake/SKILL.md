---
name: "clip-bank-intake"
description: "Process new footage into the clip bank in Jon_Social: wait for an in-progress transfer or start now, make tiny previews, label every clip, update the index, sort originals into day folders."
---

# Clip bank intake

Takes new clips dropped loose into `CLIPS/`, makes the smallest usable previews, looks at every clip, labels it in the index, and sorts the originals into day folders without breaking any edit project.

Bank root: `/Users/andrewdimarogonas/Desktop/Content/Jon_Social` (all paths below are relative to it). Everything runs locally with the Bash tool. The tools are stdlib Python + ffmpeg only (no Pillow needed) and use Homebrew's keg-only `ffmpeg-full` (`/opt/homebrew/opt/ffmpeg-full/bin`, picked up automatically in `common.py`): the plain Homebrew `ffmpeg` 9.x has no `drawtext` (sheet labels) or `zscale` (HDR tone-mapping). If it's missing: `brew install ffmpeg-full`. For one-off ffmpeg commands that need those filters, call that binary directly.

Layout:
```
CLIPS/                 new clips land here loose; day folders + PHOTOS/ after sorting; _MOVES.csv
PROXIES/lowres/        360p previews (<clip stem>.mp4)
PROXIES/_frames/       per-clip frame strips; mask/ = full-res grid stills
PROXIES/_sheets/       contact sheets (~6 clips each)
PROXIES/_to_delete/    junk for the user to delete (never delete in the bank yourself)
PROXIES/_tools/        common.py, lowres_batch.py, sheets.py, mask_frames.py, organize.py, labels_*.py
EXPORTS/<project>/     edits, Premiere XML, mask lists
transcripts/           Whisper output per clip (txt/srt/vtt/json/tsv)
CLIP-INDEX.csv         one row per clip (columns in common.COLUMNS)
CLIP-INDEX.md          human summary
```

## 1. Ask first: transferring or ready?

Use AskUserQuestion (one question):
- **"Still transferring"**: ask (or take from their message) roughly how long it has left. Do step 2's inventory meanwhile, then wait with Monitor (an until-loop that checks the file sizes in CLIPS are unchanged across 30 s) and continue from step 2 when it settles.
- **"Clips are ready"**: go straight to step 2.

If the user is clearly unattended (scheduled run), don't ask: assume ready and check.

## 2. Confirm the copy is finished, inventory new files

- New files = files loose in `CLIPS/` (top level, not starting with `.` or `_`) plus anything anywhere in `CLIPS/` whose basename isn't in `CLIP-INDEX.csv` (`common.new_media()`).
- Finished = file sizes identical across two checks ~30 s apart AND `ffprobe` reads every video's duration. Never move or process while Finder is still writing.
- Probe each video (`common.video_info`): codec, size, colour transfer, fps, duration, rotation, creation date, camera model/encoder. DJI file names carry local date/time (`DJI_YYYYMMDDHHMMSS_NNNN_D.MP4`).
- Colour types: `bt709` = normal; `arib-std-b67`/`smpte2084` = iPhone HDR; other transfer on ProRes = Apple Log.
- Creation times in tags are UTC: convert to local (Pacific) for the index date/time.
- Note when a "clip" is really an exported edit (encoder `Lavf…`, low resolution, jump cuts) rather than a camera original, and ask whether the camera original exists.

## 3. Make the smallest usable previews

`python3 PROXIES/_tools/lowres_batch.py` (optional time budget in seconds; `--all` to redo everything). Run until it reports `0 clips left`. It renders 360p short side (never upscales), CRF 30, mono 64 kbps AAC into `PROXIES/lowres/<stem>.mp4`, and converts colour: normal → scale; HDR → scale first, then tone-map (zscale + hable); Log → `PROXIES/_tools/applelog_to_709.cube` if present (otherwise it warns and leaves it flat).

Then verify every new clip has a preview whose duration matches the original within 1 s.

Then track faces on every new talking-head clip with macOS's built-in face detection (Apple Vision, which runs on the Neural Engine). Don't use CPU detectors like OpenCV or dlib:
`swift PROXIES/_tools/face_track.swift PROXIES/lowres/<stem>.mp4 PROXIES/_faces/<stem>.json 5`
(about 40 s for a 5-minute clip).

**Check that the lips match the voice on every talking-head clip** before transcript work or edits: `python3 PROXIES/_tools/lip_check.py CLIPS/<day>/<clip>.mov`. It uses Apple Vision lip landmarks via `mouth_track.swift`, then correlates them with voice loudness in 8 s windows. Healthy footage scores +0.2 to +0.6. A run of `MISMATCH` windows (≈0 or negative) means the audio track isn't the audio of that picture, typically a re-export from an editing or "concise" app. Stop, tell the user, and ask for the original recording before cutting anything. Checking the transcript and stills separately does NOT catch this. Learned 2026-12-08: `JonsYapConcise.mov` (written by ffmpeg/Lavf, 320×568) only matches for its first ~16 s, and every edit from it came out with the wrong sound. Also put a file-metadata red flag in the notes: `encoder=Lavf…` or a tiny resolution means it isn't a camera original. It writes face boxes 5 times a second, normalised 0–1 with a top-left origin, in the upright, unflipped picture; mirror x yourself for hflipped edits. Frames with no face are usually sun flare or the camera swinging away. Report the hit rate, and treat long gaps as flare/movement stretches worth noting in the index. `build.py` also creates the track on first run if it's missing. The script's `copyCGImage` deprecation warning is harmless.

## 4. Look at every clip

- Video: `python3 PROXIES/_tools/sheets.py --new` (or clip names; `--frames N`, `--from S --to S` for a close look). Frame counts: 4 under 6 s, 6 under 20 s, 8 under 60 s, 16 longer, each stamped with clip name and source time. Read every sheet in `PROXIES/_sheets/`. Don't label anything you haven't seen.
- Talking clips: transcribe on the Apple GPU with mlx-whisper, never CPU Whisper (slow, drains the battery):
  `~/.local/bin/mlx_whisper <clip> --model mlx-community/whisper-large-v3-turbo --language en --output-dir transcripts --output-format all --verbose False`
  Installed with `uv tool install --python 3.12 mlx-whisper`; the model is cached in `~/.cache/huggingface/hub`. Several clips can go in one call. Output `transcripts/<stem>.{txt,srt,vtt,tsv,json}`. Use the transcript to pick best_seconds and hook ranges.
- Jump cuts: `ffmpeg … select='gte(scene,0)',metadata=print:key=lavfi.scene_score` on the preview; scores > 0.3 in a single-take selfie are cuts.
- HEIC photos: `sips -s format jpeg` to a temp folder for viewing; EXIF date via `mdls -name kMDItemContentCreationDate`.

## 5. Label in the index

Write a labels file in `PROXIES/_tools/` (e.g. `labels_<date>.py`) that fills, per clip: location, activity, shot, people, mood, best_seconds (usable in–out ranges, `;`-separated), hook 1–5 (how well the first 3 s grab), usable 1–5, notes. Photos: date, time, what it is, notes. It appends/updates rows via `common.read_index` / `common.write_index`. Back up the CSV into `PROXIES/_to_delete/` first.

**Sensitive info: the most important flag.** Never edit, mask or re-encode the footage; the user masks by hand in Premiere Pro. Your job is a precise note. Only names, email addresses, other companies' names and contact details (phone, address, licence plates) count as sensitive. Check doubtful frames at full resolution (`python3 PROXIES/_tools/mask_frames.py <clip> <seconds…>` → `PROXIES/_frames/mask/`, 5% grid); if nothing is readable, note "fine to post as is".

For anything readable (on screen or spoken), start the note with `SENSITIVE:` and list each item with what it is, where it sits in the frame (e.g. "left half, y 37–67%") and its source timestamps. These timestamps become the mask list for a final cut (step 9).

Look closely for: supplier/factory/warehouse names (boxes, labels, paperwork), emails or screens with contacts or order details, spec/cost sheets, invoices, POs, and anything revealing who makes something, at what cost, in what quantity. In talking clips also check the transcript for spoken names, companies, numbers.

Jon's own companies and products, never flag these (on screen or spoken): **Carbon Silicon Labs**, **Huxli** (huxli.ai; Whisper writes it "Huxi"/"Huxley"), **Hobbimates** ("Hobbymates"), **StarQuiz**. Co-founder Andrew is fine to name.

Spoken business numbers (revenue, MRR, signups, funding) and statements that could read badly out of context aren't `SENSITIVE:`, but list them under "Check before posting" with timestamps.

Fine, don't flag: shirtless moments; friends, coworkers and strangers on camera (filmed in public places).

Also flag in notes: mirrored front-camera footage (text reads backwards), personal moments, underwear during changes (with timestamps); other private info on screens or paper; other brands' logos (including on clothing); clips needing rotating or cropping; harsh backlight/sun flare stretches.

Use the orientation the clip displays in (accounts for rotation), not raw width/height.

## 6. Sort originals into day folders

`PROXIES/_tools/organize.py`:
1. Add new dates to its `DAYS` map: `YYYY-MM-DD_what-happened`. If a new day continues an existing folder, keep its name.
2. Dry run: `python3 PROXIES/_tools/organize.py`. Check counts, `missing sources: []`, `files in CLIPS not in index: []`.
3. `python3 PROXIES/_tools/organize.py --go`: moves files (videos → day folder, photos → `CLIPS/PHOTOS/`), rewrites paths in the CSV and in EXPORTS project files (XML/JSON/MD/TXT), appends every move to `CLIPS/_MOVES.csv`, writes each folder's `_CLIPS.md`.
4. Verify: every CSV path exists; every `<pathurl>` in `EXPORTS/**/*.xml` resolves.

If the user wants a different folder scheme, ask before moving originals. Moving breaks links in projects outside the bank; point to `_MOVES.csv` for relinking.

## 7. Update CLIP-INDEX.md

Update: bank totals and camera/format list, the folder table, best hook clips, "good for specific beats", flags (`SENSITIVE:` clips under **Needs masking in Premiere** at the top of Flags, each with what/where/when), horizontal-clip list (compute from the CSV), and "How this folder works" if tools changed. Edit with exact-string replacements.

## 8. Report back

Short reply: clips/photos added, cameras/formats, preview size vs original; the 2–4 best new moments (hooks, quotable lines); every `SENSITIVE:` item first, then anything else to check before posting; leftovers in `PROXIES/_to_delete/`; odd things noticed.

## 9. Editing workflow (after intake)

No Premiere: the user doesn't have it. **ffmpeg cuts, Remotion adds graphics, CapCut is optional hand-finishing.**

Template: `EXPORTS/test-series/build.py` with the Remotion composition in `~/Desktop/Personal Projects/video-studio/src/jon-series/` (separate entry `src/jon-series/index.ts`, so the repo's own Root and its uncommitted work stay untouched; `public/jon-series` symlinks to `EXPORTS/test-series/_cuts`, git-excluded via `.git/info/exclude`).
- Each edit is a list of source segments, and `build.py` writes `_cuts/<key>/clean.mp4` (1080×1920, hflip for mirrored selfie footage, loudnorm, micro-fades at cuts) plus `edit.json` (word captions, hook, lower thirds, callouts, next tag, idea marks, all mapped from source seconds), then bundles once and renders `<slug>.mp4` via `npx remotion render` in 30 s muted chunks (concurrency 4, 120 s timeout, 3 retries each), joined with ffmpeg concat, with audio copied from `clean.mp4`. A single long render stalls Chrome on this Mac: fonts time out or the target closes.
- **Encode on the GPU / media engine, never CPU x264.** Cuts use `-hwaccel videotoolbox` with `h264_videotoolbox -q:v 70 -profile:v high`, about the size of x264 crf 18 (`VT_H264` in `build.py`). Remotion chunks use `--gl=angle --hardware-acceleration=required --video-bitrate=12M` (`GPU_RENDER`). Remotion refuses `--crf` with hardware encoding, so quality is a bitrate; `required` makes it fail loudly instead of quietly falling back to the CPU. Measured on a 26 s short: the cut went from 16.4 s to 3.1 s (about 40× less CPU), and the graphics render from 35 s to 27 s (2.6× less CPU). Chrome painting frames is the remaining bottleneck. A full seven-edit build takes about 8 minutes.
- **Frame-exact cuts (A/V sync).** The phone source is variable frame rate, so `snap()` rounds every segment boundary to 1/30 s. `render_clean` trims video with `fps=30,trim=start_frame/end_frame` and audio with `atrim=start_sample/end_sample` over the same frames. Unsnapped `trim`/`atrim` drifted the audio ~20 ms per cut (57 ms by the end of a 9-cut edit). Verify sync by matching frames of final vs `clean.mp4` (graphics-free left strip) and cross-correlating `clean.mp4` audio with the source mid-segment. `PROXIES/_tools/mouth_track.swift` (Vision lip landmarks) can estimate real lip sync, but only on sharp footage; 320 px proxies are too noisy.
- Per folder it also writes `<slug>.srt`, `<slug>.marks.srt` (idea marks as a caption track for CapCut), `marks.md` and `cuts.txt`.
- **Every composition gets a Zod schema** (`src/jon-series/schema.ts`, passed as `schema=` on `<Composition>`), so its props are editable and validated in Studio's props panel. zod 4.3.6 is already a dependency (`import {z} from "zod"`), so don't install anything or touch `package.json`. Remotion is 4.0.481, too old to infer controls from `defaultProps` (that needs 4.0.516+), so the schema is required. Types in `types.ts` are `z.infer` of the schema; never keep hand-written types next to it. Keep `defaultProps` matching the schema and preserving the current render. Give each graphic layer a `show*` boolean (`showMarks`, `showCaptions`, `showHook`, `showCallouts`, `showLowerThirds`, `showNext`) and add one for any new layer. Use `.describe()` for non-obvious fields. Every graphic must also be movable and resizable. Add a top-level `layout` prop with one group per layer (`y`, `x` from centre, `scale`, and `width` where it applies), with `DEFAULT_LAYOUT` in `schema.ts` as the single source of today's values. Give each graphic an optional per-item `dx`/`dy`/`scale` override that multiplies on top of its layer. Defaults must reproduce the current render. `build.py` stores only changes: `LAYOUT` (all edits), per-edit `layout=`, per-item `dx`/`dy`/`scale`, and `hook_pos`/`next_pos`. These go into `series.json`, and `Root.tsx` merges them over `DEFAULT_LAYOUT`. When adding a layer, add its layout group and a default too. When `build.py` adds a field to `edit.json`, add it to the schema too, and check `series.json` keys match. Props come from `series.json`, so Studio edits are live and renderable from Studio's Render button but can't be saved back; lasting changes go in `build.py`. On 4.0.481, CLI renders don't warn about invalid props (4.0.544+ does), so test with `npx tsc --noEmit` plus a `remotion still`.
- `--data-only` refreshes the JSON so Remotion Studio updates live. `--marked` also renders a version with the yellow idea tags.
- Graphics follow `video-studio/.interface-design/system.md`: Forma DJR, opaque black cards, red only on kickers and the active rule, no CSL logos.
- Always add idea marks (screen recordings, photos, diagrams, B-roll, memes) wherever a graphic would help but needs assets you don't have.
- Check graphics with `npx remotion still <bundle> jon-<key> out.png --frame=N --scale=0.4` and tile the stills. Frames must be under `duration*30`. In zsh, loop over `key:frame` strings, not `set -- $spec`.
- **Never cover the speaker's face.** With `FACE_CLEAR = True`, `build.py` reads `PROXIES/_faces/<stem>.json` and places every graphic (hook, cards, name tags, next tag) where it stays clear of the face for its whole time on screen. Each face box is padded: 0.45× face height above for forehead and cap, 0.15× below for the chin. It places the graphic below the face and above the captions, shrinking to 0.7× if needed. Failing that, above the face (top safe area 128 px). Failing that, it shortens the graphic to the part where it fits (min 1.5 s). Small tags can drop under the captions as a last resort. Results become per-item `y`/`scale` in `series.json`; a hand-set `y` is never overridden. Captions default to y 1360 to leave room under a high-framed face. Every placement change prints; `CHECK` lines need a human look. Verify by rendering stills at the middle and end of every graphic with the face track drawn as a red box, and confirm no card touches the box.
- Sun flare in backlit selfies is usually scattered, not a few stretches. Check with a dense sheet (`sheets.py --from --to --frames 40`) and the face-track gaps. Don't hide flare by covering the face: tall `cover` cards are retired, so recommend reshooting with the sun behind the camera instead.

For cut points, get word timings with `mlx_whisper … --word-timestamps True --output-format json`; it ignores `--output-name` and overwrites `transcripts/<stem>.json`, which is fine because it's a superset. Verify renders by re-transcribing each MP4 one at a time (a multi-file call writes every output under one name) and grepping for removed phrases. Trailing "Thank you" repeats in a re-transcript are Whisper making up words, not real audio.

1. The user gives direction: what the video is about, intro text, supporting text.
2. Rounds of previews and cuts in `EXPORTS/<project>/`, built from best_seconds, transcripts and the previews.
3. The user picks a final cut.
4. Deliver: the final MP4s, `clean.mp4` cuts for CapCut, captions and marks files, and a **mask list**: for each used clip with `SENSITIVE:`, map the flagged source range onto the cut's timeline as `0:03–0:05 — what, where in frame (clip, source time)`. If nothing used is sensitive, say so.
