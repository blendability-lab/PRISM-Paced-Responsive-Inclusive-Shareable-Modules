# Narrated explainer lesson pipeline

This repository builds short, narrated, hand-sketched explainer lessons for
training Registered Behavior Technicians (RBTs). Each lesson is one web page
with:

- animated scenes drawn as SVG line sketches, timed to a narration;
- check-ins that unlock the lesson part by part, an "Apply it to real life"
  section with feedback, and a practice lab;
- captions, audio description, a transcript, speed control, read-aloud
  check-ins, and a movable Display settings button (text size, spacing,
  palettes, reading font);
- downloads: quick notes (Word and tagged PDF), an MP3, captions (SRT), a
  Markdown text version, and a response summary the learner can hand in;
- a SCORM 1.2 package that reports completion to a learning management system,
  and a standalone copy for any web host.

Everything runs on your own computer. The narration voice is Kokoro-82M, an
open text-to-speech model that runs offline on a CPU. No lesson content is sent
to any outside service.

One full example module is included: `modules/one-trial-at-a-time/`.

## Set up (once)

You need Python 3.10 or newer, Node.js 18 or newer, FFmpeg, and LibreOffice.

```bash
# 1. Python packages, in a virtual environment
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# 2. A browser for the tests (or set CHROME_PATH to an installed Chrome)
python -m playwright install chromium

# 3. axe-core, the accessibility test engine
npm install

# 4. FFmpeg (WAV to MP3) and LibreOffice (Word to tagged PDF)
#    macOS:  brew install ffmpeg && brew install --cask libreoffice
#    Ubuntu: sudo apt install ffmpeg libreoffice-writer
```

### Get the voice model

Download the two Kokoro model files from the kokoro-onnx GitHub releases into
`models/` (about 350 MB, not committed):

