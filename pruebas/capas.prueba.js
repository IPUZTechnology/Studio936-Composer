// node pruebas/capas.prueba.js — cuáles capas suenan, cómo se llaman y cómo se juntan al pasar a los canales.
const { laneOf, fits, title, groups, mix } = require('../js/capas.js'), assert = require('assert');
assert.strictEqual(laneOf('guitarSteel'), 'guitarra'); assert.strictEqual(laneOf('rhodes'), 'tecladomidi'); assert.strictEqual(laneOf('trumpet'), 'otro');
const l = { zone: ['a', 'b'], bpm: 95, tone: 0, lane: 'piano' };
assert(fits(l, ['a', 'b'], 95, 0)); assert(!fits(l, ['a'], 95, 0)); assert(!fits(l, ['a', 'b'], 71.25, 0)); assert(!fits(l, ['a', 'b'], 95, 2)); assert(fits({ ...l, lane: 'bateria' }, ['a', 'b'], 95, 2));
assert.strictEqual(title('Piano', []), 'Piano'); assert.strictEqual(title('Piano', [{ name: 'Piano' }, { name: 'Piano 2' }]), 'Piano 3');
assert.deepStrictEqual(groups([{ lane: 'voz', n: 1 }, { lane: 'piano', n: 2 }, { lane: 'voz', n: 3 }, { lane: 'piano', n: 4 }]).map((g) => [g.lane, g.list.map((x) => x.n)]), [['voz', [1]], ['piano', [2, 4]], ['voz', [3]]]);
// suma en su lugar y sin reventarse
assert.deepStrictEqual([...mix([{ x: Float32Array.from([9, .25, .5, .25]), vol: 1, from: .1 }, { x: Float32Array.from([.25, .25]), vol: .5, from: 0 }], 10, .3)], [.375, .625, .25]);
const m = mix([{ x: new Float32Array(4).fill(.8), vol: 1, from: 0 }, { x: new Float32Array(4).fill(.8), vol: 1, from: 0 }], 4, 1); assert(m.every((v) => v <= .9901 && v > .98));
assert.deepStrictEqual([...mix([{ x: Float32Array.from([.5]), vol: 1, from: -.1 }], 10, .2)], [0, .5]);
console.log('TODO BIEN');
