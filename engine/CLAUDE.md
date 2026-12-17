# Working in this repository

This repo builds narrated explainer lessons for RBT training. Read README.md
for setup and stages, docs/MODULE_RULES.md for the standards every module must
meet, and docs/CONTENT_FORMAT.md for what goes in a module folder.

- Build: `python run.py modules/<slug>` (all stages) or `--stages a,b,c`.
- Never edit files in `build/`; they are regenerated. Edit `modules/<slug>/` or `pipeline/`.
- After any change to `pipeline/` or a module, run at least
  `--stages build,test`. The test must print `PASSED`.
- After changing a drawing, run `--stages build,shots` and look at every scene
  image for overlaps before calling it done.
- Narration is slow (about a minute of CPU per 5 minutes of audio, plus clips).
  Re-render only what changed.
- Never reuse a learner or case from another module. Check new names against
  every `modules/*/content.py`.
- Use strengths-based, anti-ableist language. Define each technical term right
  after using it. Never use deficit framing.
- Ask the maintainer before changing lesson content, the page shell's
  behavior, or anything that changes what learners see.
