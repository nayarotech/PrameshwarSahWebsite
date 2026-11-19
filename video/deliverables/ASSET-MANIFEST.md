# Asset manifest — Prameshwar Prasad Sah biography film

Production: Nayaro Technology. Every picture in the film is a genuine client photograph or client video. Nothing is AI-generated. No stock material is used. The one illustration is drawn in code and labelled on screen as **चित्रात्मक प्रस्तुति** (illustration).

## Client media

| File in film | Source (repository path) | SHA-256 (first 12) | Where it appears | Treatment |
|---|---|---|---|---|
| `image4.jpeg` | `client-assets/portraits/image4.jpeg` | `7b9a9d36e7d1` | Opening (frame 0) and title (cut-out with his name behind him), gallery, closing portrait | Graded (navy/gold), slow push, blurred copy as background. Not stretched (`object-fit: cover`). |
| `image2.jpeg` | `client-assets/portraits/image2.jpeg` | `d64c25a7df7f` | Background section (with name lower-third), strands background, business chapter background, triptych | Same grade |
| `image1.jpeg` | `client-assets/portraits/image1.jpeg` | `bf13df7152d0` | Business keywords, triptych | Same grade |
| `image3.jpeg` | `client-assets/portraits/image3.jpeg` | `b234553d6f77` | Political chapter background and portrait | Same grade |
| `image5.jpeg` | `client-assets/portraits/image5.jpeg` | `2768c5273689` | Triptych | Same grade |
| `relief-scene.jpeg` | `SocialWorkAssets/WhatsApp Image 2026-11-12 at 11.18.50 (1).jpeg` | `e84a5d0fd578` | Social chapter background, full-frame still after the relief list | Same grade, slow push toward Sah |
| `relief-handover.jpeg` | `SocialWorkAssets/WhatsApp Image 2026-11-12 at 11.18.50.jpeg` | `bf754853f9d8` | Relief item list | Same grade |
| `relief-clip.mp4` | `SocialWorkAssets/WhatsApp Video 2026-11-12 at 11.18.14.mp4` | `96da0ed330c0` | Relief footage (documentary 1:21–1:32, teaser 0:23–0:30) | Brightened (very dark original, 848×478 at 20 fps). Its own audio is used as low ambience (−13 dB, filtered, faded in and out). |
| `relief-at-scene-crop.jpeg` | Crop of `SocialWorkAssets/904575571_…_n.jpg` (546×326 px from the main photo) | `f378c4f9ca92` (source) | Inset beside the relief still | The crop excludes the graphic's text label, which misspells the name as "परमेश्वर". None of that graphic's text is shown. |

### Derived: subject cut-outs

`assets/cutouts/image1–5.png` are the five portraits with the background removed. Apple's Vision framework did this on this machine (`tools/cutout.swift`); nothing was uploaded. Each was then cropped to the subject (`tools/trim-cutouts.mjs`). Only the background is removed: his pixels are unaltered, nothing is generated or retouched, and the cut-outs are used for depth layering.

The relief item list (rice 1 sack, dal 1 kg, soybean chunks 1 kg, salt 2 kg, clothes 4 sets, mosquito nets 2 sets, bedding 2 sets, blankets 2 sets, spices: turmeric and coriander) is typed exactly as given on the client's graphic (`904575571_…_n.jpg`).

## Text sources

| Text | Source |
|---|---|
| All narration lines except c12 and c13 | `client-assets/content/website-copy.json` (sourceId `client-profile-copy-v1`). Each line's paragraph is listed in `narration-script.md`. |
| c12, c13 (Rangeli–8 fire relief) | Client graphic `SocialWorkAssets/904575571_…_n.jpg` and the two relief photographs |
| Chapter headings and subheadings | Page titles and headings in `website-copy.json` |
| Title lines "जीवन, संघर्ष र सार्वजनिक यात्राको कथा", "जीवन र सार्वजनिक यात्राको परिचय" | Production brief |

## Typefaces

- Noto Serif Devanagari (variable), Noto Sans Devanagari (variable): SIL Open Font License 1.1, from the project's existing `@fontsource-variable` packages.

## Music and sound

- The original score is composed for this film (`src/gen_score.py` → `src/score-*.abc`) and performed by the huashu-motion synthesiser from its sample pack.
- Most instruments are CC0: Versilian Studios VSCO 2 Community Edition and the Versilian Community Sample Library. Versilian asks for credit.
- **Piano: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0. Attribution is required.** Suggested credit for the video description: *Music performed with Salamander Grand Piano V3 (Alexander Holm, CC BY 3.0) and Versilian Studios VSCO 2 Community Edition.*
- Sound effects (whoosh, reversed cymbal, chime) are synthesised by huashu-motion.
- Natural sound: the client video's own audio (see above).

## Software

- huashu-motion (HTML + GSAP composition, rendered in Chrome), GSAP (bundled licence in `vendor/`), FFmpeg.
