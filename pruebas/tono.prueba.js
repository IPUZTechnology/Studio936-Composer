const assert = require('assert'), T = require('../js/tono.js');
const eq = assert.deepStrictEqual;
eq(['Am7', 'D7b9', 'C/E', 'F#m7b5', 'Bbmaj7', 'Dm'].map((n) => T.shiftName(n, 2)), ['Bm7', 'E7b9', 'D/F#', 'G#m7b5', 'Cmaj7', 'Em']);
eq([T.shiftName('Am7', 1, true), T.shiftName('G/B', -1, true), T.shiftName('A7b9', 1, true)], ['Bbm7', 'Gb/Bb', 'Bb7b9']);
eq([T.shiftNotes('A3 B3 C4', 1), T.shiftNotes('C2', -1), T.shiftNotes('D4:1 R:2 B4:1', 2), T.shiftNotes('Bb2', -1)], ['A#3 C4 C#4', 'B1', 'E4:1 R:2 C#5:1', 'A2']); // la octava cambia cuando toca
eq([T.steps(9, 11), T.steps(9, 7), T.steps(0, 11), T.steps(0, 6), T.steps(0, 7)], [2, -2, -1, 6, -5]);
eq([T.keyName({ root: 9, minor: true }), T.keyName({ root: 10, minor: true }), T.keyName({ root: 3 }), T.keyName({ root: 6 }), T.keyName({ root: 1, minor: true })], ['Am', 'Bbm', 'Eb', 'F#', 'C#m']);
const f = (v, s, i = 'guitar') => { const r = T.shiftVoicing({ frets: v }, s, i); return r && r.frets; };
eq(f([5, 5, 5, 5, 7, 5], 2), [7, 7, 7, 7, 9, 7]); eq(f(['X', 3, 5, 4, 5, null], -5), ['X', 10, 12, 11, 12, null]); eq(f([0, 1, 0, 2, 3, 0], 2), null); eq(f(['X', 'X', 0, 5], 2, 'bass'), ['X', 'X', 2, 7]);
eq(T.shiftVoicing({ midis: [57, 60, 64] }, -3, 'piano').midis, [54, 57, 61]);
const song = { project: { sections: { v: [{ name: 'Am7', bass: 'A2', notes: 'C3 E3', bars: 2, voicings: { guitar: { frets: [5, 5, 5, 5, 7, 5] } } }, { name: 'C', bass: 'C2', notes: 'C3', bars: 1 }] }, sectionSolos: { v: { key: 'C', phrase: 'B4:2 R:1' } }, voicingLibrary: { guitar: { D7: { frets: [2, 1, 2, 0, 'X', 'X'] }, E7: { frets: [7, 9, 7, 9, 7, 'X'] } } }, bassLines: { v: { root: 'A', events: [{ midi: 28, fret: 0, stringIndex: 0, stringNumber: 4, note: 'E1' }, { rest: true, midi: null }] } } },
  draft: { parts: [], clones: { v: { items: [{ name: 'Am7', bars: 2 }, { name: 'C', bars: 1 }] } } }, beats: { v: { '0_0': 'Am7', '0_2': 'D7' } }, voicings: { v: { '0_0': { guitar: { frets: [5, 5, 5, 5, 7, 5] }, piano: { midis: [57, 60, 64, 67] } }, '2_0': { guitar: { frets: [0, 1, 0, 2, 3, 'X'] } } } }, notes: { v: { notes: [{ bar: 0, beat: 0, duration: 1, midi: 69 }] } } };
const was = JSON.stringify(song), up = T.move(song, 2);
assert.strictEqual(JSON.stringify(song), was, 'no toca la que recibe');
eq([up.project.sections.v[0].name, up.project.sections.v[0].bass, up.draft.clones.v.items.map((c) => c.name).join(), up.beats.v, up.notes.v.notes[0].midi], ['Bm7', 'B2', 'Bm7,D', { '0_0': 'Bm7', '0_2': 'E7' }, 71]);
eq(up.voicings.v['0_0'].guitar.frets, [7, 7, 7, 7, 9, 7]); eq(up.project.sectionSolos.v, { key: 'D', phrase: 'C#5:2 R:1' });
assert(!up.voicings.v['2_0'], 'con cuerdas al aire se aparta'); eq(Object.keys(up.project.voicingLibrary.guitar), ['F#7']); eq(up.project.mapasAparte.map((e) => [e.in, e.name, e.t]), [['lib', 'E7', 2], ['beat', 'D', 2]]);
// Ida y vuelta por los doce tonos: todo como estaba.
for (let k = -5; k <= 6; k++) { const back = T.move(T.move(song, k, k % 2 === 0), -k); eq(back.beats, song.beats, k); eq(back.voicings, song.voicings, k); eq(back.notes, song.notes); eq(back.project.voicingLibrary, song.project.voicingLibrary); eq(back.project.sections, song.project.sections); eq(back.draft, song.draft); assert(!back.project.mapasAparte); }
let walk = song; [2, 3, -4, 5, -6].forEach((k) => { walk = T.move(walk, k); }); eq(walk.voicings, song.voicings); eq(walk.beats, song.beats);
// Si ahí pusieron otro acorde u otro mapa, el apartado no lo pisa.
const other = T.move(song, 2); other.voicings.v['2_0'] = { guitar: { frets: [5, 7, 7, 7, 5, 'X'] } }; eq(T.move(other, -2).voicings.v['2_0'].guitar.frets, [3, 5, 5, 5, 3, 'X']);
const low = T.move(song, -3).project.bassLines.v.events[0]; assert(low.fret >= 0 && low.midi === 28 - 3 + 12);
console.log('TODO BIEN');
