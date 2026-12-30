// node pruebas/limpiar.prueba.js — limpiar una voz: baja el ruido del cuarto sin tocar la voz, y encuentra las respiraciones sin confundirlas con una «s».
const L = require('../js/limpiar-cuentas.js'), A = require('../js/afinar-cuentas.js'), D = require('../cantalo/detector.js'), assert = require('assert'), SR = 44100;
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 1073741824) - 1, rms = (x, a, b) => { let t = 0; for (let i = a * SR | 0; i < b * SR; i++) t += x[i] * x[i]; return L.db(Math.sqrt(t / ((b - a) * SR))); };
const N = 7 * SR, voice = new Float32Array(N), F = [[700, 80], [1200, 90], [2600, 120]].map(([c, b]) => { const r = Math.exp(-Math.PI * b / SR); return { a: 2 * r * Math.cos(2 * Math.PI * c / SR), b: -r * r, y: 0, z: 0 }; });
const sings = [[1, 2.2, 60], [3, 4.2, 64], [5, 6.2, 62]]; let ph = 0; for (let i = 0; i < N; i++) { const t = i / SR, n = sings.find(([a, b]) => t >= a && t < b); let p = 0, y = 0; if (n) { ph += 440 * 2 ** ((n[2] - 69) / 12) / SR; if (ph >= 1) { ph -= 1; p = 1; } } F.forEach((q) => { const v = p + q.a * q.y + q.b * q.z; q.z = q.y; q.y = v; y += v * .2; }); voice[i] = n ? y * .2 * Math.min(1, (t - n[0]) * 30, (n[1] - t) * 30) : 0; }
// aire antes de la primera y la segunda; una «s» antes de la tercera
const air = (x, a, b, amp, lo, hi) => { let u = 0, v = 0; const k = 1 - Math.exp(-2 * Math.PI * hi / SR), j = 1 - Math.exp(-2 * Math.PI * lo / SR); for (let i = a * SR | 0; i < b * SR; i++) { u += k * (rnd() - u); v += j * (u - v); x[i] += amp * Math.sin(Math.PI * (i / SR - a) / (b - a)) * (u - v); } };
const room = Float32Array.from(voice); air(room, .55, .92, .12, 400, 3200); air(room, 2.55, 2.93, .16, 400, 3200); let q = 0; for (let i = 4.8 * SR | 0; i < 4.98 * SR; i++) { const n = rnd(); q += .55 * (n - q); room[i] += .08 * (n - q); }
let br = 0; const loud = room.map((v, i) => { br = .97 * br + .03 * rnd(); return v + .004 * (br * 6 + .25 * rnd() + .5 * Math.sin(2 * Math.PI * 60 * i / SR)); }), h = A.hear(loud, SR, D), ear = L.listen([loud], SR, h.midi), found = L.breaths(ear, h.midi);
assert(ear.bins && ear.noise < -20 && !ear.still); assert.strictEqual(found.length, 2, JSON.stringify(found)); assert(found[0].a > 45 && found[0].b < 98 && found[1].a > 245 && found[1].b < 299);
const [y] = L.clean([loud], SR, { noise: .65, breaths: [] }, ear.bins); assert.strictEqual(y.length, loud.length); assert(rms(y, 6.4, 6.9) < rms(loud, 6.4, 6.9) - 12, 'ruido'); sings.forEach(([a, b]) => assert(Math.abs(rms(y, a + .1, b - .1) - rms(loud, a + .1, b - .1)) < .3, 'voz'));
// lo quitado de la voz es menos que el ruido que traía encima
let was = 0, now = 0; for (let i = 1.1 * SR | 0; i < 2.1 * SR; i++) { was += (loud[i] - room[i]) ** 2; now += (y[i] - room[i]) ** 2; } assert(now < was);
// bajar y quitar, sin golpes en las orillas y sin tocar lo demás
const [z] = L.clean([loud], SR, { noise: 0, breaths: [{ ...found[0], g: L.OFF }, { ...found[1], g: L.LOW }] }, null); assert(rms(z, .7, .8) < rms(loud, .7, .8) - 25); assert(Math.abs(rms(z, 2.7, 2.8) - rms(loud, 2.7, 2.8) + 12) < 1); for (let i = SR; i < 2.2 * SR; i++) assert.strictEqual(z[i], loud[i]);
// el estéreo no se corre; sin nada que limpiar vuelve lo mismo; una voz separada, sin ruido, lo dice
const st = L.hush([loud, loud.map((v) => v * .5)], ear.bins, .65); assert(st[0].every((v, i) => Math.abs(v * .5 - st[1][i]) < 1e-4)); const same = [loud]; assert.strictEqual(L.clean(same, SR, { noise: 0, breaths: [{ a: 1, b: 9, g: 1 }] }, ear.bins), same); assert(L.listen([voice], SR, A.hear(voice, SR, D).midi).still);
console.log('TODO BIEN');
