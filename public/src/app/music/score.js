/* The score: VexFlow (global Vex, loaded by play.html) draws the piece as sheet music, one system row
   per voice. Note elements are kept per voice and logical event index, for highlighting the playing
   notes. For Infinite, the score shows one page at a time: as many bars as fit the score box. */
import { $ } from '../dom.js';
import { vexKey } from '../../mappings/music/keys.js';
import { toMeasures, measuresInRange, chooseClef } from '../../mappings/music/measures.js';
import { isShown } from './tabs.js';
import { isEndless, PREVIEW_BARS } from './piece.js';

// Most bars an Infinite page may hold: the bars generated before playback (the player keeps at
// least this many generated ahead).
export const MAX_PAGE_BARS = PREVIEW_BARS;
// VexFlow durations by length in beats.
const DUR = { 4:'w', 3:'hd', 2:'h', 1.5:'qd', 1:'q', 0.75:'8d', 0.5:'8', 0.25:'16' };

// page: the Infinite page drawn last, as bars [from, to); null before any (and for Notes and Time).
let sheetEls = [], page = null, dirty = false;
// No key signature: C, notes spelled with flats.
const NO_KEY = { fifths: 0, mode: null, name: 'C' };
/* Draw the score for the piece: Notes and Time, the whole piece; Infinite, the page that holds
   `atBeat` (or, once the playhead passes the page, the next one), as many bars as fit the box. clefSetting is 'auto', 'treble' or 'bass'; key is the signature to draw and spell
   in ({ fifths, name } from keySignature). VexFlow needs a real width, so while the Sheet music tab is
   hidden this only marks the score as out of date. */
