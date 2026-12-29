// node pruebas/separar.prueba.mjs — lo que rodea al motor de separar canales: las frecuencias, la unión de los pedazos y el FLAC. No necesita el motor.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { flac } from '../js/separar-flac.js';
// El motor (vendor/ort) solo corre en el navegador: aquí se quita su import.
const at = (f) => new URL('../js/' + f, import.meta.url), src = fs.readFileSync(at('separar-trabajo.js'), 'utf8').replace(/^import \* as ort.*$/m, '').replace('./separar-flac.js', at('separar-flac.js').href);
const { toSpec, fromSpec, separate } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const SEG = 343980, SPEC = 4 * 2048 * 336, tone = (f, n, g = .3) => Float32Array.from({ length: n }, (_, i) => g * Math.sin(2 * Math.PI * f * i / 44100)), // Los bordes (una décima de segundo) no cuentan: ahí el motor original también pierde un poco.
  db = (a, b) => { let e = 1e-20, p = 0; a.forEach((v, i) => { if (i < 5000 || i > a.length - 5000 || Math.abs(i - SEG) < 5000) return; e += (v - b[i]) ** 2; p += v * v; }); return 10 * Math.log10(p / e); };

// Lee el FLAC de vuelta: solo lo que escribe este programa.
async function read(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), out = [[], []]; let at = 42 * 8; assert.equal(String.fromCharCode(...b.subarray(0, 4)), 'fLaC');
  const bits = (n) => { let v = 0; while (n--) { v = v * 2 + (b[at >> 3] >> (7 - (at & 7)) & 1); at++; } return v; }, signed = (n) => { const v = bits(n); return v >= 2 ** (n - 1) ? v - 2 ** n : v; };
  while (at < b.length * 8) {
    assert.equal(bits(16), 0xfff8); bits(8); const mode = bits(4); bits(4); let u = bits(8); for (let k = u >= 0xe0 ? 2 : u >= 0xc0 ? 1 : 0; k; k--) bits(8); const n = bits(16) + 1; bits(8);
    const ch = [0, 1].map((c) => { const w = mode === 10 && c ? 17 : 16; bits(1); const type = bits(6); bits(1); if (!type) return Array(n).fill(signed(w)); const o = type - 8, x = []; for (let i = 0; i < o; i++) x.push(signed(w)); bits(2); const po = bits(4);
      for (let p = 0; p < 1 << po; p++) { const k = bits(5); for (let j = (n >> po) - (p ? 0 : o); j; j--) { let q = 0; while (!bits(1)) q++; const v = q * 2 ** k + bits(k), e = v % 2 ? -(v + 1) / 2 : v / 2, i = x.length; x.push(e + [0, x[i - 1], 2 * x[i - 1] - x[i - 2], 3 * x[i - 1] - 3 * x[i - 2] + x[i - 3], 4 * x[i - 1] - 6 * x[i - 2] + 4 * x[i - 3] - x[i - 4]][o]); } } return x; });
    if (mode === 10) ch[0].forEach((m, i) => { const s = ch[1][i], t = m * 2 + (s & 1); ch[0][i] = (t + s) / 2; ch[1][i] = (t - s) / 2; }); at = Math.ceil(at / 8) * 8 + 16; ch.forEach((x, c) => { for (const v of x) out[c].push(v); });
  } return out;
}
{ // sin perder nada, con ruido, silencio y golpes al tope
  const n = 30001, l = Int16Array.from({ length: n }, (_, i) => (i > 9000 && i < 19000 ? 0 : i % 997 ? Math.round(9000 * Math.sin(i / 20) + Math.random() * 400) : -32768)), r = l.map((v, i) => (i % 501 ? v >> 1 : 32767)), f = flac(44100, n); for (let i = 0; i < n; i += 7000) f.add(l.subarray(i, i + 7000), r.subarray(i, i + 7000));
  const [a, b] = await read(f.end()); assert.deepEqual([a.length, b.length], [n, n]); assert(a.every((v, i) => v === l[i]) && b.every((v, i) => v === r[i]));
}
{ // ida y vuelta por las frecuencias
  const x = new Float32Array(2 * SEG); x.set(tone(440, SEG)); x.set(tone(95, SEG, .2), SEG); const y = new Float32Array(2 * SEG); fromSpec(toSpec(x), 0, y); assert(db(x, y) > 60, 'ida y vuelta ' + db(x, y));
}
{ // un motor de mentira que da a cada canal una parte conocida: los pedazos se unen sin que se note
  const n = Math.round(44100 * 17.3), l = tone(220, n), r = tone(331, n, .2), part = [.1, .2, 0, .3, .25, .15], steps = []; for (let i = 0; i < n; i++) { l[i] += .01; r[i] += .01; }
  const got = await separate(async (x, s) => { const waves = new Float32Array(12 * SEG), spec = new Float32Array(6 * SPEC); part.forEach((g, k) => { for (let i = 0; i < 2 * SEG; i++) waves[k * 2 * SEG + i] = x[i] * g / 2; for (let i = 0; i < SPEC; i++) spec[k * SPEC + i] = s[i] * g / 2; }); return { spec, waves }; }, l, r, (p) => steps.push(p));
  assert.deepEqual(got.map((g) => g.role), ['bateria', 'bajo', 'voz', 'guitarra', 'piano']); assert.equal(steps.at(-1), 1);
  for (const [k, g] of [[1, got[1]], [3, got[2]]]) { const [a, b] = await read(g.blob); assert.equal(a.length, n); const mean = .01; assert(db(l.map((v) => (v - mean) * part[k] + mean), Float32Array.from(a, (v) => v / 32768)) > 45); assert(db(r.map((v) => (v - mean) * part[k] + mean), Float32Array.from(b, (v) => v / 32768)) > 45); }
}
{ // si las cuentas salen mal, avisa (y js/separar.js repite sin la tarjeta gráfica)
  const l = tone(220, 50000); await assert.rejects(separate(async () => ({ waves: new Float32Array(12 * SEG).fill(NaN), spec: new Float32Array(6 * SPEC) }), l, l, () => {})); await assert.rejects(separate(async () => ({ waves: new Float32Array(12 * SEG), spec: new Float32Array(6 * SPEC) }), l, l, () => {}));
}
console.log('separar: todo bien');
