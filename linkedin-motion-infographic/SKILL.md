---
name: linkedin-motion-infographic
description: Turn a static LinkedIn infographic (stat tiles + headline) into a 20-second square animated motion graphic with sound, in the house style below - steady intro, paper-unfold photo reveal, handheld camera with parallax and swaying clothes, two zoom-ins with boxed details and typed notes, end card, lofi music bed and subtle sound effects. Use whenever the user asks to animate, add motion to, make a video/reel/motion graphic of, or "do the same style of video" for a LinkedIn post or infographic, or mentions the luxury price-and-value video as a reference.
---

# LinkedIn motion infographic

Builds a 1200x1200, 30 fps, 20 s MP4 from the post's static graphic content plus one
store/rack photo. The first one made with this skill: the 11/15/26 luxury post
("Luxury shoppers still buy. They skip prices that feel unearned.").

## Files

- `templates/motion.html` - the whole animation. Edit only the `CONFIG` block.
- `scripts/prep_layers.py` - builds parallax layers (room.jpg, fg.png, plate.jpg, paper.jpg).
- `scripts/record.py` - renders the template to a silent MP4, or grabs check stills (`--snap`).
- `scripts/mix_audio.py` - mixes SFX + music with the approved levels and muxes the final MP4.
- `scripts/fetch_sfx.py` - downloads the SFX kit (CC0) or searches for alternatives.

Run scripts with python3; needs playwright (chromium), ffmpeg, pillow, numpy, scipy, opencv. Use Homebrew's keg-only ffmpeg at `/opt/homebrew/opt/ffmpeg-full/bin` (put it first on PATH); plain ffmpeg 9.x lacks some filters.

## User's assets (on their computer)

Everything is local; there is no external drive. Posts live in `~/Desktop/Content/LinkedIn-Posts/`, next to the Jon_Social clip bank. It may be renamed: find the folder with `00-Assets/` under `~/Desktop/Content`. If it doesn't exist yet (it didn't on 2026-12-08), ask where the posts and assets are before creating it.
- `00-Assets/` - the brand's white-on-black logo PNG (copy it into the build as logo.png). Ask which brand the post is for and use that brand's logo and name; never reuse another brand's.
- `00-Assets/SOUNDS/` - the user's lofi backing tracks ("FREE FOR PROFIT" type beats). Pick one
  per video; rotate so consecutive posts don't reuse a track; list the folder each time (it grows).
- `00-Assets/SOUNDS/SFX/` - the approved SFX kit (paper, whoosh, whoosh2, click, keys, filmroll).
  Stage these instead of downloading. If missing, run `fetch_sfx.py --out`.
- Weekly folders `LinkedIn-Posts/MMDDYY/` hold the posts; the video goes next to the post's
  PNG as `PostN-<Segment>-Motion-<MMDDYY>.mp4`, and the week's markdown gets a note under the post.

## Workflow

1. **Gather content.** From the post/infographic: kicker, two-line headline (last word of line 2
   is the emphasized word the photo will "explain"), up to two stat tiles (value, prefix/suffix,
   label), two note texts, end-card takeaway, context line, question, sources line.
   Ask the user for a rack/store photo, a cut-out of its foreground (PNG with transparency, or
   flattened on white), and a paper/cardstock texture, unless they're reusing the previous ones.
2. **Check every claim.** Notes and end-card lines must be backed by the post's research. If the
   user supplies wording that overstates a source (e.g. "across all segments" when the study has
   no segment breakdown), build it as asked only after flagging it, and offer sourced wording.
   Credit every source in the end-card sources line. No retailer names outside the sources line.
3. **Prep layers:** `prep_layers.py --room ROOM --cutout CUTOUT --paper TEXTURE --out BUILD --keep-white-from 0.765`
   (`--keep-white-from` = fraction of width where a mirror/glass starts, so its white stays; 1.0 if none).
   Copy `templates/motion.html` and logo.png into BUILD.
4. **Fill CONFIG.** Pick the two zoom targets by cropping the room photo and looking: beat 1 a
   construction detail (pocket, seam, button), beat 2 a different garment (pattern, collar).
   `target` is in 1200-canvas coords of the unzoomed photo: canvas_x = orig_x * 1200/orig_h + offsetX,
   canvas_y = orig_y * 1200/orig_h. Match each note's label/text to what its box shows
   (e.g. pocket = workmanship, gingham = fabric). Put the note on the side away from the box.
