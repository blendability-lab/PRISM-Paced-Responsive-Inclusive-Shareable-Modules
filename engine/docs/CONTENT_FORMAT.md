# What goes in a module folder

```
modules/<slug>/
  content.py          the lesson: scenes, narration, check-ins, Apply it, practice lab, notes
  draw.js             the hand-sketched drawing for each scene
  refs.py             APA 7 references (quick notes and text version)
  pronunciations.py   optional: voice fixes for this module's names
  script.md           optional: the reviewed narration script the content came from
```

Any other file you put here (for example a changed `applylab.js`) replaces the
pipeline file of the same name for this module only.

`content.py` is plain Python. Running it writes `data.json` and `meta.json`.
Copy the example module and replace everything; the field names below are what
the pipeline reads.

## Lesson data (written to data.json)

| Name | Shape | What it is |
|---|---|---|
| `SCENES` | list of `[title, on-screen description]` | One entry per scene (the example has 12). The description is the audio description and the alt text, so describe everything on screen. |
| `CAPS` | list of `[scene index, sentence]` | The narration, one caption per line, in order. Scene indexes start at 0. This is the only text the voice reads for the main narration. |
| `PARTS` | list of part names | The lesson's parts. Each part ends with a check-in. |
| `QUIZ` | list of `{'after': last scene index of the part, 'q': question, 'o': [[option, 1 if right else 0, feedback], ...]}` | One check-in per part. Check-ins test terms and how they work; Apply it and the lab do the applying. |
| `TERMS` | list | Option letters used by the response summary. Leave as `['A', 'B', 'C']`. |
| `AP` | dict | Apply it to real life: `q`, `intro`, `lensLabel` (for example "Inclusion lens"), optional `fourLabel` (default "Include, track, validate, honor no"), `seeEx` (scenes to rewatch), `example` (a worked example with `setting`, `parts`, `q`, `steps`, `note`), and `practice` (three scenarios, each with `setting`, `see`, `parts`, `opts` as `[choice, 1 or 0, why, how to fix]`, `lens`, `four` (four answers, one per question), and `sup` (a question to bring to the supervisor)). |
| `LAB` | dict | The practice lab. `pairs`: two choose-the-match activities, each a list of `[prompt, options, right index, explanation]`. `sort`: one sort-into-two-boxes activity, a list of `[card, box 0 or 1, explanation]`, with box names in `cols` and `colsub`. `T` titles, `I` instructions, `X` takeaways, `hint`, `see` (scenes to rewatch), `fig` (optional figures). |

## Lesson details (written to meta.json)

`META` holds the file name stem `FN`, `title`, a storage `key` (unique per
module, used for saved progress), the SCORM `scorm` identifier, the page
description `search`, `idea`, `about`, `goal`, objectives `obj` (with RBT Task
List codes), the question to carry `carry`, the Task List line `tco`, the quick
notes description `notesdesc` and `subject`, the quick notes body `notes`
(blocks: `('H', heading)`, `('P', paragraph)`, `('T', bold term, text)`,
`('B', [bullets])`, `('N', [numbered])`, `('TBL', rows, caption, font size)`),
extra Markdown `mdextra`, and `keyideas`. Add `'author'` to put a name on the
quick notes, or set `author` in `config.json`.

## Drawings (draw.js)

`draw.js` must define `const SC=[...]`: one function per scene, in scene order.
Each function gets a timing helper `A` and returns SVG markup for a 1600 by
900 stage.

- `A(c, off)` is the moment the scene's caption number `c` (counting from 0
  within the scene) starts, plus `off` seconds. Use it to make each piece
  appear as the narration mentions it.
- `an(style, time, svg)` animates a piece in at that time. Styles are defined
  in `pipeline/css_orig.css` (for example `fu` fades up, `fd` fades in a figure).
- Shared sketch helpers live in `pipeline/draw_helpers.js` and
  `pipeline/helpers.js`: text (`tx`, `txw`), shapes (`box`, `circ`, `S` for a
  path), people (`fig`), speech bubbles (`bubble`, `say_`), cards, arrows,
  graph axes and markers (`axes`, `mark`, `series`, `phase`), and colors
  (`B1`, `B3`, `INK`, `SOFT`, `BG`, `SURF`, `ON`).
- Module-only helpers (a learner's hair, a coin, a feeder) go at the top of
  the module's `draw.js`.

Keep the bottom-right corner (x over 1400, y over 770) empty for the Display
settings button, and check every scene with `--stages shots`.
