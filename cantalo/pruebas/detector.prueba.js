// node cantalo/pruebas/detector.prueba.js  (usa ffmpeg para leer los sonidos reales)
const D = require('../detector.js'), { execFileSync } = require('child_process'), path = require('path');
const SR = 44100, N = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 };
let fail = 0; const ok = (n, c, x) => { console.log((c ? 'BIEN  ' : 'FALLA ') + n + (x ? '  ' + x : '')); if (!c) fail++; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
// Voz simulada: armónicos con formantes de «a», vibrato, golpe de «p» y ruido de cuarto.
function voz(notas, { cents = 0, vib = 0.25, ruido = 0.003, ligado = false, desliz = 0 } = {}) {
  const fin = Math.max(...notas.map((q) => q[1] + q[2])) + 0.4, x = new Float32Array(Math.ceil(fin * SR));
  for (let i = 0; i < x.length; i++) x[i] = rnd() * ruido;
  let ph = 0;
  notas.forEach(([m, t, d], idx) => {
    const n = Math.floor(d * SR), a = Math.floor(t * SR), prev = idx ? notas[idx - 1][0] : m;
    for (let i = 0; i < n; i++) {
      const s = i / SR, gl = desliz && s < desliz ? (prev - m) * (1 - s / desliz) : 0;
      const f = 440 * 2 ** ((m + gl + cents / 100 + vib * Math.sin(2 * Math.PI * 5.5 * s) * Math.min(1, s / 0.3) - 69) / 12);
      ph += 2 * Math.PI * f / SR;
      const env = ligado ? 1 : Math.min(1, s / 0.02) * Math.min(1, (d - s) / 0.04);
      let v = 0; for (let h = 1; h <= 14 && h * f < 6000; h++) { const F = h * f; v += Math.sin(h * ph) / h * (0.3 + Math.exp(-(((F - 750) / 250) ** 2)) + 0.7 * Math.exp(-(((F - 1200) / 300) ** 2))); }
      x[a + i] += 0.14 * env * v + (!ligado && s < 0.012 ? rnd() * 0.12 : 0);
    }
  });
  return x;
}
const lee = (f) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(__dirname, '../sonidos', f + '.mp3'), '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1e8 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
function revisa(nombre, x, notas, margen = .06, split = .5) {
  const t0 = Date.now(), r = D.analyze(x, SR, { split }), ms = Date.now() - t0, got = r.notes.map((q) => Math.round(q.pitch)), want = notas.map((q) => q[0]);
  const t = r.notes.length === notas.length ? Math.max(...r.notes.map((q, i) => Math.abs(q.start - notas[i][1]))) : 9;
  ok(nombre, String(got) === String(want) && t < margen, `${got.join(' ')} | espera ${want.join(' ')} | peor tiempo ${(t * 1000) | 0} ms | ${ms} ms`);
  return r;
}
const papa = [[57, .2, .22], [57, .5, .2], [60, .8, .25], [64, 1.1, .4], [62, 1.6, .2], [60, 1.9, .2], [57, 2.2, .7]];
revisa('pa-para-pa-pa, voz grave', voz(papa), papa);
revisa('la misma, 35 centésimas desafinada', voz(papa, { cents: 35 }), papa);
revisa('voz aguda', voz(papa.map(([m, t, d]) => [m + 17, t, d])), papa.map(([m, t, d]) => [m + 17, t, d]));
revisa('voz muy grave (bajo)', voz(papa.map(([m, t, d]) => [m - 14, t, d])), papa.map(([m, t, d]) => [m - 14, t, d]));
revisa('cuarto con ruido', voz(papa, { ruido: .02 }), papa);
const rapido = Array.from({ length: 12 }, (_, i) => [[60, 62, 64, 65][i % 4], .2 + i * .15, .12]); revisa('rápido: semicorcheas a 100', voz(rapido), rapido);
const lig = [[60, .2, .4], [62, .6, .4], [64, 1, .4], [60, 1.4, .6]]; revisa('ligado sin soltar el aire', voz(lig, { ligado: true }), lig);
revisa('ligado con desliz', voz(lig, { ligado: true, desliz: .06 }), lig, .08);
const vib = [[62, .2, 1.5]]; revisa('nota larga con mucho vibrato', voz(vib, { vib: .6 }), vib);
ok('silencio no inventa notas', D.analyze(voz([[60, 0, .01]], { ruido: .002 }).map(() => rnd() * .002), SR).notes.length === 0);
// Instrumentos reales: cada grabación debe dar la nota de su nombre.
const fs = require('fs'); let bien = 0, total = 0; const mal = [];
fs.readdirSync(path.join(__dirname, '../sonidos')).filter((f) => f.endsWith('.mp3')).forEach((f) => {
  const [, l, o] = f.match(/-([A-G]s?)(\d)\.mp3/), want = N[l] + 12 * (+o + 1), x = lee(f.slice(0, -4)).subarray(0, SR * 2), r = D.analyze(x, SR);
  const q = r.notes.slice().sort((a, b) => b.dur - a.dur)[0], p = q ? q.pitch + r.offset : 0; total++;
  if (Math.abs(p - want) < 0.5) bien++; else mal.push(f + ' dio ' + p.toFixed(2) + ' y espera ' + want);
});
ok('sonidos reales afinados', bien === total, `${bien}/${total} ${mal.join('; ')}`);
// Frases tocadas con instrumentos reales, con notas repetidas y la cuerda todavía sonando.
function frase(inst, base, corta) {
  const [l, o] = base.match(/([A-G]s?)(\d)/).slice(1), m0 = N[l] + 12 * (+o + 1), s = lee(inst + '-' + base);
  const notas = [0, 0, 3, 5, 5, 7, 3, 0].map((d, i) => [m0 + d, .2 + i * .36, i === 7 ? .9 : .34]), x = new Float32Array(SR * 4.2);
  for (let i = 0; i < x.length; i++) x[i] = rnd() * .001;
  notas.forEach(([m, t, d], i) => { const r = 2 ** ((m - m0) / 12), a = Math.floor(t * SR), n = Math.floor((d + (corta ? 0 : .02)) * SR); for (let j = 0; j < n; j++) { const q = j * r, k = Math.floor(q); x[a + j] += (s[k] + ((s[k + 1] || 0) - s[k]) * (q - k)) * Math.min(1, (n - j) / (.02 * SR)) * .7 || 0; } });
  revisa('frase real de ' + inst, x, notas, .09, inst === 'violin' ? 0 : .5);
}
[['acustica', 'A3'], ['acustica', 'E2'], ['electrica', 'A3'], ['saxo', 'G3'], ['violin', 'A4'], ['bajo', 'E2']].forEach(([a, b]) => frase(a, b));
const k = D.detectKey([60, 62, 64, 65, 67, 64, 60].map((pitch) => ({ pitch, dur: 1 }))); ok('tonalidad de Do mayor', k.root === 0 && !k.minor);
const ar = D.arrange([{ start: .04, dur: .4, pitch: 60.2, vel: 1 }, { start: .55, dur: .5, pitch: 62.1, vel: 1 }, { start: 1.03, dur: .4, pitch: 64, vel: 1 }], { bpm: 120, grid: .25, amount: 1, key: null });
ok('ajuste perfecto al ritmo', String(ar.map((q) => q.beat)) === '0,1,2', String(ar.map((q) => q.beat)));
process.exit(fail ? 1 : 0);
