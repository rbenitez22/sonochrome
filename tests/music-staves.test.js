// The staves a voice is written on (mappings/music/staves.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stavesFor, splitBars, onStaff, INSTRUMENT_STAVES, MIDDLE_C } from '../public/src/mappings/music/staves.js';
import { toMeasures } from '../public/src/mappings/music/measures.js';
import { INSTRUMENTS } from '../public/src/app/music/instruments.js';

const clefs = (staves) => staves.map((s) => s.clef + (s.octave ? '8vb' : '') + (s.range === 'all' ? '' : ':' + s.range));
const note = (midi, startBeat, beats) => ({ midi, startBeat, beats, rest: false });
const rest = (startBeat, beats) => ({ midi: null, startBeat, beats, rest: true });
const sum = (bar) => bar.reduce((a, p) => a + p.beats, 0);

test('every instrument has its staves', () => {
  for (const [id] of INSTRUMENTS) assert.ok(INSTRUMENT_STAVES[id], id);
});

test('from the instrument: piano on a grand staff, the rest on their usual clef', () => {
  const by = (id) => clefs(stavesFor(id, 'instrument', []));
  assert.deepEqual(by('piano'), ['treble:high', 'bass:low']);
  for (const id of ['organ', 'harp', 'marimba', 'bells', 'flute', 'strings', 'lead', 'sine']) assert.deepEqual(by(id), ['treble'], id);
  assert.deepEqual(by('guitar'), ['treble8vb']);
  assert.deepEqual(by('euphonium'), ['bass']);
  assert.deepEqual(by('bass'), ['bass8vb']);
  // Piano notes that all fit one staff (with at most two ledger lines: up to E4 on the bass staff, down
  // to A3 on the treble staff) need only that staff.
  const piano = (midis) => clefs(stavesFor('piano', 'instrument', midis.map((m, i) => note(m, i, 1))));
  assert.deepEqual(piano([36, 52, 64]), ['bass']);
  assert.deepEqual(piano([57, 72, 84]), ['treble']);
  assert.deepEqual(piano([58, 60, 62]), ['treble'], 'both fit: treble');
  assert.deepEqual(piano([36, 65]), ['treble:high', 'bass:low']);
  assert.deepEqual(piano([56, 72]), ['treble:high', 'bass:low']);
  // A saved "auto" (the old Automatic) reads as from the instrument.
  assert.deepEqual(clefs(stavesFor('piano', 'auto', [])), ['treble:high', 'bass:low']);
});

test('Treble and Bass force one plain staff, piano included; By pitch is the old automatic choice', () => {
  for (const id of ['piano', 'guitar', 'euphonium']) {
    assert.deepEqual(clefs(stavesFor(id, 'treble', [])), ['treble']);
    assert.deepEqual(clefs(stavesFor(id, 'bass', [])), ['bass']);
  }
  assert.deepEqual(clefs(stavesFor('piano', 'pitch', [note(48, 0, 1), note(50, 1, 1)])), ['bass']);
  assert.deepEqual(clefs(stavesFor('euphonium', 'pitch', [note(72, 0, 1)])), ['treble']);
});

test('middle C and up go on the treble staff of a grand staff', () => {
  const [hi, lo] = INSTRUMENT_STAVES.piano;
  assert.ok(onStaff({ midi: MIDDLE_C }, hi) && !onStaff({ midi: MIDDLE_C }, lo));
  assert.ok(onStaff({ midi: MIDDLE_C - 1 }, lo) && !onStaff({ midi: MIDDLE_C - 1 }, hi));
  assert.ok(onStaff({ rest: true }, hi) && onStaff({ rest: true }, lo));
});

test('one staff keeps the bars as they are', () => {
  const bars = toMeasures([note(40, 0, 2), note(70, 2, 2)]);
  assert.deepEqual(splitBars(bars, stavesFor('guitar', 'instrument', [])), [bars]);
});

test('a grand staff splits each bar: spacers for the other staff, rests on both, whole rests when empty', () => {
  // Bar 1: high, low, rest, high (ties into bar 2). Bar 2: the tied high note, then a low one. Bar 3: low only.
  const evs = [note(64, 0, 1), note(48, 1, 1), rest(2, 1), note(67, 3, 2), note(50, 5, 3), note(45, 8, 4)];
  const [hi, lo] = splitBars(toMeasures(evs), INSTRUMENT_STAVES.piano);
  for (const staff of [hi, lo]) {
    assert.equal(staff.length, 3);
    staff.forEach((bar) => assert.equal(sum(bar), 4));
  }
  const show = (bar) => bar.map((p) => (p.spacer ? 's' : p.rest ? 'r' : p.midi) + '/' + p.beats + (p.tie ? '~' : ''));
  assert.deepEqual(show(hi[0]), ['64/1', 's/1', 'r/1', '67/1~']);
  assert.deepEqual(show(lo[0]), ['s/1', '48/1', 'r/1', 's/1']);
  assert.deepEqual(show(hi[1]), ['67/1', 's/3']);
  assert.deepEqual(show(lo[1]), ['s/1', '50/3']);
  assert.deepEqual(show(hi[2]), ['r/4']);
  assert.deepEqual(show(lo[2]), ['45/4']);
  // Notes keep their event index; spacers and whole rests have none.
  assert.deepEqual(hi[0].map((p) => p.ei), [0, -1, 2, 3]);
  assert.equal(hi[2][0].ei, -1);
});

test('MusicXML writes a grand staff: staves, numbered clefs, staff numbers, a backup, spacers as forwards', async () => {
  const { toMusicXML } = await import('../public/src/mappings/music/musicxml.js');
  const { assertMusicXML } = await import('./musicxml-checks.js');
  const staves = INSTRUMENT_STAVES.piano;
  const per = splitBars(toMeasures([note(64, 0, 2), note(48, 2, 2), note(45, 4, 4)]), staves);
  const score = { title: 't', subtitle: 's', bpm: 90, parts: [{ name: 'Piano', program: 1, staves: staves.map((st, j) => ({ ...st, bars: per[j] })) }] };
  const xml = toMusicXML(score);
  assertMusicXML(xml, [{ staves: per }]);
  assert.match(xml, /<staves>2<\/staves><clef number="1"><sign>G<\/sign><line>2<\/line><\/clef><clef number="2"><sign>F<\/sign><line>4<\/line><\/clef>/);
  const bar1 = /<measure number="1">([\s\S]*?)<\/measure>/.exec(xml)[1];
  // Treble: E4 then a forward over the bass note; back to the bar's start; bass: a forward, then C3.
  assert.match(bar1, /<step>E<\/step><octave>4<\/octave>[\s\S]*?<staff>1<\/staff>[\s\S]*?<forward><duration>8<\/duration><voice>1<\/voice><staff>1<\/staff><\/forward><backup><duration>16<\/duration><\/backup><forward><duration>8<\/duration><voice>2<\/voice><staff>2<\/staff><\/forward><note><pitch><step>C<\/step><octave>3<\/octave>/);
  // Bar 2: nothing high, so the treble staff has a whole-bar rest.
  const bar2 = /<measure number="2">([\s\S]*?)<\/measure>/.exec(xml)[1];
  assert.match(bar2, /^<note><rest measure="yes"\/><duration>16<\/duration><voice>1<\/voice><staff>1<\/staff><\/note><backup>/);
});
