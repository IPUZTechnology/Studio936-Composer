// node pruebas/grabar.prueba.js — el ● de los canales: el WAV de 24 bits, por qué lado entra, el retraso y el reparto en las partes.
const assert = require('assert'), { pack, weave, head, wav, sides, lateness, share, laps, minus } = require('../js/grabar.js'), near = (a, b, e = 1e-9) => assert(Math.abs(a - b) < e, a + ' ≠ ' + b);
(async () => {
  // Ida y vuelta: 24 bits de verdad, y lo que se pasa de 1 no da la vuelta
  const back = (u, i) => (u[i + 2] << 24 >> 8 | u[i + 1] << 8 | u[i]) / 8388607, x = Float32Array.from([0, .5, -.5, 1, -1, 1.4, -1.4, .0000003]), p = pack(x);
  assert.strictEqual(p.length, 24); [0, .5, -.5, 1, -1, 1].forEach((v, i) => near(back(p, i * 3), v, 1.3e-7)); assert(back(p, 18) <= -1); assert(back(p, 21) > 0, 'lo muy suave no se pierde');
  const two = weave(pack(Float32Array.from([.1, .2])), pack(Float32Array.from([-.1, -.2]))); [.1, -.1, .2, -.2].forEach((v, i) => near(back(two, i * 3), v, 1.3e-7));
  const h = new DataView(head(10, 2, 48000).buffer); assert.deepStrictEqual([h.getUint16(20, true), h.getUint16(22, true), h.getUint32(24, true), h.getUint32(28, true), h.getUint16(32, true), h.getUint16(34, true), h.getUint32(40, true)], [1, 2, 48000, 288000, 6, 24, 60]);
  // Dos pedazos seguidos traen todas las muestras, una sola vez
  const n = 1001, ramp = Float32Array.from({ length: n }, (_, i) => i / 2000), tape = { rate: 1000, chans: 1, frames: n, pcm: new Blob([pack(ramp)]) }, a = new Uint8Array(await wav(tape, 0, .3335).arrayBuffer()), b = new Uint8Array(await wav(tape, .3335, 9).arrayBuffer()), size = (u) => new DataView(u.buffer).getUint32(40, true) / 3;
  assert.strictEqual(size(a) + size(b), n - 1); [wav(tape, 0, .333), wav(tape, .1, .333)].forEach((w, i) => assert.strictEqual(w.size - 44, [334, 234][i] * 3)); // siempre un número par de muestras near(back(b, 44) * 2000, size(a), .01); assert.strictEqual(a.length % 2, 0); assert.strictEqual(new DataView(b.buffer).getUint32(4, true), b.length - 8);
  // Un micrófono en la entrada 1 o en la 2 queda al centro; un teclado estéreo queda estéreo
  assert.strictEqual(sides([5, 5], true), 'l'); assert.strictEqual(sides([5, .0001], false), 'l'); assert.strictEqual(sides([.0001, 5], false), 'r'); assert.strictEqual(sides([5, .3], false), 'lr'); assert.strictEqual(sides([0, 0], false), 'lr');
  // El retraso: lo medido manda; si no, lo que dice el navegador más lo que ajustó la persona
  near(lateness({ out: .03, into: .01 }), .04); near(lateness({ out: .03, into: .01, nudge: 15 }), .055); near(lateness({ out: .05, into: .01, gauge: { late: .12, out: .03 }, nudge: 99 }), .14); assert.strictEqual(lateness({ out: 0, into: 0, nudge: -50 }), 0); assert.strictEqual(lateness({ out: 3, into: 0 }), .25);
  // El reparto: cada parte con lo suyo, pegadas, y nada se queda por fuera
  const M = [{ key: 'v', label: 'Verso', from: 0, to: 10 }, { key: 'c', label: 'Coro', from: 10, to: 16 }, { key: 'v__occ1', label: 'Verso 2', from: 16, to: 20 }];
  assert.deepStrictEqual(share(M, 4, 0, 3), [{ key: 'v', label: 'Verso', song: 4, from: 0, to: 3, skip: 0 }]);
  const all = share(M, 4, 0, 30); assert.deepStrictEqual(all.map((q) => [q.key, q.song, q.from, q.to]), [['v', 4, 0, 6], ['c', 10, 6, 12], ['v__occ1', 16, 12, 30]], 'lo que se canta después del final también queda');
  const pre = share(M, 8, 3, 6); assert.deepStrictEqual(pre.map((q) => [q.key, q.song, q.from, q.to, q.skip]), [['v', 8, 0, 5, 3], ['c', 10, 5, 6, 0]], 'lo de antes de ▶ queda escondido, no se bota');
  const edge = share(M, 9.98, 0, 2); assert.strictEqual(edge.length, 1); assert.strictEqual(edge[0].key, 'c'); near(edge[0].skip, .02); near(edge[0].song, 10);
  assert.deepStrictEqual(share([], 4, 0, 3), [{ key: null, song: 4, from: 0, to: 3, skip: 0 }]);
  // Las vueltas: ● sonando, ● y después ▶, y una parte que se repite mientras se graba
  const T = { t0: 10, dur: 8, late: .08 }, short = (l) => l.map((q) => [q.song, q.from, q.to, q.skip, q.over].map((v) => JSON.parse(JSON.stringify(v, (_, y) => (typeof y === 'number' ? +y.toFixed(6) : y)))));
  assert.deepStrictEqual(short(laps({ ...T, marks: [] }, 3)), [[3, 0, 8, 0, []]]); assert.deepStrictEqual(short(laps({ ...T, marks: [{ ctx: 10, song: 4 }] }, 0)), [[4, .08, 8, 0, []]], 'se corta el retraso');
  assert.deepStrictEqual(short(laps({ ...T, marks: [{ ctx: 12, song: 0 }] }, 0)), [[0, 0, 8, 2.08, []]], 'la espera queda escondida'); assert.deepStrictEqual(short(laps({ ...T, marks: [{ ctx: 17.95, song: 0 }] }, 3)), [[3, 0, 8, 0, []]]);
  assert.deepStrictEqual(short(laps({ ...T, marks: [{ ctx: 10, song: 2 }, { ctx: 14, song: 2 }] }, 0)), [[2, .08, 4.08, 0, [[2, 5.92]]], [2, 4.08, 8, 0, []]]); assert.strictEqual(laps({ ...T, marks: [{ ctx: 10, song: 2 }, { ctx: 10.03, song: 1.5 }] }, 0).length, 1, 'un redibujado al comenzar no deja un pedacito');
  assert.deepStrictEqual(minus([2, 6], [[2, 5]]), [[5, 6]]); assert.deepStrictEqual(minus([2, 6], [[3, 4]]), [[2, 3], [4, 6]]); assert.deepStrictEqual(minus([2, 6], [[1, 9]]), []); assert.deepStrictEqual(minus([2, 6], []), [[2, 6]]);
  console.log('TODO BIEN');
})().catch((e) => { console.error(e); process.exit(1); });
