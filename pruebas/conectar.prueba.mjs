// node pruebas/conectar.prueba.mjs — cuánto tarda el equipo, a qué canal va cada entrada y qué manda el pedal.
import assert from 'node:assert'; import { createRequire } from 'node:module';
import { GAP, HITS, measure, sweep, tape } from '../conectar/src/medir.mjs'; import { noteName, ports, press, same } from '../conectar/src/midi.mjs';
const need = createRequire(import.meta.url), { split, choices } = need('../js/entrada.js'), { pack, lateness } = need('../js/grabar.js');
// Los golpes vuelven por el micrófono más bajitos, con ruido y 83 ms tarde
const mic = (rate, late, vol, noise) => { let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647 - .5) * 2, x = sweep(rate), y = new Float32Array(Math.round(rate * 6)).map(() => rnd() * noise), starts = Array.from({ length: HITS }, (_, k) => 10.5 + k * GAP); starts.forEach((s) => x.forEach((v, i) => { const p = Math.round((s + late - 10) * rate) + i; if (p < y.length) y[p] += v * vol; })); return { starts, tape: tape(pack(y).buffer) }; };
for (const rate of [44100, 48000]) { const a = mic(rate, .083, .08, .004), mute = mic(rate, 0, 0, .004); const got = measure({ rate, t0: 10, starts: a.starts, tapes: [mute.tape, a.tape] }); assert(Math.abs(got - .083) < .0005, rate + ': ' + got); assert.strictEqual(measure({ rate, t0: 10, starts: a.starts, tapes: [mute.tape] }), null); }
// Cada entrada en su canal
const g = { in: ['voz', 'guitarra'] }, both = [{ lane: 'voz', side: 0 }, { lane: 'guitarra', side: 1 }];
assert.deepStrictEqual(split(g, 'voz'), both); assert.deepStrictEqual(split(g, 'guitarra'), both); assert.deepStrictEqual(split(g, 'voz2'), [{ lane: 'voz2', side: 0 }]); assert.strictEqual(split(g, 'bajo'), null);
assert.deepStrictEqual(split({ in: ['', 'bajo'] }, 'piano'), [{ lane: 'piano', side: 1 }]); assert.strictEqual(split({ in: ['estereo', ''] }, 'piano'), null); assert.strictEqual(split(null, 'voz'), null);
const diez = { in: ['voz', '', 'bajo', '', '', '', '', '', '', 'guitarra'] }; assert.deepStrictEqual(split(diez, 'bajo'), [{ lane: 'voz', side: 0 }, { lane: 'bajo', side: 2 }, { lane: 'guitarra', side: 9 }]); // la tarjeta completa, en la aplicación de Windows y Mac
// La medida manda; lo que la persona ajuste después se suma
const m = { late: .1, out: .03, nudge: 20 }; assert(Math.abs(lateness({ out: .03, gauge: m, nudge: 20 }) - .1) < 1e-9); assert(Math.abs(lateness({ out: .03, gauge: m, nudge: 35 }) - .115) < 1e-9);
// El pedal y el teclado
assert.deepStrictEqual(press([0xb0, 64, 127]), { kind: 'cc', n: 64 }); assert.strictEqual(press([0xb0, 64, 0]), null); assert.strictEqual(press([0x80, 60, 0]), null); assert.strictEqual(press([0x90, 60, 0]), null); assert(same(press([0xc3, 5]), { kind: 'programa', n: 5 })); assert.strictEqual(press([0xf8]), null); assert.strictEqual(noteName(60), 'Do4');
assert.deepStrictEqual(ports({ inputs: new Map([[1, { name: 'FLOW 8' }], [2, { name: 'KeyLab 49', state: 'connected' }], [3, { name: 'Viejo', state: 'disconnected' }]]) }), ['KeyLab 49']);
assert.strictEqual(choices([{ kind: 'audioinput', deviceId: 'a', label: 'FLOW 8' }])[0].order, 0);
console.log('TODO BIEN');