```bash
curl -L -o models/kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -L -o models/voices-v1.0.bin  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

The voice is `af_heart` at speed `0.95`. Keep one voice for every lesson and
every clip, so learners hear the same voice throughout. Both are set in
`config.json`.

### Fonts (optional)

Put `OpenDyslexic-Regular.woff` and `OpenDyslexic-Bold.woff` in
`assets/fonts/` so the reading-font option uses OpenDyslexic. See
`assets/fonts/README.md`.

### Settings

`config.json`:

| Key | What it does |
|---|---|
| `author` | Name on the quick notes file's properties |
| `voice`, `speed` | Kokoro voice and speed |
| `model_dir` | Where the model files are (relative to this folder, or absolute) |

Environment variables override it: `EXPLAINER_AUTHOR`, `KOKORO_VOICE`,
`KOKORO_SPEED`, `KOKORO_MODEL_DIR`, plus `CHROME_PATH` and `AXE_PATH` for tests.

## Build a lesson

```bash
python run.py modules/one-trial-at-a-time
```

That runs every stage in order. The finished lesson is
`build/one-trial-at-a-time/out/index.html` (open it in a browser), and the
packages are in `build/one-trial-at-a-time/dist/`. A full build takes a few
minutes; the narration and the clips take most of it.

To run only some stages:

```bash
python run.py modules/one-trial-at-a-time --stages build,notes,texts,dist,test
python run.py --list
```

| Stage | What it does |
|---|---|
| `content` | Runs the module's `content.py`, which writes `data.json` and `meta.json` |
| `narrate` | Renders the narration from the captions (`narration.mp3`, and `narr.json` with each caption's timing) |
| `clips` | Renders the short clips: audio description per scene, read-aloud check-ins and feedback, scenarios, lab instructions |
| `build` | Assembles `index.html` from the page shell (`pipeline/partA.html`, `partC.js`, `widget.html`), the scene drawings, and the module data |
| `notes` | Writes the quick notes Word file, then a tagged PDF with LibreOffice |
| `texts` | Writes the captions (SRT) and the Markdown text version |
| `fonts` | Copies the OpenDyslexic fonts into the lesson |
| `dist` | Makes the course standalone zip and the SCORM 1.2 zip |
| `test` | Clicks through the whole lesson in a headless browser, runs axe-core at four points, and checks reflow at 320, 768, and 1280 pixels. Fails on any problem |
| `shots` | Saves a screenshot of every scene's end state to `build/<slug>/work/test/` |
| `bundle` | Puts the packages and downloads into one `<FN>_All_Files.zip` |

Change a caption? Run `content,narrate,clips,build,texts,dist,test,bundle`.
Change only a drawing? Run `build,dist,shots`.

`--score` sets what SCORM reports: `completion` (default, 100 for finishing
every part), `first-try` (percent of check-ins right on the first try), or
`split`.

## Make a new module

1. **Script.** Write the narration scene by scene, with what is on screen for
   each scene, the check-ins, the Apply-it scenarios, and the lab. Get it
   reviewed before you build. `modules/one-trial-at-a-time/script.md` shows the format.
2. **Content.** Copy `modules/one-trial-at-a-time/` to `modules/<new-slug>/`
   and replace everything in `content.py`, `draw.js`, `refs.py`, and
   `pronunciations.py`. Give it a new `FN`, `key`, and `scorm` id. See
   `docs/CONTENT_FORMAT.md`.
3. **Narration.** Run `--stages content,narrate`, then listen to
   `build/<slug>/out/narration.mp3`. Fix any word that sounds wrong (next
   section) and run it again.
4. **Build.** Run the remaining stages: `clips,build,notes,texts,fonts,dist`.
5. **Test.** Run `test` and `shots`. The test must say `PASSED`. Look at every
   scene screenshot for overlaps (see `docs/MODULE_RULES.md`).
6. **Zip.** Run `bundle`.

Every module must follow `docs/MODULE_RULES.md`: WCAG 2.1 AA, the color and
type rules, the layout check at several widths, all-new cases, and
strengths-based language.

## Fix how a word is said

Captions always keep the normal spelling. Fixes change only what the voice reads.

1. See what the voice will say:
   ```bash
   cd build/<slug>/work && python ../../../pipeline/voicelib.py --phonemes "Ximena"
   ```
2. Try a respelling first. Add it to `TEXT` (find and replace) or `WORDS`
   (whole words only, for short acronyms) in the module's `pronunciations.py`
   for a name in that module, or in `pipeline/pronunciations.py` for
   something every module uses:
   ```python
   TEXT = [('Lindqvist', 'Lindkvist')]
   WORDS = [('DTT', 'D T T')]
   ```
3. If the stress is still wrong, swap phonemes. Copy the phonemes the voice
   printed in step 1 and give the ones you want:
   ```python
   PHONEMES = [('zˈaɪmnə', 'hiːmˈɪnə')]        # Ximena: hee-MIN-ah
   CHECKS = {'Ximena': 'zˈaɪmnə'}               # fail loudly if the voice changes
   ```
4. Re-render only what changed: `--stages narrate` for the narration, or
   `cd build/<slug>/work && python clips.py q1 s2a` for single clips.

Already in the shared list: "Ms." is read "Mizz", "Mrs." is read "Missus",
"Dr." is read "Doctor", RBT and other acronyms are spelled out, and the cited
authors Catrone (kuh-TROH-nee), Cihon (shee-enn), and Denegri are fixed.

## What is in this repository

```
run.py                  runs the stages for one module
config.json             author, voice, speed, model folder
pipeline/               shared code every lesson uses
  partA.html            page shell: layout, styles, player, downloads list
  css_orig.css          base styles and animation styles
  partC.js              player, gating, check-ins, SCORM, response summary
  applylab.js           Apply it and practice lab
  scenes.js             timing engine
  helpers.js            core SVG helpers
  draw_helpers.js       shared sketch helpers
  widget.html           Display settings button
  build.py              assembles index.html
  narrate.py, clips.py  narration and clips
  voicelib.py           Kokoro voice
  pronunciations.py     shared pronunciation fixes
  notes.py, texts.py    quick notes, captions, text version
  dist.py, manifest.xml standalone and SCORM 1.2 packages
  test/e2e.py           end-to-end and accessibility test
  test/shots.py         scene screenshots
modules/<slug>/         one folder per lesson
docs/                   module rules and content format
models/, assets/fonts/  downloaded files (not committed)
```

The page shell came from an earlier lesson, so `build.py` patches some of its
text by exact match and stops with a clear message if a match is missing. If
you edit `partA.html` or `partC.js`, run `build` and `test` right away.

## License

See `LICENSE` and `THIRD_PARTY_NOTICES.md`.
