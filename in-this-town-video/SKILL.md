---
name: in-this-town-video
description: Make a deadpan blocky-3D "In this town..." / "huss huss huss" short (Roblox-story style, vertical, 30-60 s) from a true story or a script - fact check, script, sped-up pitched narrator, coded 3D animation, one-word captions, sound effects, and a master with no music so the TikTok sound can be added in the app. Use whenever someone asks for an "in this town" video, a Roblox-style story or animated meme explainer, a "Part 2" of the Formal Verification / COBOL payroll video, or "another one like the payroll video", and also for changing a line, number, caption or shot in one of these videos.
---

# "In This Town" video

Turns one true story into a 30-60 s vertical short: flat, bored narrator, blocky 3D town, one word on screen at a time, and something panting "HUSS. HUSS. HUSS." between story beats. The first one made this way was the 43 s California COBOL payroll video. It is included whole in `assets/starter/`, so there is always a working video to change rather than a blank page.

## Start

Copy the starter into a new folder where the person keeps their videos. Don't edit the copy inside the skill.

```bash
cp -R <this skill>/assets/starter "<new project folder>"
cd "<new project folder>/scene" && npm ci && cd ..
python3 make.py doctor
```

Needs ffmpeg, Node 20.11+, Google Chrome and Whisper (`mlx-whisper` on Apple silicon, `openai-whisper` elsewhere). Built and tested on an Apple silicon Mac; the Linux and Windows paths are untested.

`python3 make.py all` in an untouched copy rebuilds the payroll video in under a minute. Do that first on a new computer: if it works, the setup is right.

| File | What it holds |
|---|---|
| `SCRIPT.md` | The words, with a note for each silent beat |
| `edit.json` | Every timing: which piece of which recording plays when, huss hits, sound effects and levels |
| `audio/` | Recordings, `words/` (when each word is said), `sfx/` |
| `scene/kit.js` | Reusable parts: people, town, capitol, basement, old mainframe, new computer, signs, money |
| `scene/shots.js` | The shots, plus the end title and captions (`overlay`) |
| `make.py` | All the commands; run it with `-h` |

## Workflow

Stop for the person's OK at the three points marked **OK**. Those are the cheap moments to change direction; after them, changes cost a re-record or a re-render.

### 1. Facts first
List every claim in the story and find a source for each. Open the page itself: a search excerpt isn't a source. Note the outlet and date.
- **Check present-tense numbers are current.** The payroll script said "260,000 workers get paid"; that was a 2014 figure and the current one was 320,000. It was caught after the render and cost a re-record.
- Say plainly what a number covers. "They tested it on 1,500 people" is there because the errors hit a pilot, not every worker.

### 2. Script — **OK**
About 75-90 words for 40-45 s, or 20-25 words and one HUSS ×3 for 12-15 s. Short, plain sentences, never winking at the joke. The shape:

1. "In this town, [absurd true fact in the present tense]."
2. HUSS ×3
3. "This town is called ___." Then how it got this way.
4. The confident fix ("Naturally, ..."), then a silent visual beat
5. The cost, then failures as a run of very short lines ("Some were overpaid.")
6. Back to where it started, then HUSS ×3, now sweating
7. Everything stops. The actual point, in two sentences.
8. The idea the video is really about, a title card, one last quiet huss

Decide **who husses**. In the meme it's the sound of someone working alone while everyone else parties, so give it to whatever quietly does the work (here, the old mainframe). Bring it back three times.

Use original characters: no Roblox logo, and not the original creator's character or outfit.

### 3. Voice — **OK**
Let the person choose from 2-3 narrators reading the real script, already sped up, because speed and pitch change a voice's character completely.

The payroll narrator is **Jake**, a Higgsfield preset (`voice_type: preset`, `voice_id: 76fe86d8-bf3a-5ed8-ba52-f793b29cf71f`, `model: auto`, `use_case: voiceover`). It spends Higgsfield credits, so say so first. Without Higgsfield, any flat text-to-speech read or a person's own recording works. Reuse Jake for sequels so the series sounds the same. Only use a real person's voice with their permission.

Spell numbers out for the voice ("three hundred twenty thousand"). Then:

```bash
python3 make.py voice raw-read.mp3 story1      # 1.35x, pitch rises too; prints every word with its time
```

Use a new name each time; it refuses one that exists. The result is `audio/story1.wav`, so entries in `edit.json` say `"file": "story1.wav"`. Leave HUSS out of the read: it's a separate recording, `huss-raw.mp3`.

Raising pitch along with speed is what makes it sound like the meme. It's the same as CapCut speed with "keep pitch" off.

