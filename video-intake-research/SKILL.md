---
name: "video-intake-research"
description: "Add videos to the Content-Lab research bank from a YouTube, TikTok or Instagram Reel link, or process the inbox: transcript, sound, narrative, rubric + virality, Viral Video Library sheet, brand takeaways."
---

# Video intake research

Purpose: build a labeled library of high-performing videos so their writing style and structure can be adapted for the user's brands (community + sales). Brand context comes from `02_brand/brand-brief.md`.

## Where things live
- Folder: `Content-Lab/`, kept locally at `~/Desktop/Content/Content-Lab/` next to the Jon_Social clip bank. There is no external drive. It may be renamed: find the folder holding `00_inbox/` and `tools/analyze_video.py` under `~/Desktop/Content`. If it isn't there yet (it wasn't on 2026-12-08), ask the user for a copy of the Content-Lab tools before running; don't rebuild them from scratch without asking. Structure is in its README.md.
- Inputs: `00_inbox/<video-essay|tiktok|reels|shorts>/<name>.mp4` + `<name>.markers.txt` (+ optional `<name>.notes.md`).
- Sheet: "Viral Video Library" Sheets artifact https://claude.ai/artifact/PqrRQ2gwQ35vC5HkmgCg9W (tabs: Library, Insights, Rubric, Benchmarks, Marker guide). Library row 1 = headers, formulas pre-filled rows 2-101 in E:G and W:AF. Never overwrite those formula columns; only write input columns.
- Videos may also arrive as chat attachments with markers typed in the message. Then process them the same way and offer to file them into the folder.
- Videos may also arrive as links (YouTube long-form and Shorts, TikTok, Instagram Reels). See "Adding from a link" below.

## Adding from a link
When the user sends a YouTube, TikTok or Instagram Reel link ("add this", "add to the research bank", or just the link):
1. Use the device shell, not the cloud workspace: YouTube blocks downloads from cloud servers, while the Mac's connection works. Work in `~/Desktop/Content/Content-Lab/` (see "Where things live"); the Mac must be awake.
2. Once per session: `pip3 install -q --user -U "yt-dlp[default]"`, and start each command with `export PATH="$HOME/.local/bin:$PATH"`. Node is already there; the script uses it for YouTube's JS check.
3. From Content-Lab run `timeout 170 python3 tools/add_link.py --work-dir /tmp/addlink "<link>" [more links] [--why "<their reason>"]`. Shell calls are capped near 3 minutes and background jobs die with the call, so if a long essay times out, run the same command again: `--work-dir` resumes the partial download. The script skips links already in the inbox/library, saves an H.264 MP4 to `00_inbox/<category>/`, and writes `<name>.markers.txt` (filled, including median_views_last_10 from the channel feed), `<name>.notes.md` (description, chapters, tags) and `<name>.thumbnail.jpg`. Don't run py_compile or anything else that leaves files in the folder (deleting there is off).
4. Reply with the category, views/likes/comments, subs, the creator median and how it was computed, and any "posted under 7 days ago" warning. A bare link or "add" = stop there. "Add and process" / "analyze this link" = continue with Steps 0-4 for that video.
5. If it says sign-in is needed: the shell has no browser, so ask the user to run it on the Mac with cookies: `python3 tools/add_link.py --cookies-from-browser chrome <link>` (or set `retry_browser` in `tools/add_link.conf`).
6. What each platform fills (say which markers are blank and why):
   - YouTube: everything except shares/saves (not public).
   - TikTok: views, likes, comments, shares, saves, followers, sound, creator median. TikTok's creator list is flaky; if median_views_last_10 comes back blank, run `timeout 170 python3 tools/add_link.py --refresh` later, or (if Claude in Chrome is available) read the view counts off the 10 tiles before this video on the creator's profile grid and write the median in.
   - Instagram: likes, comments, followers (rounded, from the profile page). Views need a login: on the Mac, `instagram_browser = chrome` in `tools/add_link.conf` fills them. Otherwise offer to read plays in the user's browser (reel page when signed in; the Reels tab tiles show plays, which also gives the creator median) and write them into the markers file.
   - Never use browser impersonation or other bot-detection workarounds to get missing numbers; use the user's own browser or leave them blank.
7. `--refresh` re-checks every markers file in 00_inbox: updates numbers, fills blanks, keeps values typed in by hand and the why_i_saved_this line. Suggest it when a video was posted under 7 days ago (after the date in the markers header), and before "process my inbox" if markers are a week or more old.
On the Mac itself the user can double-click `Add Video Link.command` in Content-Lab and paste links (typing `refresh` re-checks the inbox).

## Step 0: setup (each session)
1. Get the files: with a device shell, work in the folder directly; otherwise stage the video, markers, notes and `tools/analyze_video.py` into the workspace.
2. Install if missing: `pip install librosa transformers pillow torch` (the default macOS torch wheel, which has Apple GPU/MPS support; never the CPU-only wheel). Needs ffmpeg + tesseract. For ffmpeg, use Homebrew's keg-only `/opt/homebrew/opt/ffmpeg-full/bin`; plain ffmpeg 9.x lacks drawtext/zscale. Models download from Hugging Face on first run.
   **Speech-to-text runs on the GPU with MLX, never CPU Whisper** (CPU is slow and drains the battery). Use `~/.local/bin/mlx_whisper <video> --model mlx-community/whisper-large-v3-turbo --output-format json --output-dir <outdir>/analysis` (install with `pipx install mlx-whisper` or `pip install --user mlx-whisper` if missing). If `tools/analyze_video.py` still calls faster-whisper, patch it once to read the MLX JSON (`segments[].start/end/text`) instead of transcribing itself, or run mlx_whisper first and merge its segments into transcript.md. Run any other audio models (tagging) on `mps`. mlx_whisper ignores `--output-name` and names output after the input file; transcribe one file per call (a multi-file call writes every output under one name). Repeated trailing "Thank you" lines are made up by Whisper, not real audio.