5. **Check stills before rendering:** `record.py --dir BUILD --snap 3.9 9.9 15.5 19.8` and look at
   them: headline fits on one line each, notes don't cover the boxed detail, box sits on the detail,
   end-card lines don't collide. Then `record.py --dir BUILD --out BUILD/silent.mp4` (~5 min).
6. **Audio:** `mix_audio.py --video BUILD/silent.mp4 --sfx SFX_DIR --music TRACK --out FINAL.mp4`.
   `--music-start auto` finds the beat drop and lands it at 2.0 s (as the stat tiles land).
7. **Deliver:** send the MP4 to the chat, save it to the week folder, update the markdown note
   (media file, motion description, sound list, music credit reminder).

## Timeline (output seconds, stock 20 s)

| Time | What happens | Sound |
|---|---|---|
| 0-4.6 | Steady camera. Brand, kicker, headline word by word; emphasized word flickers on and underlines; stat tiles rise and count up; everything but the emphasized word dims | soft lowpassed clicks as tiles land (2.4, 2.66) |
| 4.6-5.8 | Photo unfolds like paper (right half, then bottom half), creases linger | lowpassed paper rustle |
| 5.8 on | Handheld shake + parallax (rack moves more than wall), clothes sway, cardstock overlay 40%, light leak, flicker, scratches | faint lowpassed film-camera hum |
| 5.8-6.8 | Push in to beat 1 | whoosh |
| 6.8-11.0 | Box draws, leader line, note card, text types with green highlight | duller clicks on box; mechanical keyboard typing |
| 11.0-11.6 | Quick pull out and push in to beat 2 (keep this ~0.5 s) | whoosh |
| 11.6-16.0 | Beat 2 same as beat 1 | clicks; keyboard |
| 16.0-17.0 | Pull out, end card fades in | soft whoosh |
| 17-20 | Takeaway, context line, question, sources | music fades out |

Retime by editing `WARP` in motion.html (output time -> design time) and moving the cues in
mix_audio.py to match.

## Style rules the user set (keep unless asked)

- Square 1200x1200; set `CONFIG.brand` to the post's brand name (the template ships with a `BRAND` placeholder). Default palette (from the first video; swap for the post's brand if it has its own): bg #0E1116, cream #FDF1DF, green #47A27B / #5BC495; Inter.
- No audience tag on the graphic; no retailer names except the sources line; no StitchSync mention;
  exposure-segment videos contain no sales messaging.
- Intro camera is steady; shake starts only after the photo unfolds.
- Whole video about 20 s; transitions between zoom points about 0.5 s; notes stay ~1 s after typing.
- Notes = boxed detail + leader line + typed text (no dictionary-style definition cards).
- Social/context lines go on the end card between takeaway and question, not on the intro.
- Sound stays subtle (video must work muted): no typewriter dings; mechanical keyboard, not a
  typewriter; shutter clicks lowpassed and quiet; paper rustle lowpassed under the music; film hum
  faint texture only; whole mix compressed and normalized to -18 LUFS (LRA ~2). These levels are
  baked into mix_audio.py.
- Music: one lofi track from 00-Assets/SOUNDS, beat drop at ~2 s, fade in 0.8 s, fade out 1.8 s.
  Remind the user to check the producer's credit terms for "free for profit" beats.
- SFX licensing: Lots of Sounds sample sounds are CC0 (commercial use, no attribution). For new
  sounds use `fetch_sfx.py --search`, check the license page, and list them in the markdown.

## Gotchas

- Serve the build folder over http; canvas `getImageData` on fg.png fails on file:// (record.py does this).
- A cut-out exported as JPEG has no alpha: prep_layers re-keys white, including the gaps between
  hangers. Check edges for white halos in the stills.
- The clean plate is a soft inpaint; parallax only reveals its edges. Keep parallax drift small.
- Write renders to a temp name and rename on success (scripts do this).
- If the user's computer is offline, deliver in chat and say the folder couldn't be reached.
