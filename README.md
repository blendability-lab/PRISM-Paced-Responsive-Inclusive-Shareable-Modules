<p align="center">
  <img src="web/src/prism-icon.png" width="160"
       alt="PRISM icon: on a red-to-purple gradient circle, a white line drawing of a laptop whose screen shows a person presenting beside a graduation cap and a bulleted list" />
</p>

# PRISM — Paced, Responsive, Inclusive, Shareable Modules

PRISM builds short, narrated, hand-sketched explainer lessons — the kind with
animated SVG scenes timed to a warm narration, check-ins that unlock the lesson
part by part, an "Apply it to real life" section, and a practice lab. Every
lesson ships with captions, audio description, a transcript, quick notes (Word
and tagged PDF), an MP3, a Markdown text version, a SCORM 1.2 package for an
LMS, and a standalone copy for any web host.

**Everything runs on your own computer.** The narration voice is Kokoro-82M
(offline, CPU). The authoring wizard uses local AI through Ollama. Audio
scripts are transcribed locally with Whisper. No lesson content is ever sent
to an outside service.

PRISM wraps the `engine/` pipeline (scene engine, TTS, accessibility tests,
packaging) in a web app with:

- **A lesson wizard** — give it a topic and source readings, or upload a
  written script, or upload an *audio* recording of yourself talking through
  the lesson. Local AI drafts the outline, the scene-by-scene script, the
  check-ins, the apply-it scenarios, the practice lab, and a drawing plan for
  every scene — with a human review/edit gate at every step. Character names
  are automatically checked against every other lesson so people are always new.
- **A build dashboard** — run pipeline stages with live logs, preview the
  finished lesson, review scene screenshots, read the accessibility test
  report (axe-core, WCAG 2.1 AA, reflow), and download the packages.
- **A pronunciation workbench** — see the phonemes the voice will use, add
  respellings or phoneme fixes, and re-render only the clips that changed.
- **A setup doctor** — one screen that checks and fixes everything (Python
  environment, voice model download, Playwright, FFmpeg, LibreOffice, Ollama).

## Quick start

You need [Node.js](https://nodejs.org) 18+, Python 3.10+, FFmpeg,
LibreOffice, and [Ollama](https://ollama.com) (for the wizard).

```bash
git clone https://github.com/blendability-lab/PRISM-Paced-Responsive-Inclusive-Shareable-Modules prism
cd prism
npm install
npm run build
npm start          # → http://127.0.0.1:4100
```

Open **Setup** in the app and press the Fix buttons — they create the Python
environment, download the voice model (~350 MB, one time), and install the
test browser. When every row is green, open the example lesson
(`one-trial-at-a-time`) and press **Full build**.

For the wizard, pull the two local models once:

```bash
ollama pull qwen2.5:14b        # writing
ollama pull qwen2.5-coder:14b  # drawing plans
```

For audio-script transcription: `brew install whisper-cpp` and download a
model, e.g.
`curl -L --create-dirs -o ~/.cache/whisper/ggml-base.en.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin`

## How a lesson gets made

1. **Sources** — topic + pasted/uploaded readings, or your own written or
   recorded script.
2. **Outline** — parts, scenes, people (all-new names, enforced), terms.
3. **Script** — per part: captions (one short sentence each — the voice reads
   exactly these), each scene's on-screen description (doubles as audio
   description and alt text), and the part's check-in.
4. **Extras** — apply-it scenarios, practice lab, lesson details, references.
   References are the one thing to always verify by hand.
5. **Scenes** — the AI picks a sketch template per scene (conversation, card
   strip, list reveal, diagram, graph…) and times each piece to the narration;
   a smoke-render shows thumbnails in seconds. Raw-JS mode for hand-drawn scenes.
6. **Build** — assembly validates everything together (caption coverage,
   check-in placement, scene references), writes the module files, and runs
   the pipeline. The `test` stage must print `PASSED` (WCAG 2.1 AA + reflow).

Every accepted step is saved in `engine/modules/<slug>/.wizard/`, so a lesson
can be resumed, regenerated section by section, or edited by hand at any time.

## Repository layout

```
server/   Express + TypeScript: stage runner (SSE logs), doctor, wizard API,
          Ollama generation with schema validation + repair, smoke harness
web/      React + Vite UI (Filament dark theme)
engine/   the explainer pipeline: scene engine, Kokoro narration, quick notes,
          SCORM/standalone packaging, axe-core E2E tests — see engine/README.md
scripts/  sync-engine.sh — pull engine updates from the working copy
```

`npm run dev` starts the server (tsx watch) and Vite with proxying for UI work.
`npm test` runs the server test suite (job runner, schemas, invariants, codegen).

## Atrium

PRISM is also an [Atrium](https://github.com/Tech-Inclusion-Pro) module: Atrium
spawns the PRISM server and embeds this UI. Point Atrium at a non-default
location with `~/.config/Atrium/prism.json`: `{"repoPath": "/path/to/prism"}`.

## License

Apache License 2.0 — see `LICENSE`. Note: `engine/LICENSE` is still the
pipeline's original placeholder; until it is updated, treat the root
Apache-2.0 as governing. Third-party pieces keep their own licenses — see
`THIRD_PARTY_NOTICES.md`.
