// Separar una canción en canales, dentro de este equipo. Corre aparte para que la pantalla no se trabe.
// Entra { model, left, right, slow }: el archivo del motor y la canción a 44100. Salen { step }, { gpu } y al final { stems: [{ role, blob, loud }] }.
// Los pedazos, su peso al unirlos y las cuentas son los de Demucs (MIT, © Meta Platforms; github.com/facebookresearch/demucs).
import * as ort from '../vendor/ort/ort.webgpu.min.mjs';
import { flac } from './separar-flac.js';

const RATE = 44100, SEG = 343980, STEP = Math.floor(SEG * .75), N = 4096, HOP = 1024, BINS = N / 2, FRAMES = 336, PAD = 1536, SPEC = 4 * BINS * FRAMES;
// En el orden en que los entrega el motor. «Lo demás» no se guarda: es la canción menos los otros, así todo junto suena igual que el original.
const ROLES = ['bateria', 'bajo', null, 'voz', 'guitarra', 'piano'];

// ── De onda a frecuencias y de vuelta ── (dos ondas reales a la vez: una en la parte real y otra en la imaginaria)
const win = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), cos = win.map((_, i) => Math.cos(2 * Math.PI * i / N)), sin = win.map((_, i) => Math.sin(2 * Math.PI * i / N)), flip = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 1, t = N >> 1; b < N; b <<= 1, t >>= 1) if (i & b) r |= t; return r; });
export function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = flip[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let size = 2; size <= N; size <<= 1) { const half = size >> 1, jump = N / size; for (let i = 0; i < N; i += size) for (let j = i, k = 0; j < i + half; j++, k += jump) { const l = j + half, a = re[l] * cos[k] + im[l] * sin[k], b = im[l] * cos[k] - re[l] * sin[k]; re[l] = re[j] - a; im[l] = im[j] - b; re[j] += a; im[j] += b; } }
}
const re = new Float64Array(N), im = new Float64Array(N), UNIT = 1 / Math.sqrt(N);
export function toSpec(x) {
  const out = new Float32Array(SPEC), at = (i) => (i < 0 ? -i : i >= SEG ? 2 * SEG - 2 - i : i); // en los bordes, el reflejo
  for (let f = 0; f < FRAMES; f++) {
    for (let i = 0; i < N; i++) { const p = at(f * HOP + i - PAD); re[i] = x[p] * win[i]; im[i] = x[SEG + p] * win[i]; } fft(re, im);
    for (let b = 0; b < BINS; b++) { const m = (N - b) % N, o = b * FRAMES + f, g = UNIT / 2; out[o] = (re[b] + re[m]) * g; out[BINS * FRAMES + o] = (im[b] - im[m]) * g; out[2 * BINS * FRAMES + o] = (im[b] + im[m]) * g; out[3 * BINS * FRAMES + o] = (re[m] - re[b]) * g; }
  } return out;
}
// Suma a out la onda de esas frecuencias.
export function fromSpec(s, base, out) {
  const W = BINS * FRAMES, g = UNIT / 1.5; // 1,5: lo que suman las ventanas al cuadrado
  for (let f = 0; f < FRAMES; f++) {
    re[BINS] = im[BINS] = 0; for (let b = 0; b < BINS; b++) { const o = base + b * FRAMES + f, a = s[o], c = b ? s[o + W] : 0, d = s[o + 2 * W], e = b ? s[o + 3 * W] : 0; re[b] = a - e; im[b] = -(c + d); if (b) { re[N - b] = a + e; im[N - b] = -(d - c); } }
    fft(re, im); // con el signo cambiado, la misma cuenta sirve de regreso
    for (let i = 0, p = f * HOP - PAD; i < N; i++, p++) if (p >= 0 && p < SEG) { const w = win[i] * g; out[p] += re[i] * w; out[SEG + p] -= im[i] * w; }
  }
}

// Los seis canales sumados tienen que dar la canción. Si no, ese equipo hizo mal las cuentas (pasa con algunas tarjetas gráficas).
function check(x, spec, waves) {
  let own = 0; for (let i = 0; i < 2 * SEG; i++) own += x[i] * x[i]; if (own < SEG * .02) return false; // casi en silencio: se mira en el siguiente pedazo
  const all = new Float32Array(SPEC), sum = new Float32Array(2 * SEG); for (let k = 0; k < 6; k++) { for (let i = 0; i < SPEC; i++) all[i] += spec[k * SPEC + i]; for (let i = 0; i < 2 * SEG; i++) sum[i] += waves[k * 2 * SEG + i]; } fromSpec(all, 0, sum);
  let off = 0; for (let i = 0; i < 2 * SEG; i++) off += (x[i] - sum[i]) ** 2; if (!(off < own * .5)) throw new Error('los canales no suman la canción'); return true;
}

