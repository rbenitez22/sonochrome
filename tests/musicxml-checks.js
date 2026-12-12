// Test helper (not a test file): structural checks on a MusicXML score, with no DOM.
// Shared by the π equivalence tests and the Thue–Morse run (3d), which has no prototype to compare with.
import assert from 'node:assert/strict';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const tag = (s, t) => { const m = new RegExp('<' + t + '>([^<]*)</' + t + '>').exec(s); return m && m[1]; };

// Every opened tag is closed in order.
export function assertWellFormed(xml) {
  const stack = [];
  for (const m of xml.replace(/<\?[^>]*\?>|<!DOCTYPE[^>]*>/g, '').matchAll(/<(\/?)([\w-]+)[^>]*?(\/?)>/g)) {
    if (m[3]) continue;
    if (!m[1]) stack.push(m[2]);
    else assert.equal(stack.pop(), m[2], 'closing tag matches');
  }
  assert.equal(stack.length, 0, 'all tags closed');
}

/* One staff's measures (the <note>/<forward> elements of that staff, per measure): full bars, pitches
   round-trip, ties paired on equal pitches. */
function assertStaff(measures, bars) {
  assert.equal(measures.length, bars.length, 'one measure per bar');
  const notes = bars.flat().filter((x) => !x.rest);
  let open = null, ni = 0;
  measures.forEach((els) => {
    assert.equal(els.reduce((t, n) => t + +tag(n, 'duration'), 0), 16, 'measure sums to 16 divisions');
    for (const n of els) {
      if (n.startsWith('<forward>') || n.includes('<rest')) { assert.ok(!n.includes('<tie'), 'rests are never tied'); continue; }
      const midi = STEP[tag(n, 'step')] + +(tag(n, 'alter') || 0) + 12 * (+tag(n, 'octave') + 1);
      assert.equal(midi, notes[ni++].midi, 'pitch round-trip');
      const stop = n.includes('<tie type="stop"/>'), start = n.includes('<tie type="start"/>');
      assert.equal(stop, open !== null, 'tie stop iff a tie is open');
      if (stop) assert.equal(midi, open, 'tie stops on the same pitch');
      assert.equal(n.includes('<tied type="start"/>'), start, 'tied start matches tie start');
      assert.equal(n.includes('<tied type="stop"/>'), stop, 'tied stop matches tie stop');
      open = start ? midi : null;
    }
  });
  assert.equal(open, null, 'no tie left open');
  assert.equal(ni, notes.length, 'every note exported');
}

/* One part: measures numbered in order, then each staff checked on its own. expected is the part's bars
   (one staff) or { staves: [bars, …] } (a grand staff: <staves>, a numbered clef per staff, <staff> on
   every note and forward, a <backup> of one bar between the staves of each measure). */
function assertPart(part, expected) {
  const staves = expected.staves || [expected];
  const measures = [...part.matchAll(/<measure number="(\d+)">([\s\S]*?)<\/measure>/g)];
  measures.forEach((m, mi) => assert.equal(+m[1], mi + 1, 'measure numbering'));
  const elements = (body) => [...body.matchAll(/<note>[\s\S]*?<\/note>|<forward>[\s\S]*?<\/forward>/g)].map((x) => x[0]);
  if (staves.length === 1) {
    assert.ok(!part.includes('<staff>') && !part.includes('<backup>'), 'one staff: no staff numbers');
    assertStaff(measures.map((m) => elements(m[2])), staves[0]);
    return;
  }
  assert.ok(part.includes('<staves>' + staves.length + '</staves>'), 'staves declared');
  staves.forEach((_, j) => assert.ok(part.includes('<clef number="' + (j + 1) + '">'), 'a clef per staff'));
  measures.forEach((m) => assert.equal((m[2].match(/<backup><duration>16<\/duration><\/backup>/g) || []).length, staves.length - 1, 'a backup between staves'));
  staves.forEach((bars, j) => assertStaff(measures.map((m) => elements(m[2]).filter((n) => tag(n, 'staff') === String(j + 1))), bars));
}

// The whole score: well formed, one part and score-part per voice, each part sound. partsBars[k] is
// part k's bars, or { staves: [bars, …] } for a part on several staves.
export function assertMusicXML(xml, partsBars) {
  assertWellFormed(xml);
  const parts = [...xml.matchAll(/<part id="P\d+">([\s\S]*?)<\/part>/g)].map((m) => m[1]);
  assert.equal(parts.length, partsBars.length, 'one part per voice');
  assert.equal((xml.match(/<score-part /g) || []).length, partsBars.length, 'one score-part per voice');
  parts.forEach((p, k) => assertPart(p, partsBars[k]));
}

// What assertMusicXML expects for a score from collectScore: each part's bars, or its staves' bars.
export const expectedParts = (score) => score.parts.map((p) => (p.staves && p.staves.length > 1 ? { staves: p.staves.map((st) => st.bars) } : p.bars));
