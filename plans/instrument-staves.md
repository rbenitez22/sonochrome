# Staves from the instrument

Request (2026-12-12): the score shows one staff per voice, and "Automatic" picks treble or bass by
the voice's average pitch (`chooseClef`, `public/src/mappings/music/measures.js:48`), so a piano
part straddling middle C lands on a bass staff with the high notes above it. Wanted: piano on a
grand staff (treble + bass, braced); every other instrument on one staff, with its usual clef.

## Decisions

- **Clef menu** (sheet music tools): "From the instrument" (new default), "By pitch" (today's
  Automatic, one staff), "Treble", "Bass". Treble and Bass force one staff for every voice,
  piano included. "By pitch" keeps the prototype's behaviour, so the parity tests keep a setting
  that matches it. A saved "auto" value (the form remembers it) reads as "From the instrument".
- **Staves per instrument** ("From the instrument"):

  | Instrument | Staff |
  | --- | --- |
  | Piano | grand staff: treble + bass |
  | Organ, Harp | treble (both are often written on a grand staff; say if you want that too) |
  | Marimba, Bells, Flute, Strings (violin), Square lead, Pure sine | treble |
  | Guitar | treble with the small 8 below (sounds an octave lower than written) |
  | Euphonium | bass |
  | Bass (bass guitar) | bass with the small 8 below |

  For Guitar and Bass the notes are written an octave above how they sound, as on real parts, so
  they sit on the staff instead of on ledger lines; the playback is unchanged.
- **Grand staff split:** middle C (MIDI 60) and up on the treble staff, below on the bass staff.
  Inside a bar, the staff without the note gets an invisible spacer of the same length (no rest
  clutter); a staff with nothing in a whole bar shows a whole-bar rest. A tie always joins
  equal pitches, so it never crosses staves.
- **Follow-up (after review):** a piano part whose notes all fit one staff with at most two ledger
  lines (A3 and up: treble; else E4 and down: bass) gets just that staff, so a low or high piano part
  shows no empty staff of rests. For Infinite this is decided on the bars generated at the time, so
  a long run can switch between one and two staves from page to page.
- Chips, piano roll, playback and MIDI do not change (MIDI keeps one track per voice).

## Pieces

### 1. The staff plan (pure, unit-tested) — done
- New `public/src/mappings/music/staves.js`:
  - `stavesFor(instrument, clefSetting, events)` → a list of staves for one voice, each
    `{ clef: 'treble'|'bass', octave: 0|-1, range: 'all'|'high'|'low' }` ("By pitch" uses
    `chooseClef`).
  - `splitBars(bars, staves)` → per staff, the voice's bars with notes outside the staff's range
    replaced by spacers (`{ spacer: true, beats }`), and an all-spacer bar turned into a whole rest.
- Tests: every instrument's staves; the split keeps every bar at 4 beats, keeps event indices,
  keeps ties, middle C goes up.

### 2. Drawing (score.js) — done (menu label is "Instrument", shorter, so the tools stay on one row)
- Lay out staves instead of voices: a voice's rows are its staves, a brace joins a grand staff,
  the system bracket and barlines span all staves. Spacers draw as VexFlow ghost notes; Guitar /
  Bass clefs get the 8 below and notes shifted up an octave on the staff.
- Highlighting keeps working (an event lives on one staff).
- Clef menu options in `public/play.html`; `controls.js` reads them.
- Browser tests: a piano voice draws two staves with a brace; Euphonium draws one bass staff;
  Treble forces one staff; highlighting during play on the bass staff of a piano.

### 3. MusicXML — done (checked in MuseScore 4)
- A piano part gets `<staves>2</staves>`, both clefs, `<staff>` on every note, and a `<backup>`
  between the treble and bass staves of each bar; spacers become `<forward>`.
- Guitar / Bass clefs carry `<clef-octave-change>-1</clef-octave-change>` (pitches stay as they
  sound, which is how MusicXML expects them).
- Tests: well-formed, every staff's bar adds up to 4 beats, MuseScore-style structure checks;
  "By pitch" output still equals the prototype's.

### 4. README — done alongside each piece
- The Clef menu, the staves per instrument, the new module.