Read the printed words against the script. If one is misheard (Jake's "Naturally" came out as "Laterally"), re-record that sentence with its neighbour, two takes. Slowing it down or boosting the sound didn't fix it.

### 4. Time it
For a new story, first clear the payroll one out of `edit.json`: replace `lines`, `huss`, `sounds`, `caption_fix`, `keep_case` and `duration`. Then fill `lines` in `edit.json`: `file`, `in` and `out` (seconds in the recording), and `at` (seconds in the video). Cut at sentences and leave holes: about 2.5 s for each HUSS ×3, 2 s for a visual gag, 1 s of silence before the point. Silence is most of the comedy.

Set `duration`, `huss` (the moment of each hit) and `sounds`. `huss-raw.mp3` has hits at 0.06, 0.86 and 1.68 s, so a sound at 5.1 means hits at 5.16, 5.96 and 6.78. Write a soft one as `{"at": 41.96, "quiet": true}`. `caption_fix` corrects a misheard caption word; `keep_case` lists words that keep their capitals.

```bash
python3 make.py timeline
```

Run it after every change to `edit.json` (`snap` and `all` do it for you).

Read the "NOT used" list. Every word there should be one you meant to cut. This is how a caption silently disappears.

### 5. Shots
Write a table of shot, time and picture first, with cuts landing on words. Then edit `scene/shots.js`. Each shot is `shot(start, end, (scene, camera, length) => { build...; return t => { move things; look(...) } })`, where `t` counts from the start of that shot. Shots must meet exactly and end at `duration`; it stops with an error if they don't.

- A new picture every 1-3 s, hard cuts, a small steady camera push. One idea per shot.
- Night for the premise, bright day for the confident fix, night again after it fails.
- Motion must depend only on `t` (use `rnd(i)`, never `Math.random`). Frames are rendered out of order by three workers, so anything else flickers.
- The frame is tall and narrow. Wide things get cropped: pull the camera back or bring things together.
- Captions sit at y=1450 of 1920, above TikTok's buttons. Keep faces and signs above that.
- The end title's words and start time are `TITLE`, `PART` and `END` near the top of the file.
- Re-label the props: `mainframe(scene, hits, { label: 'PRINTER', paper: ['OUT OF', 'INK'], code: [...] })` and `basement(scene, pile, 'BOX LABEL')`. Its paper and sweat stay at the centre of the scene, so move the camera rather than the mainframe in a HUSS shot.
- `room(...)`, a plain indoor set, is defined in `shots.js`. `town()` always includes the capitol; for another place, build from `sky()`, `box()` and `car()`.
- Text on two-sided props (paper, money) reads backwards from behind, so keep the front to the camera.

Look before rendering, one or two stills per shot:

```bash
python3 make.py snap 1,5.98,8.4,11.5          # then open scene/snaps/sheet.png
```

Actually open the sheet. Look for cropped signs, props that read as something else (a coin at chest height looked like a necklace), and hidden faces.

### 6. Render, mix, check
```bash
python3 make.py all
```

This gives `build/final.mp4`: 1080x1920, 30 fps, −14 LUFS, peak under −1 dB. `check` transcribes the finished video and compares it with the captions. Open `build/sheet.png`, explain or fix every difference it lists, then ask the person to listen once, since you can't hear tone.

For effects, any source with usage rights works. Keep them quiet under the voice; the levels in the starter's `sounds` are a good guide.

### 7. Music: leave it out
Don't generate music or bake any in. The master has only voice and effects, so the real sound can be added in TikTok, which links the video to that sound. We have no proof this increases reach.

- For this format, use **"Numbers" by TEMPOREX (2017)** at about 10-15% volume. One site names it as the original's music and Shazam matched it on a popular follow-up, but Shazam found no match on the original. Have the person compare by ear.
- Not the viral "original sound - larpniverse" at normal volume: it contains that creator's narration, which would talk over yours.
- Business accounts may have a smaller music library, so check that the song is available.
- Trends move. If this is months old, check what current videos use.

### 8. Copy and posting — **OK**
Two or three sentences that say only what the video says. The payroll one:

> In this town, 320,000 government workers get paid by software from the 1970s. California spent $262 million trying to replace it, then went back to the old system. Formal verification, part 1.

Hand over the video, the copy and the music note. Never post or schedule without a clear yes.

## Changing a finished video

- **One line or number:** record just that sentence, run `make.py voice take.mp3 line-name`, and point that entry in `lines` at the new file. Keep the same `at` if it fits the gap. Update `SCRIPT.md` and the copy too.
- **A shot:** edit it, `snap` it, then `make.py all`.
- **Part 2:** keep Jake, the mainframe, the engineer and the caption style; change the story, shots and title.
