# Zoom view and a fuller score

Two requests (2026-12-12):

1. A **Zoom** toggle at the top-right of the music card that hides the masthead and the controls
   sidebar, so the card fills the window (for screen-recording videos).
2. **More bars on the sheet** for Time and Infinite. Today both stream: `streamPiece`
   (`public/src/app/music/piece.js`) generates a `PREVIEW_BARS` = 8-bar preview, and the score
   (`public/src/app/music/score.js`) draws one `PAGE_BARS` = 8-bar page at a time, turning the page
   when the playhead crosses it. Notes mode builds and draws the whole piece up front.

## Decisions

- **Time** has a known end, and `symbolsFor` already waits for every symbol it needs before Play.
  So Time builds the whole piece up front, like Notes, and the score shows all of it (scrolling to
  follow the playhead, as Notes does). No paging, no trimming of played bars for Time.
- **Infinite** keeps streaming, but a page is as many bars as fit the visible score area
  (systems that fit the box height × bars that fit a system), not a fixed 8. Recomputed when the
  box resizes (window resize, zoom on/off). Generation keeps at least one page ahead of the playhead.
- **Zoom** is a page-level state (`data-zoom` on `<main>`), not saved: a reload shows the normal
  layout. Esc also leaves zoom. Works in Music and Colour (the Colour Result card gets the same
  button), since hiding the chrome is useful for both.

## Pieces

### 1. Zoom toggle (Music card) — done (0581346)
- `public/play.html`: an icon button (expand / collapse corners, label as SR text and tooltip
  "Zoom" / "Exit zoom") at the right end of `.playback-row`.
- New `public/src/app/zoom.js`: toggles `data-zoom` on `<main>`, updates `aria-pressed` and the
  label, handles Esc, and dispatches a `resize` so the score / roll redraw at the new width.
- CSS: in zoom, hide `.masthead` and `aside.controls`, make `.stage` one column, the card fills
  the viewport height (score area grows to fill; it scrolls inside the card).
- Browser test: toggle hides/shows masthead and controls; Esc exits.

### 2. Zoom on the Colour Result card — done (bd9a722)
- Same button in the Result card header; same module. Test.

### 3. Time builds the whole piece — done (ed57a45)
- `piece.js`: `streamPiece` for Time generates to the end (`fillStream(piece, seq, limit)`).
- `player.js` `pump()`: no trimming when the stream is done (Time); chips/roll unchanged.
- `score.js`: draw the whole piece when the stream is done (same path as Notes), so no page turns.
- Status line and downloads unchanged (export still regenerates; could use the built voices
  directly — left as is unless it simplifies).
- Note: long Time pieces (e.g. 30 min) draw many bars at once, as a long Notes piece does today.
- Tests: a 2:00 piece shows all its bars before Play.

### 4. Infinite pages fill the visible area — done
- `score.js`: replace the fixed `PAGE_BARS` with a page size computed from the box (bars per
  system from the measured widths, systems from the box height and the measured system height;
  minimum 4 bars). `pageOf` uses the current page size; a resize recomputes it and redraws.
- `piece.js` / `player.js`: preview generation and `AHEAD_BEATS` cover at least one full page.
- Tests: Infinite in zoom shows more bars than outside zoom; page turns still happen.
- As built: no page-size estimate. Each page starts where the last ended, lays out the bars
  generated ahead (up to 64) into systems by their real widths, and drops the systems that don't
  fit the box height (measured row heights). The page turns when the playhead passes its last bar.
  `pageOf` / `renderedScorePage` became `scoreShowsBeat`.

### 5. README — done alongside each piece
- Document Zoom and the new Time / Infinite score behaviour.

## Later
- A built-in "Record" button (browser tab capture with audio, `getDisplayMedia` + `MediaRecorder`),
  if OBS turns out to be awkward.
