// node pruebas/empezar.prueba.mjs — las plantillas de «Empezar una canción»: cada estilo con su forma completa, acordes que el estudio entiende, y «Solo el ritmo» que suena sin acordes.
import assert from 'node:assert'; import { createRequire } from 'node:module'; import { STYLES } from '../escoger/src/catalogo.mjs';
import { PLANTILLAS, acordes, compases, forma, nombreTono, proyecto, renglones, mueve, seVe, tempoDe } from '../empezar/src/plantillas.mjs';
const R = createRequire(import.meta.url), A = R('../js/acordes-guia.js'), T = R('../js/tono.js'), O = R('../js/orquesta.js'), M = R('../js/mapas-acordes.js'), RIT = R('../js/ritmos.js'), CO = R('../js/compas.js'); O.use(A.parse, (n, i) => M.find(n, i, A.parse));
const ids = STYLES.flatMap(([, l]) => l.map(([id]) => id)); assert.deepEqual(Object.keys(PLANTILLAS).sort(), ids.slice().sort(), 'los mismos estilos del estudio'); assert.equal(ids.length, 27);
assert.deepEqual(compases('Am | Dm G7 x2'), [['Am'], ['Dm', 'G7'], ['Am'], ['Dm', 'G7']]);
const pc = (n) => A.parse(n).root, mod = (n) => ((n % 12) + 12) % 12;
for (const id of ids) {
  const p = PLANTILLAS[id], bpm = tempoDe(id), parts = forma(id), K = CO.de(id), ve = seVe(id, bpm); assert.ok(ve >= 60 && ve <= 160, id); assert.equal(seVe(id, mueve(id, bpm, 1)), Math.min(ve + 1, K.tope[1])); assert.equal(seVe(id, mueve(id, bpm, -999)), K.tope[0]); assert.ok(O.BANDS[id] && p.dice, id); assert.equal(new Set(parts.map((x) => x[0])).size, parts.length, id + ': cada parte con su letra aparte');
  for (const [key, name, bars, que] of parts) { const c = acordes(id, que, 0, T); assert.equal(c.length, bars, id + ' · ' + name); c.flat().forEach((n) => assert.ok(A.parse(n), id + ': no se entiende ' + n)); assert.ok(key && name); }
  const last = acordes(id, parts.at(-1)[3], 0, T).at(-1).at(-1); if (['son', 'gaitas', 'norte', 'popular', 'andina', 'tema', 'blues', 'pista'].includes(p.forma)) assert.equal(pc(last), p.tono[0], id + ' termina en casa');
  // Mover el tono corre todo igual, y de vuelta queda como estaba.
  for (let semi = -5; semi <= 6; semi++) { acordes(id, 'a', semi, T).flat().forEach((n, i) => { const was = acordes(id, 'a', 0, T).flat()[i]; assert.equal(pc(n), mod(pc(was) + semi), id + semi); assert.equal(A.parse(n).kind, A.parse(was).kind); }); assert.match(nombreTono(id, semi, T), /^(Do|Re|Mi|Fa|Sol|La|Si)[♯♭]? (mayor|menor)$/); }
  assert.equal(renglones(id, 0, T).length, 2);
  const x = proyecto({ id, title: 'Prueba', tono: T }); assert.equal(x.style, id); assert.equal(x.bpm, bpm); assert.equal(x.arrangement.length, parts.length); for (const [key, , bars] of parts) assert.equal(Object.keys(x.chart.rhythm[key]).length, bars * K.n); assert.deepEqual(x.clave, { root: p.tono[0], minor: !!p.tono[1] }); assert.ok(!x.orquesta);
  // Solo el ritmo: sin un solo acorde, y en cada compás suena algo, solo batería o manos.
  const s = proyecto({ id, solo: true, tono: T }); assert.deepEqual(s.chart.beats, {}); assert.equal(s.orquesta.ritmo, true); const cast = O.castFor(id, 'piano');
  for (const [key, , bars] of parts) for (let bar = 0; bar < bars; bar++) { let hits = 0; for (let step = 0; step < K.pasos; step++) { const o = { style: id, step, bar, section: key, chord: '', cast, mem: {} }; const ev = O.events({ ...o, ritmo: true }); assert.ok(ev.every((e) => e.lane && e.vel > 0), id); assert.equal(O.events(o).length, 0, 'sin «Solo el ritmo», sin acorde no suena'); hits += ev.length; } if (O.BANDS[id].sinKit) assert.ok(hits > 3, id + ' ' + key + ' ' + bar); }
}
const b = proyecto({ title: 'Hoja', tono: T }); assert.deepEqual([b.style, b.bpm, b.arrangement.length, b.arrangement[0].bars, b.clave], ['pop', 95, 1, 4, undefined]);
assert.equal(proyecto({ id: 'pop', bpm: 999, tono: T }).bpm, 160); void RIT; console.log('TODO BIEN');
