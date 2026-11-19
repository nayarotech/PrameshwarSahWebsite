# Biography film — प्रमेश्वर प्रसाद साह

A cinematic biography documentary built as code. It is produced by Nayaro Technology for the website and social media. There is one source, rendered in four cuts:

| Cut | Size | Length | Rendered file |
|---|---|---|---|
| Documentary | 1920×1080 (16:9) | 3:03 | `deliverables/video/prameshwar-sah-documentary-16x9.mp4` |
| Documentary, vertical | 1080×1920 (9:16) | 3:03 | `deliverables/video/prameshwar-sah-documentary-9x16.mp4` |
| Teaser | 1080×1920 (9:16) | 1:00 | `deliverables/video/prameshwar-sah-teaser-9x16.mp4` |
| Teaser | 1920×1080 (16:9) | 1:00 | `deliverables/video/prameshwar-sah-teaser-16x9.mp4` |

All four are 30 fps, H.264 with AAC audio, −14 LUFS. The files in `deliverables/video/` are web-optimised (CRF 20, fast-start, about 50–60 MB for 3 min and 20 MB for 1 min). The high-quality masters are in `deliverables/video/master/`. Nepali narration text is burned in. Sidecar subtitles are in `deliverables/subtitles/` (`*.ne.srt` and `*.en.srt`).

Read these before publishing:
- `deliverables/CLIENT-APPROVAL-ITEMS.md`: facts, consent and footage still needed.
- `deliverables/ASSET-MANIFEST.md`: every source file and licence, including the required piano credit.
- `deliverables/narration-script.md`: the complete Nepali script with timings, English translation and the source of every line.

## Layout

```
src/story.json     every word, fact, shot and timing (both cuts) — edit this first
src/film.js        the shots (opening, feature, strands, chapter, place, keywords, clip, relief, photo,
                   illustration, steps, gallery, converge, portrait, endcard), the transitions
                   (gold-thread wipe, push with motion smear, zoom, fade) and the GSAP timeline
src/film.css       the visual system: navy #101C30, gold #C6A56A, off-white #F5F2EC; Noto Serif/Sans Devanagari
src/gen_score.py   writes the original score (src/score-full.abc, src/score-teaser.abc)
assets/            client media (copies), subject cut-outs (+ meta.json), fonts, grain texture;
                   assets/narration/ for a future voice-over
tools/             cutout.swift (Apple Vision background removal, local), trim-cutouts.mjs, tile.sh
build.mjs          generates films/<cut>/ projects, ambience tracks, SRTs and the narration script
films/             generated render projects (git-ignored; rebuild any time)
```

Devanagari text is only ever split at spaces, never into letters, so conjuncts and vowel signs always shape correctly. The masks that reveal headings leave room for reph and long-ī marks above the line.

## Rebuild and render

Requirements: Node 22+, FFmpeg, Google Chrome and the `huashu-motion` skill (`~/.claude/skills/huashu-motion/bin/om`).

```sh
cd video
python3 src/gen_score.py                          # only after changing the music
node build.mjs                                    # all four projects + SRTs + script
OM=~/.claude/skills/huashu-motion/bin/om
$OM check films/documentary-16x9                  # layout and contrast checks
$OM studio films/documentary-16x9 --no-open       # live preview: scrub, comment, adjust variables
$OM render films/documentary-16x9                 # → films/documentary-16x9/out/index-vN.mp4
```

`om render` re-synthesises the soundtrack (score, sound cues and the relief clip's natural sound) before it encodes. Copy the finished file into `deliverables/video/`.

## Common changes

- **Wording or timing:** edit `src/story.json` (`lines`, then `cuts.full.captions` / `cuts.teaser.captions`). Then run `node build.mjs`. Section labels sit on the music's bar lines (one bar = 3.333 s at 72 bpm). If a section boundary moves, change the bar counts in `gen_score.py` to match.
- **Turn off burned-in text** (for example, once a voice-over exists): set the `subtitles` variable to `false` with `om set subtitles=false films/<cut>`, or in the studio.
- **Add a voice-over:** put `assets/narration/full.wav` and `assets/narration/teaser.wav` in place. Both start at 0:00 and are read to the script's timings. Then run `node build.mjs` and render. The voice is mixed in as its own track, so lower the music gains in `gen_score.py` (roughly −6 dB) if it competes.
- **Replace a photograph:** put the file in `assets/media/` and change the `img` of that shot in `story.json`.

## Regenerating the cut-outs

```sh
for i in 1 2 3 4 5; do swift tools/cutout.swift assets/media/image$i.jpeg assets/cutouts/image$i.png 0.5 0.45; done
NODE_PATH=../node_modules node tools/trim-cutouts.mjs
```