// ── La canción completa, por pedazos que se cruzan ──
export async function separate(run, left, right, tell) {
  const total = left.length; let mean = 0, dev = 0; for (let i = 0; i < total; i++) mean += (left[i] + right[i]) / 2; mean /= total; for (let i = 0; i < total; i++) dev += ((left[i] + right[i]) / 2 - mean) ** 2; dev = Math.sqrt(dev / Math.max(1, total - 1)) + 1e-8;
  const own = ROLES.map((role, k) => role && { role, k, sum: new Float32Array(2 * SEG), file: flac(RATE, total), power: 0 }).filter(Boolean), weight = new Float32Array(SEG), steps = Math.max(1, Math.ceil(total / STEP)), x = new Float32Array(2 * SEG), wave = new Float32Array(2 * SEG); let sane = false;
  for (let n = 0; n < steps; n++) {
    const from = n * STEP, len = Math.min(SEG, total - from), skip = Math.floor((SEG - len) / 2), start = from - skip;
    for (let i = 0; i < SEG; i++) { const p = start + i, ok = p >= 0 && p < total; x[i] = ok ? (left[p] - mean) / dev : 0; x[SEG + i] = ok ? (right[p] - mean) / dev : 0; }
    const { spec, waves } = await run(x, toSpec(x)), up = (i) => Math.min(i + 1, SEG - i) / (SEG / 2), done = n === steps - 1 ? len : STEP;
    if (!sane) sane = check(x, spec, waves);
    for (let i = 0; i < len; i++) weight[i] += up(i);
    for (const o of own) {
      const w0 = o.k * 2 * SEG; for (let i = 0; i < 2 * SEG; i++) wave[i] = waves[w0 + i]; fromSpec(spec, o.k * SPEC, wave);
      const pcm = [new Int16Array(done), new Int16Array(done)]; for (const c of [0, 1]) { const z = c * SEG; for (let i = 0; i < len; i++) o.sum[z + i] += wave[z + skip + i] * up(i); for (let i = 0; i < done; i++) { const v = o.sum[z + i] / weight[i] * dev + mean; o.power += v * v; pcm[c][i] = Math.max(-32768, Math.min(32767, Math.round(v * 32768))); } o.sum.copyWithin(z, z + done, z + SEG); o.sum.fill(0, z + SEG - done, z + SEG); }
      o.file.add(pcm[0], pcm[1]);
    }
    weight.copyWithin(0, done); weight.fill(0, SEG - done); tell((n + 1) / steps);
  }
  return own.map((o) => ({ role: o.role, blob: o.file.end(), loud: Math.sqrt(o.power / total / 2) }));
}

if (typeof WorkerGlobalScope !== 'undefined') onmessage = async ({ data: d }) => {
  try {
    ort.env.wasm.wasmPaths = new URL('../vendor/ort/', import.meta.url).href; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, navigator.hardwareConcurrency || 1) : 1; ort.env.logLevel = 'error';
    let gpu = false; if (!d.slow) try { gpu = !!await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); } catch (_) {}
    const bytes = new Uint8Array(await d.model.arrayBuffer()), session = await ort.InferenceSession.create(bytes, { executionProviders: gpu ? ['webgpu', 'wasm'] : ['wasm'], graphOptimizationLevel: 'all' }); postMessage({ gpu });
    const run = async (x, s) => { const mix = new ort.Tensor('float32', x.slice(), [1, 2, SEG]), mix_spec = new ort.Tensor('float32', s, [1, 4, BINS, FRAMES]), r = await session.run({ mix, mix_spec }), o = { spec: await r.stems_spec.getData(), waves: await r.stems_wave.getData() }; Object.values(r).forEach((t) => t.dispose()); return o; };
    postMessage({ stems: await separate(run, d.left, d.right, (step) => postMessage({ step })) });
  } catch (e) { postMessage({ error: String(e?.message || e) }); }
};
