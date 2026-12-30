// node pruebas/ritmos-idea.prueba.js
const assert = require('assert'), R = require('../js/ritmos.js'), I = require('../js/ritmos-idea.js'), S = JSON.stringify;
R.GENRES.forEach((g) => { const seen = new Set(); [.1, .5, .9].forEach((energy) => { for (let seed = 1; seed < 12; seed++) {
  const p = I.create({ genre: g.id, energy, seed, chords: [0, 10, 16, 28] }), say = g.id + energy + ' ' + seed; assert.deepStrictEqual(R.clean(p), JSON.parse(S(p)), say); assert(R.count(p) > 8, say); assert.strictEqual(S(p), S(I.create({ genre: g.id, energy, seed, chords: [0, 10, 16, 28] })), 'misma suerte, mismo ritmo'); seen.add(S(p.hits));
  if (p.hits.snare && !['salsa', 'cumbia', 'jazz'].includes(g.id)) Object.keys(p.hits.kick || {}).forEach((s) => { const b = R.resize(R.preset(g.id, 'Normal') || R.preset(g.id, 'Suave'), 2); if (p.hits.snare[s] > .6 && !(b.hits.kick || {})[s] && ![0, 4, 8, 12].includes(s % 16)) assert.fail('bombo encima del redoblante ' + say + ' ' + s); });
} }); assert(seen.size > 20, g.id + ' se repite: ' + seen.size); });
{ const c = I.ask(R.preset('pop', 'Normal'), 'con cajón', {}); assert(c.pattern.hits.cajonGrave && c.pattern.hits.cajonAgudo && !c.unknown.length); assert.strictEqual(I.ask(R.blank(), 'bulerías', {}).unknown.length, 0); assert.strictEqual(I.ask(R.preset('house', 'Normal'), 'urbana', {}).pattern.kit, 'urban'); }
// El coro pega más que el verso, y la introducción menos.
const e = (k, l) => I.energyOf(k, l); assert(e('chorus', 'Coro') > e('verse2', 'Verso 2') && e('verse2', 'Verso 2') > e('verse1', 'Verso 1') && e('verse1', 'Verso 1') > e('intro', 'Intro')); assert(e('prechorus', 'Pre-coro') < e('chorus', 'Coro BIS')); assert.strictEqual(e('chorus__occ1', 'Coro BIS'), e('chorus', 'Coro'));
// Mejorar no quita ni mueve bombo ni redoblante, y no toca el de antes.
const base = R.preset('rock', 'Normal'), copy = S(base), m = I.improve(base, 3); assert.strictEqual(S(base), copy); assert(m.did.length > 2); ['kick', 'snare'].forEach((id) => Object.keys(base.hits[id]).forEach((s) => assert(m.pattern.hits[id][s] && m.pattern.hits[id][Number(s) + 16]))); assert(R.count(m.pattern) > R.count(base) * 2);
const kick = I.improve(R.clean({ bars: 1, hits: { kick: { 0: .9 } } }), 1).pattern; assert(kick.hits.snare && kick.hits.hatClosed); assert.deepStrictEqual(I.improve(R.blank(), 1).did, []);
// Palabras
const ask = (t, p) => I.ask(p || base, t, { seed: 2, genre: 'funk' }); let r;
r = ask('Más suave y con conga, sin platillos'); assert.deepStrictEqual(r.unknown, []); assert(r.pattern.hits.conga && !r.pattern.crash && r.pattern.hits.kick[0] < base.hits.kick[0]);
r = ask('quítale el hi hat ni redoblante, pero agrégale campana'); assert.deepStrictEqual(r.unknown, []); assert(!r.pattern.hits.hatClosed && !r.pattern.hits.snare && r.pattern.hits.cowbell);
r = ask('hazla de salsa fuerte con redoble largo'); assert.deepStrictEqual(r.unknown, []); assert(r.pattern.hits.claves || r.pattern.hits.cowbell); assert.strictEqual(r.pattern.fill, 2);
r = ask('sin redoble', { ...base, fill: 2 }); assert.strictEqual(r.pattern.fill, 0); r = ask('más sencilla', I.improve(base, 1).pattern); assert(R.count(r.pattern) < R.count(I.improve(base, 1).pattern)); r = ask('electrónica con swing'); assert.strictEqual(r.pattern.kit + r.pattern.swing, 'electronicswing');
r = ask('menos fuerte'); assert(r.pattern.hits.kick[0] < base.hits.kick[0]); assert.deepStrictEqual(ask('como la de Billie Jean').unknown, ['billie', 'jean']); assert(R.count(ask('algo suave', R.blank()).pattern) > 6);
// La IA: ida y vuelta, y basura fuera.
const t = I.toText(base); assert.strictEqual(t.kick.length, 16); assert.strictEqual(R.count(I.fromAI({ bars: 1, kit: 'rock', hits: t, dice: 'listo' }).pattern), R.count(base)); assert.strictEqual(I.fromAI({ hits: { nada: 'x...' } }), null); assert.strictEqual(I.fromAI('x'), null); assert(I.prompt(base, 'con sabor', { style: 'funk', bpm: 95, part: 'Coro' }).includes('con sabor'));
console.log('ideas de batería: todo bien');
