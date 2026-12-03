# Unlocking Stories! (new creative direction)
Independent branch `new-creative-direction`, styled from the Figma page "A New creative direction". Design tokens are at the top of `styles.css`, shapes in `shapes.js`.
Plain HTML/CSS/JS, no install. Built from the Figma "Prototype" page.

    python3 -m http.server 5174 --bind 127.0.0.1

Open http://localhost:5174

- Text and stops: `data.js`. To use GPS, fill in `lat`/`lng` for all four stops; until then the walk is simulated.
- Camera and GPS work on localhost. On a phone they need an HTTPS host.
- Narration: `assets/audio/*.m4a` (one per story, one per word), made with the open-source Kokoro voice. To use another voice, replace the files with the same names and update `timings.js`, which drives the captions. The four Tongva word recordings are synthesized from phonetic spellings; have a Tongva speaker check or replace them.
- Stop 2 AR (`ar.js`): looks for moving blue or green in the lower part of the camera picture, then floats `assets/tiat.glb` (the Meshy model cut to 40,000 triangles). It is a color check, so a blue floor can fool it; "Place it here" appears after 6 seconds.
- Share post (`post.js`): 1080x1920 image. Websites can't open Instagram or Facebook story editors directly, so the buttons open the phone's share sheet (or save the image on a computer).
- `Finish story`, `Simulate walk`, `Home` and `Restart the walk` are prototype controls that are not in the Figma file.

## Test on a phone
    python3 serve-phone.py

Open the printed https link on a phone on the same Wi-Fi and accept the certificate warning (the certificate is made on this Mac). Stop with Ctrl+C.

## Pronunciation used
| Word | Sounds (IPA) | Source |
|---|---|---|
| Ooxor | ˈʔoːxoɾ | 7o:xor/ in the UT Austin hunter-gatherer database (earth/soil); stress assumed |
| Ti'at | ˈtiː.ɑt (Tee-aht), no stop between the syllables | given by the project author |
| lineage (English, in the Ooxor story) | ˈlɪn.i.ɪdʒ (LIN-ee-ij) | standard English; the voice had said ˈlaɪn.ɪdʒ |
| abalone (English, in the stories) | ˌɑbɑlˈOni (aah-bah-low-knee) | given by the project author |
| Aapo | ˈʔaːpoʔ | 7a:po' / ˈʔa:poʔ in the same database (Harrington 412) |
| Moomat | ˈmoːmat | from its spelling only; no source found |

Voice scripts are in `tools/` (`n.py` records the stories and ti'at). They need Python with onnxruntime, numpy, misaki, num2words, spacy (en_core_web_sm), phonemizer-fork and espeakng-loader, plus the Kokoro model files. Have a Tongva speaker check every word.

## Stop 1 AR
`hand.js` finds a hand with Google MediaPipe Hand Landmarker (Apache 2.0, in `vendor/mediapipe`, runs on the device) and lands one `assets/acorn.glb` on the palm. A new acorn then falls from the top every `GIFT.every` seconds (up to 10 in the hand); each hangs for `GIFT.hang` seconds, then falls to the story panel in `GIFT.fall` seconds, speeding up as it goes. A missed one fades as it nears the story panel. The word and its delay are `GIFT` in `data.js`. "kwaar" was supplied by the project author; have a Tongva speaker confirm it.

## Stop 3 AR
`reef.js` draws a rock, kelp and anemone (`assets/reef.glb`, the Meshy model cut to 46,000 triangles) in the corner of the camera view, with four clownfish (`assets/fish.glb`). Which points may sway is baked into the model as `_KELP` and `_ANEM`, found by texture color (`tools/reef.py`). The water is a separate layer that goes from sea green to blue over the story.

## Stop 4 AR: "Moomat: Water Connects"
Opens from stop 4 in the app (`waterScene` in `app.js`), and alone as `moomat.html`. `moomat.js` draws the scene (`startMoomat`), `moomat-screen.js` is the camera, narration and story panel, `moomat.css` the look. All nine scenes are a function of the story's current time, and start on cue words found in `timings.js`. The models in `assets/` (`tule`, `marsh`, `heron`, `pelican`, `cockles`) were cut from the Meshy files with `tools/models.py`. Still missing: `soapstone.glb`, `mussel.glb`, `abalone.glb`; shapes made in code stand in until each is added to `assets/` and set to `true` in `MODELS`. The places of the communities are artistic, not a map. Names, goods and the use of the ti'at need a Tongva reviewer. The screen fires `moomat:continue` when Continue is tapped.

## Human narration (branch human-narration)
The four story recordings in `assets/audio` (ooxor, tiat, aapo, moomat) are the human narrations, with creaky phrase endings and short pitch squeaks smoothed (`tools/human/fix.py`). The word recordings (`word-*.m4a`) are still the synthesized voice.
Caption timings in `timings.js` were made by lining each recording up with the earlier synthesized one (same text, known word times; `tools/human/align.py`), then snapping every word after punctuation, and every longer pause, to where the speaker's pause ends (`tools/human/snap.py`). If a recording changes, run both again.
