# Video skills

These are the video skills Claude uses. Each folder here is a link to the real skill in `~/.claude/skills/`, so an edit made here changes the skill itself. Skills only load from the top level of `~/.claude/skills/`, which is why the originals stay there and this folder just groups them.

To run one, type its name as a slash command, or just ask for the task and Claude picks the matching skill.

| Skill | What it does | Run it when | Read |
|---|---|---|---|
| **clip-bank-intake** | Takes new footage dropped into `Jon_Social/CLIPS/`, makes tiny previews and contact sheets, labels every clip in `CLIP-INDEX`, transcribes it, and sorts the originals into day folders without breaking edits. | New clips from the camera land in Jon_Social. `/clip-bank-intake` | [SKILL.md](clip-bank-intake/SKILL.md) |
| **video-intake-research** | Adds a YouTube, TikTok or Reel to the Content-Lab research bank: transcript, sound, narrative breakdown, rubric and virality score, a row in the Viral Video Library sheet, and brand takeaways. | You find a video worth studying, or the inbox has new ones. `/video-intake-research` | [SKILL.md](video-intake-research/SKILL.md) |
| **linkedin-motion-infographic** | Turns a static LinkedIn infographic into a 20-second square motion graphic in the house style: unfold reveal, handheld parallax, two zoom-ins with typed notes, an end card, lofi music and subtle sound effects. | A LinkedIn post needs a video version. `/linkedin-motion-infographic` | [SKILL.md](linkedin-motion-infographic/SKILL.md) · [template](linkedin-motion-infographic/templates/motion.html) · [scripts](linkedin-motion-infographic/scripts) |
| **in-this-town-video** | Makes a deadpan blocky-3D "In this town..." short from a true story: fact check, script, sped-up narrator, coded animation, one-word captions, effects, and no music so the TikTok sound can be added in the app. Includes the COBOL payroll video as a working example. | You want another "huss huss huss" explainer, or a change to one. `/in-this-town-video` | [SKILL.md](in-this-town-video/SKILL.md) · [starter](in-this-town-video/assets/starter) · [file to share](in-this-town-video.skill) |

## Related edit pipelines (not skills)

These are the per-series build scripts. Each one's README explains how to re-cut and re-render.

- **Andrew series:** [Andrew_Social/EXPORTS/series-01/README.md](../Andrew_Social/EXPORTS/series-01/README.md), with the plan in [Andrew_Social/PLAN.md](../Andrew_Social/PLAN.md)
- **Jon test series:** [Jon_Social/EXPORTS/test-series/README.md](../Jon_Social/EXPORTS/test-series/README.md)

## Adding a new video skill

Create it in `~/.claude/skills/<name>/SKILL.md`, then link it here:

```bash
ln -s ~/.claude/skills/<name> ~/Desktop/Content/"Video Skills"/<name>
```

Then add a row to the table above.
