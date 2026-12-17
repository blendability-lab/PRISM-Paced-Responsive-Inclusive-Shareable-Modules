# Third-party pieces

Check every line below before the repository goes public. "Verify" means the
license was not confirmed from the original source while this package was made.

| Piece | Where it is used | In this repo? | License (verify) |
|---|---|---|---|
| Kokoro-82M voice model and voice pack (`kokoro-v1.0.onnx`, `voices-v1.0.bin`) | Narration | No, downloaded into `models/` | Apache-2.0 (model by hexgrad). Verify on the model card and the kokoro-onnx release page. |
| kokoro-onnx (Python package) | Runs the voice model | No, installed by pip | MIT. Verify. |
| espeak-ng (pulled in by kokoro-onnx through `espeakng-loader` and `phonemizer`) | Turns text into phonemes | No, installed by pip | GPL-3.0. A runtime dependency only; nothing from it is copied into this repo or into the lessons. Verify that this fits your chosen license. |
| ONNX Runtime | Runs the voice model | No, installed by pip | MIT |
| python-docx | Quick notes (Word) | No, installed by pip | MIT |
| soundfile, NumPy | Audio | No, installed by pip | BSD-3-Clause |
| Playwright | Tests | No, installed by pip | Apache-2.0 |
| axe-core | Accessibility tests | No, installed by npm | MPL-2.0 |
| OpenDyslexic font | Reading font option in Display settings | No, see `assets/fonts/README.md` | SIL Open Font License 1.1. Ship the license file with the fonts if you commit them. |
| Display settings widget (`pipeline/widget.html`) | Every lesson | Yes | MIT, from the WCAG-Accessibility-Button project (credited in the file's header). |
| LibreOffice | Word to tagged PDF | No, installed separately | MPL-2.0 |
| FFmpeg | WAV to MP3 | No, installed separately | LGPL or GPL, depending on the build |

Lessons built by this pipeline contain: the page code, the narration and clips
made with Kokoro, the widget, and (if present) the OpenDyslexic fonts.

## PRISM application dependencies

| Piece | License | How it is used |
|---|---|---|
| Express, multer | MIT | Local web server (npm dependencies) |
| zod | MIT | Schema validation of lesson data (npm dependency) |
| React, react-dom, react-router | MIT | Web UI (npm dependencies) |
| Vite, TypeScript, tsx, vitest | MIT / Apache-2.0 | Build and test tooling (dev dependencies) |
| Ollama + local models (qwen2.5 family) | MIT (Ollama); models under their own licenses (Qwen: Apache-2.0) | Local AI for the authoring wizard; runs on this machine only |
| whisper.cpp (whisper-cli) | MIT | Local audio-script transcription (externally installed) |
