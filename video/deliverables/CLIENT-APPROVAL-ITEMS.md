# Items needing client approval or material

These are the facts and footage the film needs from the client. The film does not invent any of them. Where something was missing, it uses a neutral line taken from the approved website copy, or says nothing.

## Must confirm before publishing

1. **Place: Sunwarshi, not Urlabari.** The production brief asked for an Urlabari opening. The approved biography connects Mr Sah only with **Sunwarshi, Morang** (business at **Sunwarshi–9, Reniya Bazaar**), so the film says Sunwarshi. Please confirm, or supply an approved source for Urlabari.
2. **Consent of the fire-affected family.** The Rangeli–8 relief photographs and video show the affected family, including women and a child, at a distressing moment. Please confirm the family's consent to appear in a public film. If there is no consent, we will blur or crop their faces.
3. **Relief details.** The film states that a house caught fire in Rangeli–8, that Mr Sah went to the affected family, and it lists the relief items. These come from the client's own social graphic. Please confirm them, and give the **date**, which the film leaves out.
4. **Ambient sound from the relief video.** Its original audio plays very quietly under the footage. We could not listen to it here, so please have someone check it for private conversation before publishing. It can be removed easily.
5. **Foundation name and role.** The client's graphic calls Mr Sah "अध्यक्ष, चान्दनी फाउन्डेसन" (Chair, Chandani Foundation). The approved website copy names no foundation, so the film only says "फाउन्डेसनसँग सम्बन्धित गतिविधि" (foundation-related activities). Please confirm whether to name the foundation and his role.
6. **Spelling on the client graphic.** That graphic spells the name "**परमेश्वर** प्रसाद साह". The correct spelling is **प्रमेश्वर**. The film does not show any of the graphic's text. Please correct the graphic before reposting it.
7. **"संघर्ष" (struggle) in the title line.** The brief specifies this word, but the approved biography records no particular hardship. Please confirm the title "जीवन, संघर्ष र सार्वजनिक यात्राको कथा", or choose an alternative (for example "जीवन र सार्वजनिक यात्राको कथा").

## Missing material (the film works around it now)

| Section | What is missing | What the film does now |
|---|---|---|
| Opening | Footage or photos of Sunwarshi and Reniya Bazaar (streets, market, landscape; drone if possible) | Opens on the client portrait with a place label |
| Early life | Birthplace, year, family, education, early influences, any family or archival photographs | Uses only the approved "background" copy. No early-life claims. |
| Business | Business names, years, roles; photographs of shops, supply work, agro-industry or production sites | Typography (place card, business keywords) beside portraits |
| Social work | Other dated programmes and photographs | Only the Rangeli–8 relief, which is the one documented event |
| Development | Specific projects (what, where, when, his exact role, status, who funded it), with real photos and before/after pictures | An illustration of power lines, clearly labelled "चित्रात्मक प्रस्तुति". No project is named or credited to him. |
| Politics | Party, positions, dates, photographs of public meetings | Portraits, without captions that imply a political event. No party or office is mentioned. |
| Vision | A statement in his own words, approved for use: a quote, or better, a short recorded interview | A reflective closing line drawn from the approved copy. No invented quotation. |
| Photographs | All five portraits are from one occasion, in the same suit | A different crop and layout for each use, to vary them |

## Narration

No Nepali text-to-speech voice is available on this machine, and a Hindi voice reading Nepali would sound wrong. So the film is **text-led**: the narration appears as Nepali on-screen text, with music and natural sound.

To add a voice-over:

- Record a professional Nepali voice reading `narration-script.md`, keeping each line inside its time window.
- Save the recording as `video/assets/narration/full.wav` (and `teaser.wav`).
- Run `node build.mjs`, then re-render the films (see `video/README.md`).
- To turn the burned-in text off when a voice-over is used, set the `subtitles` variable to `false`. The SRT files in `deliverables/subtitles/` then become optional captions.