3. Missing markers file: ask for the markers (list from templates/markers.txt) but still run the analysis.

## Step 1: transcript, sound, music
`python3 tools/analyze_video.py <video> <outdir>/analysis` writes transcript.md (speech, SFX, on-screen text on one timeline), analysis.json (cuts/min, shot length, words/min, time to first word, music presence/style tags, tempo, loudness, sound events), hook_sheet.jpg, scene_sheet_N.jpg. With MLX on the GPU a long essay transcribes in a few minutes; the scene/audio analysis is the slow part, so give the user a rough time up front.
Then LOOK at hook_sheet.jpg and every scene_sheet with Read, plus `<name>.thumbnail.jpg` if present (on YouTube the title + thumbnail are the first hook; factor them into Hook and Promise clarity). Audio tags are model guesses: describe the music style in plain words (genre, energy, trending vs. score, where it shifts) and correct obvious tag errors using what you see/hear in context. Note SFX and what they emphasize.

**Edits with no hard cuts** (masks, morphs, one continuous take, transitions that dissolve rather than cut): the analyzer reports 0 cuts and its scene sheet holds a single frame, so on its own it misses the edit. When that happens:
1. Sample a frame every 0.5 s (`ffmpeg -vf fps=2,scale=320:-2`) and build a dense contact sheet; save it as `analysis/scene_sheet_1.jpg` and look at it.
2. Find sound hits with librosa onset detection on the audio (extract a WAV with ffmpeg first; librosa can't read MP4), and find visual change as the mean frame-to-frame difference at ~8 fps.
3. Match them: which audio hits land on which visual changes (e.g. a tick on every tile flip), and which transitions ride the music with no hit.
4. Add the result to `analysis.json` (an `sfx_sync` block) and a sound-and-picture timeline to `transcript.md`, and tell the user in the report and the reply that the frames and sound hits were matched by hand because the edit has no hard cuts.

## Step 2: narrative & story format
Label one each:
- Story format: short-form = POV/skit, storytime, listicle, tutorial, transformation/before-after, day-in-the-life, GRWM/fit check, reaction/stitch, hot take/myth-bust, behind-the-scenes/process, challenge/trend, problem→solution, ranking/comparison. Essay = investigation/mystery, rise-and-fall, personal journey, thesis/argument, explainer/deep dive, documentary/history, commentary/critique, experiment, ranking/tier list.
- Narrative style: confessional first-person, authoritative narrator, comedic, deadpan, cinematic voice-over, text-only/silent, conversational to camera.
- Hook type: question, bold claim, visual pattern-interrupt, in medias res, result-first, warning/negative, POV/relatable, curiosity gap.
Write a timestamped beat map (short-form: every beat; essay: acts/chapters + re-hooks). If notes.md lists the creator's chapters, use them as the act skeleton.

## Step 3: success drivers, rubric, virality
Score the 12 criteria 1-5 using the Rubric tab definitions, each with one line of timestamped evidence: Hook, Promise clarity, Retention, Structure, Emotional payoff, Relatability, Voice/persona, Visual & edit, Sound, Shareability, Trend leverage, Community CTA. Score Brand fit 1-5 separately. Score BEFORE looking at the virality score to avoid bias.
Virality is computed by the sheet from markers (reach vs creator median 40%, engagement 25%, shares+saves 20%, comments 15%; missing markers drop out). After writing the row, read back E:G and AF and state: does the rubric explain the result? If not, name the likely outside factor (creator size, trend timing, controversy, paid boost).
Top 3 success drivers, then "Steal this": a fill-in-the-blank template of the structure, the hook rewritten for the brand (use 02_brand/brand-brief.md; if empty, keep it generic and say so), and where a product/community moment fits.

## Step 4: file it
1. Write report.md from templates/report-template.md.
2. Move video + markers + notes + thumbnail + analysis into `01_library/<category>/YYYY-MM-DD_creator_short-topic/` (rename to video.mp4, markers.txt, notes.md, thumbnail.jpg). Never delete originals; moves only.
3. Sheet: follow the Sheets type rules (guide topic.sheets first). readCells to find the first row in 2-101 where A is blank. Write A (ID = V001…), B (exact dropdown label: Video essay/TikTok/Reels/Shorts), C, D, H-M, N-V, AG-AR, AS, AT (top 3 drivers), AU (brand idea). Leave E:G and W:AF alone. Past row 101, copyCells the formula columns down first.

## Batch & synthesis
- "Process my inbox": every video in 00_inbox, task list one item per video, short summary table at the end (title, category, virality, rubric, top driver).
- "Refresh the playbooks" (needs 5+ per category): read Library + Insights, write 03_playbooks/hook-bank.md, format-playbook.md, what-predicts-virality.md. Weight Viral/Breakout examples; flag which criteria correlate with virality per category.
- "Write scripts for <product/drop>": use top formats from the playbook + brand brief; output to 04_drafts/ with hook, beat timing, on-screen text, shot list, sound direction, CTA.
- After ~30 videos in a category, suggest updating Benchmarks to that category's library medians.