export function renderScore(piece, clefSetting, atBeat, key = NO_KEY) {
  const box = $('sheet');
  box.innerHTML = '';
  const voices = piece ? piece.voices : [];
  sheetEls = voices.map(() => new Map());
  if (!voices.length) return;
  if (!isShown('sheet')) { dirty = true; return; }
  dirty = false;
  const V = window.Vex && window.Vex.Flow;
  if (!V) { box.innerHTML = '<p class="msg">The notation library did not load. Check your connection, then reload the page.</p>'; return; }
  try {
    const nv = voices.length;
    const clefs = voices.map((vo) => chooseClef(vo.events, clefSetting));
    // Notes and Time: the whole piece. Infinite: the bars from the page start that are generated (up to
    // MAX_PAGE_BARS); the systems that don't fit the box are dropped below.
    const paged = !!piece.stream && isEndless(piece);
    let bars, from = 0;
    if (paged) {
      from = pageStartBar(atBeat);
      const to = Math.max(from + 1, Math.min(from + MAX_PAGE_BARS, Math.ceil(piece.stream.genEnd / 4)));
      bars = voices.map((vo) => measuresInRange(vo.events, from * 4, to * 4, vo.off));
    } else {
      page = null;
      bars = voices.map((vo) => toMeasures(vo.events));
    }
    const nBars = Math.max(...bars.map((b) => b.length));
    if (!nBars) { box.innerHTML = '<p class="msg">No notes to show.</p>'; return; }
    bars.forEach((b) => { while (b.length < nBars) b.push([{ ei: -1, rest: true, midi: null, beats: 4, tie: false }]); });
    const need = [];
    for (let b = 0; b < nBars; b++) need.push(Math.max(72, 26 + 22 * Math.max(...bars.map((vb) => vb[b].length))));
    const avail = Math.max(240, (box.clientWidth || 340) - 8);
    // The first bar of each system holds the clef and key signature (about 10 px per sharp or flat).
    const lead = 42 + 10 * Math.abs(key.fifths);
    const systems = [];
    let cur = [], w = 0;
    for (let b = 0; b < nBars; b++) {
      let extra = cur.length ? 0 : lead + (systems.length ? 0 : 26);
      if (cur.length && w + need[b] + extra > avail) { systems.push(cur); cur = []; w = 0; extra = lead; }
      cur.push(b); w += need[b] + extra;
    }
    if (cur.length) systems.push(cur);
    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--ink').trim() || '#000';
    /* Draw every system with stave v of system si at y = rowY[si][v], in an SVG H high. Returns the
       notes drawn (per voice) and, per system and voice, how far the notes reach above and below
       their stave's y (from VexFlow's bounding boxes; ledger lines included). */
    // The last system keeps its natural width, unless the page was cut to fit (it is then full).
    let stretchLast = false;
    const drawAll = (rowY, H) => {
    box.innerHTML = '';
    const renderer = new V.Renderer(box, V.Renderer.Backends.SVG);
    renderer.resize(avail + 8, H);
    const c = renderer.getContext();
    c.setFillStyle(ink); c.setStrokeStyle(ink);
    const drawn = voices.map(() => []);
    const reach = systems.map(() => voices.map(() => ({ up: 0, down: 0 })));
    systems.forEach((sys, si) => {
      const nat = sys.map((b, i) => need[b] + (i === 0 ? lead + (si === 0 ? 26 : 0) : 0));
      const sum = nat.reduce((a, b) => a + b, 0);
      const scale = si === systems.length - 1 && !stretchLast ? Math.min(1, avail / sum) : avail / sum;
      let x = 4;
      sys.forEach((b, bi) => {
        const bw = nat[bi] * scale;
        const staves = [];
        for (let v = 0; v < nv; v++) {
          const st = new V.Stave(x, rowY[si][v], bw);
          if (bi === 0) { st.addClef(clefs[v]); st.addKeySignature(key.name); if (si === 0) st.addTimeSignature('4/4'); }
          st.setContext(c).draw();
          staves.push(st);
          const notes = bars[v][b].map((p) => {
            const noteKey = p.rest ? (clefs[v] === 'bass' ? 'd/3' : 'b/4') : vexKey(p.midi, key.fifths);
            const n = new V.StaveNote({ keys: [noteKey], duration: DUR[p.beats] + (p.rest ? 'r' : ''), clef: clefs[v] });
            if (p.beats === 3 || p.beats === 1.5 || p.beats === 0.75) V.Dot.buildAndAttach([n], { all: true });
            drawn[v].push({ note: n, ei: p.ei, tie: p.tie, si });
            return n;
          });
          const voice = new V.Voice({ num_beats: 4, beat_value: 4 }).setMode(V.Voice.Mode.SOFT).addTickables(notes);
          V.Accidental.applyAccidentals([voice], key.name);
          // Beams must exist before the notes draw, or beamed notes also draw their own flags.
          const beams = V.Beam.generateBeams(notes);
          new V.Formatter().joinVoices([voice]).format([voice], Math.max(30, st.getNoteEndX() - st.getNoteStartX() - 14));
          voice.draw(c, st);
          beams.forEach((bm) => bm.setContext(c).draw());
          for (const n of notes) {
            const bb = n.getBoundingBox && n.getBoundingBox();
            if (!bb) continue;
            const r = reach[si][v];
            r.up = Math.max(r.up, rowY[si][v] - bb.getY());
            r.down = Math.max(r.down, bb.getY() + bb.getH() - rowY[si][v]);
          }
        }
        if (nv > 1) {
          const T = V.StaveConnector.type;
          new V.StaveConnector(staves[0], staves[nv - 1]).setType(T.SINGLE_RIGHT).setContext(c).draw();
          if (bi === 0) {
            new V.StaveConnector(staves[0], staves[nv - 1]).setType(T.SINGLE_LEFT).setContext(c).draw();
            new V.StaveConnector(staves[0], staves[nv - 1]).setType(nv === 2 ? T.BRACE : T.BRACKET).setContext(c).draw();
          }
        }
        x += bw;
      });
    });
    return { drawn, reach, c };
    };

    /* Each stave gets ROW_ABOVE px above its y and ROW_BELOW below (the prototype's fixed 104 px rows),
       or more when its notes reach further (low notes on ledger lines, high notes above the staff),
       so nothing is clipped and rows never overlap. Systems are SYSTEM_GAP apart. A first pass with
       the fixed rows measures the notes; the second draws with the fitted rows. */
    const ROW_ABOVE = 30, ROW_BELOW = 74, SYSTEM_GAP = 14, MARGIN = 6;
    const place = (above, below) => {
      let cursor = 0;
      const ends = [];
      const rowY = systems.map((sys, si) => {
        const ys = voices.map((vo, v) => { const y = cursor + above(si, v); cursor = y + below(si, v); return y; });
        cursor += SYSTEM_GAP;
        ends.push(cursor + 16);  // the SVG's height if this system were the last
        return ys;
      });
      return { rowY, H: cursor + 16, ends };
    };
    const fixed = place(() => ROW_ABOVE, () => ROW_BELOW);
    const { reach } = drawAll(fixed.rowY, fixed.H);
    const fit = () => place((si, v) => Math.max(ROW_ABOVE, reach[si][v].up + MARGIN), (si, v) => Math.max(ROW_BELOW, reach[si][v].down + MARGIN));
    let fitted = fit();
    if (paged) {
      const keep = systemsThatFit(fitted.ends, pageHeight(box));
      if (keep < systems.length) { systems.length = keep; stretchLast = true; fitted = fit(); }
      page = { from, to: from + systems.reduce((n, sys) => n + sys.length, 0) };
    }
    const { drawn, c } = drawAll(fitted.rowY, fitted.H);
    drawn.forEach((list, v) => {
      list.forEach((p) => {
        if (p.ei < 0) return;
        const el = p.note.getSVGElement && p.note.getSVGElement();
        if (el) { if (!sheetEls[v].has(p.ei)) sheetEls[v].set(p.ei, []); sheetEls[v].get(p.ei).push(el); }
      });
      for (let i = 0; i < list.length - 1; i++) {
        const p = list[i], q = list[i + 1];
        if (!p.tie) continue;
        const tie = (a, b) => new V.StaveTie({ first_note: a, last_note: b, first_indices: [0], last_indices: [0] }).setContext(c).draw();
        if (p.si === q.si) tie(p.note, q.note); else { tie(p.note, null); tie(null, q.note); }
      }
    });
  } catch (err) {
    box.innerHTML = '<p class="msg">Could not draw the score: ' + String(err && err.message || err) + '</p>';
  }
}

