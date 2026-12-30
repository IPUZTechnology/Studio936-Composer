// node pruebas/master.prueba.js — las cuentas de la sala de producción.
const assert = require('assert'), C = require('../js/master-cuentas.js'), R = 48000, near = (a, b, e, t) => assert(Math.abs(a - b) <= e, t + ': ' + a + ' y debía ser ' + b);
const sine = (f, sec, amp, ph = 0, rate = R) => Float32Array.from({ length: Math.round(sec * rate) }, (_, i) => amp * Math.sin(2 * Math.PI * f * i / rate + ph));
// La norma: un tono de 997 Hz a −23 dBFS en los dos lados mide −23 LUFS, a cualquier velocidad.
for (const rate of [44100, 48000, 96000]) { const x = sine(997, 5, C.lin(-23), 0, rate); near(C.loudness([x, x], rate), -23, .1, 'LUFS a ' + rate); near(C.loudness([x], rate), -26, .1, 'un lado a ' + rate); }
{ const x = sine(997, 10, C.lin(-20)); x.fill(0, R * 4); near(C.loudness([x, x], R), -20, .3, 'el silencio no cuenta'); }
// El pico entre muestras: un tono a un cuarto de la velocidad, corrido 45°, se ve 3 dB más bajo de lo que es.
{ const x = sine(R / 4, .5, .9, Math.PI / 4); near(Math.max(...x.slice(100, 200)), .636, .01, 'pico de muestra'); near(C.truePeak([x]), .9, .03, 'pico real'); }
// El limitador nunca se pasa, ni entre muestras, y no toca lo que ya cabía.
{ const x = sine(110, 2, .3); for (let i = R / 2; i < R / 2 + 2000; i++) x[i] = 1.6 * Math.sin(i * 1.3); const was = x.slice(), o = C.limit([x], R, .89); assert(C.truePeak([x]) < .9, 'se pasó: ' + C.truePeak([x])); assert(o.deep < -4); for (let i = 0; i < 1000; i++) near(x[i], was[i], 1e-5, 'intacto'); }
// Parejo: acerca lo suave a lo fuerte, sin cambiar el volumen total ni levantar el ruido.
{ const x = new Float32Array(R * 6), a = sine(300, 2, .5), b = sine(300, 2, .06), n = sine(300, 2, .0008); x.set(a); x.set(b, R * 2); x.set(n, R * 4); const c = C.even([x], R), at = (s) => c[Math.round(s * C.SLOW)] + 1, y = x.map((v, i) => v * (1 + c[Math.min(c.length - 1, Math.floor(i / 6))]));
  const before = C.db(.5 / .06), after = C.db(.5 * at(1) / (.06 * at(3))); assert(after < before - 7, 'acerca: ' + before + ' → ' + after); near(C.loudness([y], R), C.loudness([x], R), 1.6, 'mismo volumen'); assert(at(5) < at(3) * 1.05, 'no sube el ruido'); }
{ const x = new Float32Array(R * 4); x.set(sine(300, 1, .4), R); const c = C.sings([x], R); assert(c[C.SLOW * .5] === 0 && c[C.SLOW * 1.5] > .95 && c[C.SLOW * 3.5] === 0, 'dónde canta'); }
// Masterizar: los cuatro llegan a −14 LUFS y −1 dB, sin importar cómo venga la mezcla; y cada uno tiene su color.
const song = (amp) => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1, l = new Float32Array(R * 8), q = new Float32Array(R * 8); for (let i = 0; i < l.length; i++) { const t = i / R, hit = Math.exp(-((t * 2) % 1) * 14), loud = t < 4 ? .5 : 1, low = Math.sin(2 * Math.PI * 70 * t) * .5, mid = Math.sin(2 * Math.PI * 440 * t) * .2, n = r() * hit * .7; l[i] = amp * loud * (low + mid + n); q[i] = amp * loud * (low + mid * .8 + n * .9); } return [l, q]; };
const color = (x) => { const lo = C.loudness([x[0]], R), y = x[0].map((v, i) => v - (i ? x[0][i - 1] : 0)); return C.loudness([y], R) - lo; }, tone = {};
for (const amp of [.05, .9]) for (const style of Object.keys(C.STYLES)) { const x = song(amp), copy = x[0].slice(0, 99), m = C.master(x, R, { style, much: .8 }); near(m.lufs, -14, .15, style + ' LUFS'); assert(m.peak <= -.98, style + ' pico ' + m.peak); assert(m.mono > -3, 'mono ' + m.mono); assert.deepStrictEqual([...x[0].slice(0, 99)], [...copy], 'no daña la mezcla'); assert(m.chans.every((c) => c.length === R * 8 && c.every(Number.isFinite))); tone[style] = color(m.chans); }
assert(tone.brillo > tone.natural && tone.natural > tone.calido, JSON.stringify(tone));
{ const x = song(.4), m = C.master([x[0], x[0].map((v) => -v)], R, { style: 'natural', much: .5 }); assert(m.mono < -20, 'avisa que en mono desaparece'); }
assert.strictEqual(C.master([new Float32Array(R), new Float32Array(R)], R, { style: 'calido', much: .5 }), null); assert.strictEqual(C.bars([sine(100, 1, .5)], 50).length, 50);
{ const x = [new Float32Array(R * 200), new Float32Array(R * 200)], a = song(.5); for (let i = 0; i < 25; i++) { x[0].set(a[0], i * R * 8); x[1].set(a[1], i * R * 8); } const t = Date.now(); C.master(x, R, { style: 'fuerza', much: 1 }); console.log('3:20 en ' + ((Date.now() - t) / 1000).toFixed(1) + ' s'); }
console.log('TODO BIEN');
