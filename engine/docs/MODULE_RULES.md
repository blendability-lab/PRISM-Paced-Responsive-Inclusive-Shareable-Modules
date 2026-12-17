# Rules every module must follow

These are the standards the existing lessons were built to. A new module is not
done until it meets all of them. The tests check some of them; a person checks the rest.

## Accessibility: WCAG 2.1 AA is the floor

- `python run.py <module> --stages test` must end in `PASSED`: no axe-core
  violations (WCAG 2.0 and 2.1, levels A and AA) at the start, in a check-in,
  in the Apply-it section, and in the practice lab; no page errors; and no
  sideways scrolling at 320, 768, and 1280 pixels wide (reflow, WCAG 1.4.10).
- Every scene has an on-screen description (the second item in each `SCENES`
  entry). It is read aloud when audio description is on, and it goes into the
  text version. Describe everything a sighted learner would get from the picture.
- Color is never the only cue. Right and wrong answers carry a ✓ or ✗ and a
  word ("Correct", "Not quite"). Graph series use different marker shapes and labels.
- Contrast of at least 4.5:1 for text (3:1 for large text and graphic lines
  that carry meaning).
- Everything works with a keyboard and a screen reader. The practice lab
  offers a non-drag way to do every drag activity ("Place here").
- Captions (SRT), a full text version (Markdown), and an audio-only MP3 ship
  with every lesson. The quick notes ship as Word and as a tagged PDF.
- Never put anything in the bottom-right corner of the 1600 by 900 stage
  (x over 1400 and y over 770). The floating Display settings button sits there.

## Layout check (a person does this)

Run `--stages shots`, then look at every image in
`build/<slug>/work/test/sceneNN.png`. Fix any:

- text that crosses a line or other text;
- speech-bubble tails that cross other bubbles;
- poles, arms, or arrows that cross a figure;
- strike-throughs that make text hard to read (use a red ✗ and a "not this" label instead);
- anything under the Display settings button corner.

Then open `build/<slug>/out/index.html` and look at the page at phone,
tablet, and laptop widths, and at 200 percent zoom.

## Graphs

Every graph in a module uses the same x and y axes (the same scales and
ranges), and connects data points with lines within a phase, breaking the line
at each phase change.

## Colors and type

- University of Illinois Chicago colors: Navy `#001E62` and Red `#D50032` on
  white, with correct = green `#1A6B32` and not yet = red `#B10000`, each always
  paired with ✓ or ✗ and a text label.
- Arial throughout. The Display settings button offers other palettes and a
  reading font; build the page with its CSS variables so those keep working.

## People and cases

- Every module uses all-new learners and cases. Never reuse or continue a case
  from another module. Check new names against the names already used.
- Mix ages (young children, teens, adults, older adults), settings (home,
  school, clinic, community, work), and identities. Write people without stereotypes.
- Start each learner with their strengths, interests, and their own goal.
  Goals serve the person's quality of life and self-determination, not
  compliance or looking typical.
- Families are partners and experts on their own child.

## Language

- Strengths-based and anti-ableist. No deficit framing, no "suffers from",
  no inspiration framing. Follow the person's lead on identity-first or
  person-first language.
- Define each technical term right after you use it.
- Model assent: a no ends the activity. Show the RBT pausing, offering a choice,
  logging it, and telling the supervisor.
- Show the line between what the RBT does and what the supervisor decides.
- Narration does not include phrases in other languages. Say that the learner
  answers in, for example, English or Spanish.

## Sources

- Cite in APA 7. Use real, checked sources. Put them in `refs.py`.
- Map objectives to RBT Test Content Outline (3rd ed.) task codes in
  `META['obj']` and `META['tco']`.

## Pronunciation

Listen to the narration. Every name, citation author, and acronym must sound
right. Add fixes to the module's `pronunciations.py` (names in this module) or
to `pipeline/pronunciations.py` (anything shared). See the README.
