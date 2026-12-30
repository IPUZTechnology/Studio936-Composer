// node pruebas/afinar.prueba.js — afinar una voz: a dónde va cada nota y que el sonido quede en ella, con la misma duración y fuerza.
const A = require('../js/afinar-cuentas.js'), D = require('../cantalo/detector.js'), assert = require('assert'), DO = { root: 0, minor: false }, SR = 44100;
assert.strictEqual(A.nearest(61.3, DO), 62); assert.strictEqual(A.nearest(61.02, DO), 61); assert.strictEqual(A.nearest(60.4, null), 60);
const n = (start, dur, pitch) => ({ start, dur, pitch }), w = (start, dur, midi) => ({ start, dur, midi });
// la melodía manda, en la octava en que se cantó; un adorno corto y lo que no tiene melodía van a la clave
assert.deepStrictEqual(A.aim([n(0, 1, 60.7), n(1, 1, 50.4)], [w(0, 1, 60), w(1, 1, 62)], DO, 'melodia'), [60, 50]);
assert.deepStrictEqual(A.aim([n(0, .2, 64.1), n(.2, 1.8, 60.2)], [w(0, 2, 60)], DO, 'melodia'), [64, 60]);
assert.deepStrictEqual(A.aim([n(5, 1, 64.8)], [w(0, 1, 60)], DO, 'melodia'), [65]);
assert.strictEqual(A.aim([n(0, 1, 60), n(1, 1, 62), n(2, 1, 88)], [], DO, 'clave')[2], null); // un chillido no se toca
assert.deepStrictEqual(A.aim([59.55, 61.55, 63.55, 64.55].map((p, i) => n(i, 1, p)), [], DO, 'clave'), [60, 62, 64, 65]); // todo bajito por igual
// una segunda voz no se confunde con la melodía
const tune = [w(0, 1, 60), w(1, 1, 62), w(2, 1, 64)]; assert(A.follows([n(0, 1, 60.4), n(1, 1, 61.5), n(2, 1, 64)], tune)); assert(!A.follows([n(0, 1, 64), n(1, 1, 65), n(2, 1, 67)], tune));
// una voz de mentira: garganta con pulso y formantes, con vibrato
function voice(list) { const o = new Float32Array(list.reduce((a, q) => a + q[1], 0) * SR | 0), F = [[700, 80], [1200, 90], [2600, 120]].map(([c, b]) => { const r = Math.exp(-Math.PI * b / SR); return { a: 2 * r * Math.cos(2 * Math.PI * c / SR), b: -r * r, y: 0, z: 0 }; }); let i = 0, ph = 0; list.forEach(([m, d]) => { const s = i, e = Math.min(o.length, i + d * SR | 0); for (; i < e; i++) { const t = (i - s) / SR; ph += 440 * 2 ** ((m + .3 * Math.sin(35 * t) - 69) / 12) / SR; let p = 0, y = 0; if (ph >= 1) { ph -= 1; p = 1; } F.forEach((q) => { const v = p + q.a * q.y + q.b * q.z; q.z = q.y; q.y = v; y += v * .2; }); o[i] = y * .2 * Math.min(1, t * 30, (d - t) * 30); } }); return o; }
const x = voice([[60.6, .8], [62.4, .8], [67.35, 1]]), h = A.hear(x, SR, D), to = [60, 62, 67], power = (v) => Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length); assert.strictEqual(h.notes.length, 3);
const sway = (g, q) => { const l = [...g.midi.slice(q.a + 12, q.b - 12)].filter(Boolean), m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); };
for (const robot of [0, 1]) { const [y] = A.sing([x], SR, h.midi, A.curve(h.midi, h.notes.map((q, i) => ({ ...q, to: to[i] })), robot)), g = A.hear(y, SR, D); assert.strictEqual(y.length, x.length); g.notes.forEach((q, i) => assert(Math.abs(q.pitch - to[i]) < .1, robot + ': ' + q.pitch)); assert(Math.abs(power(y) / power(x) - 1) < .2); const s = sway(g, g.notes[0]); assert(robot ? s < .05 : s > .09, 'vibrato ' + s); }
// lo que se deja como se cantó queda idéntico, muestra por muestra
const [z] = A.sing([x], SR, h.midi, A.curve(h.midi, h.notes.map((q) => ({ ...q, to: null })), 1)); assert(z.every((v, i) => v === x[i]));
console.log('TODO BIEN');
