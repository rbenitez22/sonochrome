/* Which staves a voice is written on, and its bars per staff. Pure: no DOM.
   A staff is { clef: 'treble'|'bass', octave: 0|-1, range: 'all'|'high'|'low' }:
   - octave -1 is an octave clef (the small 8 below): the part is written an octave above how it sounds.
   - range says which notes the staff holds: all of them, or (on a grand staff) middle C and up / below.
   clefSetting (the score's Clef menu) is 'instrument', 'pitch', 'treble' or 'bass'; 'auto', the old
   name of a saved setting, reads as 'instrument'. */
import { chooseClef } from './measures.js';

// Middle C: the lowest note of a grand staff's treble staff.
export const MIDDLE_C = 60;

const one = (clef, octave = 0) => [{ clef, octave, range: 'all' }];
const GRAND = [{ clef: 'treble', octave: 0, range: 'high' }, { clef: 'bass', octave: 0, range: 'low' }];

// The staves each instrument is usually written on (the most common, where there is a choice).
export const INSTRUMENT_STAVES = {
  piano: GRAND,
  organ: one('treble'), harp: one('treble'), marimba: one('treble'), bells: one('treble'), flute: one('treble'),
  strings: one('treble'), lead: one('treble'), sine: one('treble'),
  guitar: one('treble', -1),
  euphonium: one('bass'),
  bass: one('bass', -1),
};

/* The staves for one voice playing `instrument`, with notes `events` (used by 'pitch', and by a grand
   staff: when every note fits one of its staves, the voice needs only that staff). */
export function stavesFor(instrument, clefSetting, events) {
  if (clefSetting === 'treble' || clefSetting === 'bass') return one(clefSetting);
  if (clefSetting === 'pitch') return one(chooseClef(events, 'auto'));
  const staves = INSTRUMENT_STAVES[instrument] || one('treble');
  return staves.length > 1 ? fitGrandStaff(events) : staves;
}

// The notes a staff holds with at most two ledger lines on its inner side: up to E4 above the bass
// staff, down to A3 below the treble staff.
export const BASS_TOP = 64, TREBLE_BOTTOM = 57;

/* A grand staff, or one staff when every note fits it (TREBLE_BOTTOM, BASS_TOP): the treble staff
   (also when both would do), else the bass staff. */
function fitGrandStaff(events) {
  const notes = events.filter((e) => !e.rest);
  if (!notes.length) return GRAND;
  if (notes.every((e) => e.midi >= TREBLE_BOTTOM)) return one('treble');
  if (notes.every((e) => e.midi <= BASS_TOP)) return one('bass');
  return GRAND;
}

// Whether `staff` holds the note piece p (rests belong to every staff).
export function onStaff(p, staff) {
  if (p.rest || staff.range === 'all') return true;
  return staff.range === 'high' ? p.midi >= MIDDLE_C : p.midi < MIDDLE_C;
}

const spacer = (beats) => ({ ei: -1, rest: true, spacer: true, midi: null, beats, tie: false });
const wholeRest = () => ({ ei: -1, rest: true, midi: null, beats: 4, tie: false });

/* A voice's bars (from toMeasures / measuresInRange) → its bars per staff. On one staff, the bars as
   they are. On a grand staff, each staff keeps its notes and the voice's rests; a note of the other
   staff becomes a spacer of the same length (drawn invisible), and a bar with no notes for the staff
   becomes a whole-bar rest. Every bar still adds up to 4 beats. */
export function splitBars(bars, staves) {
  if (staves.length === 1) return [bars];
  return staves.map((staff) => bars.map((bar) => {
    if (!bar.some((p) => !p.rest && onStaff(p, staff))) return [wholeRest()];
    return bar.map((p) => (onStaff(p, staff) ? p : spacer(p.beats)));
  }));
}
