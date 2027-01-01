// Ensayo del corte: ¿se puede partir sola una grabación larga, nota por nota, y saber qué cuerda y traste es cada una?
// node ensayo.mjs <bajo|electrica> [semilla]   — arma una sesión con las notas de js/guitarras/ en el orden de la hoja, con soplo, chirridos, una nota fallada, una ahogada y cuerdas
// destempladas; la corta sin decirle la respuesta y compara. Sin semilla escribe <instrumento>.json, que es lo que dibuja la maqueta. No es el cortador final.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = (p) => fileURLToPath(new URL(p, import.meta.url)), SR = 22050, [, , ID = 'bajo', SEED] = process.argv;
const [OPEN, file, LAYER] = { bajo: [[28, 33, 38, 43], 'bajo-1', 0], electrica: [[40, 45, 50, 55, 59, 64], 'electrica-2', 1] }[ID], FRETS = [0, 2, 4, 6, 8, 10, 12];
const plan = OPEN.flatMap((o, s) => FRETS.map((f) => ({ s, f, midi: o + f })));
let seed = +(SEED || 7); const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, hz = (m) => 440 * 2 ** ((m - 69) / 12);

// ── La sesión de mentira ──
globalThis.window = {}; (0, eval)(readFileSync(here('../../js/guitarras/mapa.js'), 'utf8')); const notes = window.Studio936GuitarrasMapa[ID][LAYER];
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', here('../../js/guitarras/' + file + '.mp3'), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }), src = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const tape = [], truth = [], hush = (sec) => { for (let i = 0; i < sec * SR; i++) tape.push(0); };
function pluck(midi, cents, vol, sec) { const n = notes.reduce((a, b) => (Math.abs(b[0] - midi) < Math.abs(a[0] - midi) ? b : a)), r = 2 ** ((midi - n[0] + (cents - n[3]) / 100) / 12), len = Math.min(sec, n[2] / r) * SR; for (let i = 0; i < len; i++) { const p = n[1] * SR + i * r, k = Math.floor(p); tape.push((src[k] + (src[k + 1] - src[k]) * (p - k)) * vol * Math.min(1, (len - i) / (.15 * SR))); } }
function squeak() { const at = tape.length; for (let i = 0; i < .12 * SR; i++) tape.push((rnd() - .5) * .05 * Math.sin(Math.PI * i / (.12 * SR))); return at; }
hush(1.5); const tuned = OPEN.map(() => (rnd() - .5) * 24);
plan.forEach((p, i) => {
  if (rnd() < .3) squeak(); if (i === 17) { pluck(p.midi - 1, tuned[p.s], .8, 1.1); hush(.5); } // se equivocó de traste y la repitió
  const weak = i === 20; truth.push({ ...p, at: tape.length / SR, cents: tuned[p.s] + (rnd() - .5) * 6, weak }); pluck(p.midi, truth.at(-1).cents, .75 + rnd() * .3, weak ? .5 : 3.4 + rnd()); hush(.25 + rnd() * .6);
});
const x = Float32Array.from(tape, (v) => v + (rnd() + rnd() - 1) * .0015);

// ── El corte: dónde sube el volumen, qué nota es y a qué parte de la hoja le toca ──
const H = 220, env = []; for (let i = 0; i + H < x.length; i += H) { let s = 0; for (let j = i; j < i + H; j++) s += x[j] * x[j]; env.push(Math.sqrt(s / H)); }
const floor = [...env].sort((a, b) => a - b)[Math.floor(env.length * .05)], cuts = [];
for (let k = 3; k < env.length - 3; k++) { const was = Math.max(env[k - 3], env[k - 2], floor), now = Math.max(env[k], env[k + 1], env[k + 2]); if (now > floor * 14 && now > was * 2.5 && (!cuts.length || k - cuts.at(-1) > 25)) cuts.push(k); }
// Un chirrido de dedos justo antes también sube el volumen: la nota empieza donde sube más, en el siguiente cuarto de segundo.
cuts.forEach((k, i) => { let best = k, up = 0; for (let j = k; j < k + 25; j++) { const d = (env[j + 1] || 0) - (env[j - 1] || 0); if (d > up) { up = d; best = j; } } cuts[i] = best; });
function pitch(at, sec) { // la vuelta de la onda que más se parece a la anterior
  const n = Math.min(sec, .3) * SR | 0, a = at * SR | 0, lo = Math.floor(SR / 1100), hi = Math.ceil(SR / 37), c = []; for (let l = lo - 1; l <= hi + 1; l++) { let p = 0, q = 0; for (let i = 0; i < n; i++) { const u = x[a + i] || 0, v = x[a + i + l] || 0; p += u * v; q += u * u + v * v; } c[l] = 2 * p / (q || 1); }
  let top = 0; for (let l = lo; l <= hi; l++) top = Math.max(top, c[l]); for (let l = lo; l <= hi; l++) if (c[l] > top * .93 && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { const d = (c[l - 1] - c[l + 1]) / (2 * (c[l - 1] - 2 * c[l] + c[l + 1])); return { midi: 69 + 12 * Math.log2(SR / (l + d) / 440), sure: c[l] }; }
  return { midi: 0, sure: 0 };
}
const heard = cuts.map((k, i) => { const at = k * H / SR, stop = (cuts[i + 1] ?? env.length) * H / SR; let e = k + 4; while (e * H / SR < stop && env[e] > floor * 3) e++; const len = e * H / SR - at; return { at, len, ...pitch(at + .1, len) }; }).filter((n) => n.sure > .8 && n.len > .2);
// Lo oído contra la hoja, en orden. Si una se repite, queda la última buena.
let want = 0; const got = plan.map(() => null), extra = [];
heard.forEach((n) => { const fits = (i) => plan[i] && Math.abs(n.midi - plan[i].midi) < .5; if (fits(want)) got[want++] = n; else if (want && fits(want - 1)) got[want - 1] = n; else if (fits(want + 1)) { want++; got[want++] = n; } else extra.push(n); });
const off = (i) => 100 * (got[i].midi - plan[i].midi), right = plan.filter((_, i) => got[i] && Math.abs(got[i].at - truth[i].at) < .04).length, err = plan.map((_, i) => got[i] && Math.abs(off(i) - truth[i].cents)).filter((v) => v != null).sort((a, b) => a - b);
const short = plan.map((_, i) => i).filter((i) => got[i] && got[i].len < 1.2);
console.log({ minutos: +(x.length / SR / 60).toFixed(1), pedidas: plan.length, encontradas: right, sobrantes: extra.length, ahogadas: short, deVerdad: truth.findIndex((t) => t.weak), errorCentesimas: [err[err.length >> 1], err.at(-1)].map((v) => +v.toFixed(1)) });
if (!SEED) { const wave = (a, b, n) => Array.from({ length: n }, (_, i) => { let m = 0; for (let k = Math.floor((a + (b - a) * i / n) * SR); k < (a + (b - a) * (i + 1) / n) * SR; k++) m = Math.max(m, Math.abs(x[k] || 0)); return +m.toFixed(3); });
  writeFileSync(here(ID + '.json'), JSON.stringify({ min: +(x.length / SR / 60).toFixed(1), extra: extra.map((n) => +n.at.toFixed(2)), notes: plan.map((p, i) => ({ ...p, at: +got[i].at.toFixed(2), len: +got[i].len.toFixed(2), off: Math.round(off(i)), short: short.includes(i) })), step: .05, wave: wave(0, x.length / SR, Math.round(x.length / SR / .05)) })); }