// The first bar of the Infinite page to draw for `beat`: the drawn page's start while the beat is on it
// (a redraw), the bar after it once the playhead passes it (a page turn), else the beat's own bar.
function pageStartBar(beat) {
  if (page && beat >= page.from * 4 && beat < page.to * 4) return page.from;
  if (page && beat >= page.to * 4 && beat < (page.to + MAX_PAGE_BARS) * 4) return page.to;
  return Math.max(0, Math.floor(beat / 4));
}

// The height an Infinite page may fill: the box's, or its max-height where the box grows with its
// content (phones).
function pageHeight(box) {
  const max = parseFloat(getComputedStyle(box).maxHeight);
  return Number.isFinite(max) ? max : box.clientHeight;
}

// How many systems, ending at `ends` (px from the top), fit in `height`; always at least one.
function systemsThatFit(ends, height) {
  let n = 0;
  while (n < ends.length && ends[n] <= height) n++;
  return Math.max(1, n);
}

// True while the drawn Infinite page holds `beat`.
export const scoreShowsBeat = (beat) => !!page && beat >= page.from * 4 && beat < page.to * 4;
// True when the score changed while hidden (or was never drawn), so showing it must redraw.
export const scoreIsDirty = () => dirty;
export const markScoreDirty = () => { dirty = true; };
// Forget the drawn page, so the next page check redraws (a new piece starts at bar 0).
export const resetScorePage = () => { page = null; };

// Show a message instead of a score.
export function showScoreMessage(text) {
  $('sheet').innerHTML = '<p class="msg">' + text + '</p>';
  sheetEls = [];
  dirty = false;
}

// Highlight (or un-highlight) the notes of voice k's event idx.
export function setScoreNoteOn(k, idx, on) {
  ((sheetEls[k] && sheetEls[k].get(idx)) || []).forEach((el) => el.classList.toggle('on', on));
}

// Keep the playing note of voice 1 in view inside the score's scroll box.
export function scrollScoreTo(idx) {
  const els = sheetEls[0] && sheetEls[0].get(idx);
  if (!els || !els.length) return;
  const box = $('sheet'), r = els[0].getBoundingClientRect(), br = box.getBoundingClientRect();
  if (r.top < br.top || r.bottom > br.bottom) box.scrollTop += r.top - br.top - box.clientHeight / 3;
}
