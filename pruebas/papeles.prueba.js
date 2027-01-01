// node pruebas/papeles.prueba.js — los papeles de un instrumento: la segunda voz va por debajo y cabe en el acorde, y cada parte y cada compás manda en su canal.
const O = require('../js/orquesta.js'), A = require('../js/acordes-guia.js'), M = require('../js/mapas-acordes.js'), R = require('../js/papeles.js'); O.use(A.parse, (n, i) => M.find(n, i, A.parse));
global.window = {}; require('../js/rhythm-engine.js'); const RH = window.Studio936Rhythms; let bad = 0; const ok = (n, c, x) => { console.log((c ? 'BIEN  ' : 'FALLA ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!c) bad++; };
const mod = (n) => ((n % 12) + 12) % 12, n = (bar, beat, midi, duration = 1) => ({ bar, beat, midi, duration, syllable: 'la' });
// ── La segunda voz ── Do, La menor, Fa, Sol.
const CH = ['C', 'Am', 'F', 'G'], pcs = CH.map((c) => O.pcs(c)), line = [n(0, 0, 76), n(0, 1, 74, .5), n(0, 1.5, 72, .5), n(0, 2, 79, 2), n(1, 0, 72, 2), n(1, 2, 76, 2), n(2, 0, 77), n(2, 1, 76, .5), n(2, 1.5, 74, .5), n(2, 2, 72, 2), n(3, 0, 74, 2), n(3, 2, 71, 2)];
const key = R.scale(pcs, line), two = R.second(line, (x) => pcs[x.bar], key);
ok('halla la escala', [...key].sort((a, b) => a - b).join() === '0,2,4,5,7,9,11', [...key]);
ok('una nota por cada nota, en el mismo momento', two.length === line.length && two.every((x, i) => x.bar === line[i].bar && x.beat === line[i].beat && x.duration === line[i].duration));
ok('siempre por debajo, entre una tercera y una sexta', two.every((x, i) => line[i].midi - x.midi >= 3 && line[i].midi - x.midi <= 9), two.map((x, i) => line[i].midi - x.midi));
ok('en las notas largas, del acorde', two.every((x, i) => line[i].duration < 2 || pcs[x.bar].includes(mod(x.midi))), two.map((x) => mod(x.midi)));
ok('sin salirse de la escala', two.every((x) => key.has(mod(x.midi)))); ok('no lleva letra', two.every((x) => !('syllable' in x)));
const e7 = R.second([n(0, 0, 76, 4)], () => O.pcs('E7'), R.scale([O.pcs('Am'), O.pcs('Dm'), O.pcs('E7')], [])); ok('en menor, con el acorde de séptima usa su tercera', [8, 11].includes(mod(e7[0].midi)), mod(e7[0].midi));
ok('sin acorde también responde', R.second([n(0, 0, 76)], () => [], key)[0].midi < 76);
// ── La altura ──
ok('el bajo baja y el violín sube', R.lift('bass', [72]) < 0 && R.lift('violin', [60]) > 0, [R.lift('bass', [72]), R.lift('violin', [60])]); ok('la segunda voz nunca sube por encima de la melodía', R.lift('violin', [60], true) === 0);
// ── Qué toca en cada parte ──
const st = { papel: 'acordes', en: { solo: { p: 'melodia', off: [1] }, final: { p: '' } } }; ok('cada parte con su papel, y lo demás como toda la canción', R.at(st, 'solo').p === 'melodia' && R.at(st, 'solo').off.join() === '1' && R.at(st, 'final').p === '' && R.at(st, 'verso').p === 'acordes');
ok('solo en una parte', R.used({ papel: '', en: { solo: { p: 'melodia' } } }, ['intro', 'solo', 'final']).join() === 'solo'); ok('sin ficha no toca nada', R.at(undefined, 'x').p === '');
ok('reconoce los canales de músicos', R.isPlayer('musico') && R.isPlayer('musico12') && !R.isPlayer('voz') && !R.isPlayer('musicos')); ok('las notas propias tienen su llave', R.split(R.keyOf('verse1', 'musico2')).join() === 'verse1,musico2' && R.split('verse1')[1] === '');
// ── Los acordes, como los toca cada uno ──
const steps = []; CH.forEach((chord, bar) => [0, 1, 2, 3].forEach((beat) => steps.push({ instance: 'v', section: 'verse1', bar, beat, chord })));
for (const style of Object.keys(O.BANDS).filter((s) => RH[s])) for (const inst of ['tiple', 'tipleSolo', 'guitar', 'piano', 'violin', 'trumpet', 'bass', 'cuerdas']) {
  const n = (O.BANDS[style].pasos || 16) / 4, l = R.chords(steps.filter((s) => s.beat < n), inst, style, 95, O, RH[style]).v || [], out = l.filter((x) => inst !== 'bass' && !pcs[x.bar].includes(mod(x.midi)) && !pcs[Math.min(3, x.bar + 1)].includes(mod(x.midi)));
  if (!l.length || out.length || l.some((x) => !(x.duration > 0) || !(x.v > 0) || !Number.isFinite(x.midi))) ok(style + ' / ' + inst, false, [l.length, out.slice(0, 3)]);
}
const b = R.chords(steps, 'bass', 'pop', 95, O, RH.pop).v, v = R.chords(steps, 'violin', 'pop', 95, O, RH.pop).v; ok('el bajo toca grave y de a una', b.every((x) => x.midi < 60)); ok('el violín sostiene una nota por acorde, sin saltar', v.length === 4 && v.every((x, i) => !i || Math.abs(x.midi - v[i - 1].midi) <= 7), v.map((x) => x.midi));
console.log(bad ? 'FALLAS ' + bad : 'TODO BIEN'); process.exit(bad ? 1 : 0);
