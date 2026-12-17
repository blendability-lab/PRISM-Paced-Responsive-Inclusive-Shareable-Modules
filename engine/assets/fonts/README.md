# Fonts for the Display settings widget

The "Reading font" option in the Display settings button uses OpenDyslexic.
The build copies any `.woff` or `.woff2` files here into each lesson's `fonts/`
folder. It expects these names:

- `OpenDyslexic-Regular.woff`
- `OpenDyslexic-Bold.woff`

They are not committed. Get them from the official OpenDyslexic project
(https://opendyslexic.org, source at https://github.com/antijingoist/opendyslexic).
If you decide to commit them, add the font's license file (SIL Open Font License
1.1) next to them, as that license requires, and list it in THIRD_PARTY_NOTICES.md.

Without these files the option still works: it falls back to Comic Sans MS or Verdana.
