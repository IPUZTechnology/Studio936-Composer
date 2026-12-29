// Los canales abiertos: hay uno solo para todo el estudio. La Librería y el karaoke lo comparten, así pasar de tocar a cantar no vuelve a leer la canción.
import { RATE, curve } from './canales.mjs';
import { plan } from './archivos.mjs';
const PART = 1 << 20, door = new MessageChannel(), line = [], breathe = () => new Promise((ok) => { if (!document.hidden) return setTimeout(ok); line.push(ok); door.port2.postMessage(0); }); door.port1.onmessage = () => line.shift()?.(); // con la pestaña atrás los relojes del navegador casi se detienen; // las cuentas largas van por partes, para que la pantalla no se congele

async function pcm(b) {
  const a = b.getChannelData(0), z = b.numberOfChannels > 1 ? b.getChannelData(1) : null; let d = 0, s = 1e-9; if (z) for (let i = 0; i < a.length; i += 7) { d += (a[i] - z[i]) ** 2; s += a[i] * a[i]; }
  const out = []; for (const x of z && d / s > 1e-5 ? [a, z] : [a]) { const o = new Int16Array(x.length); for (let p = 0; p < x.length; p += PART) { for (let i = p, e = Math.min(x.length, p + PART); i < e; i++) o[i] = Math.max(-1, Math.min(1, x[i])) * 32767; await breathe(); } out.push(o); } return out;
}
// La canción completa menos los canales. Null si los archivos no cuadran. Deja la resta en el mismo lugar de la canción.
async function minus(mix, stems) {
  const n = mix[0].length; if (!stems.every((c) => Math.abs(c[0].length - n) < RATE * .1)) return null; const two = mix.length > 1 || stems.some((s) => s.length > 1), out = [new Int16Array(n), ...(two ? [new Int16Array(n)] : [])]; let was = 0, left = 0;
  for (const [c, o] of out.entries()) { const m = mix[c] || mix[0], S = stems.map((s) => s[c] || s[0]); for (let p = 0; p < n; p += PART / 4) { const e = Math.min(n, p + PART / 4); for (let i = p; i < e; i++) { let v = m[i]; for (let k = 0; k < S.length; k++) v -= S[k][i] || 0; o[i] = Math.max(-32768, Math.min(32767, v)); } for (let i = p; i < e; i += 3) { was += m[i] * m[i]; left += o[i] * o[i]; } await breathe(); } }
  return left < was ? out : null;
}

function create(host) {
  let ready = null, turn = 0, nap = 0, going = null; const zero = () => ({ at: 0, t: 0, on: false }), rest = () => { S.playing = false; clearTimeout(nap); nap = setTimeout(() => S.playing || S.ctx?.suspend(), 4000); }; // parado no ocupa los parlantes
  const S = {
    ctx: null, node: null, out: null, analyser: null, id: null, stems: [], order: [], dur: 0, wave: [], sung: [], voice: null, last: zero(), playing: false, hear: null, // hear: la pantalla que lo está usando
    engine: () => ready || (ready = (async () => {
      const c = new host.AudioContext({ sampleRate: RATE, latencyHint: 'playback' }); await c.audioWorklet.addModule(new URL('karaoke/motor-worklet.js?v=1', host.location.href.replace(/karaoke\/[^/]*$/, '')).href);
      const n = new host.AudioWorkletNode(c, 's936-karaoke', { numberOfInputs: 0, outputChannelCount: [2] }), a = c.createAnalyser(), o = c.createGain(); a.fftSize = 1024; a.smoothingTimeConstant = .72; n.connect(a); a.connect(o); o.connect(c.destination);
      n.port.onmessage = ({ data }) => { S.last = data; if (data.end) rest(); S.hear?.(data); }; Object.assign(S, { ctx: c, node: n, analyser: a, out: o });
    })().catch((e) => { ready = null; throw e; })),
    // Quien lo va a usar. Lo que estaba sonando para la otra pantalla se detiene y vuelve al comienzo.
    take(hear) { if (S.hear === hear) return; S.hear = hear; S.start(); },
    start() { if (!S.node) return; S.node.port.postMessage({ on: false, loop: null, seek: 0 }); S.last = zero(); rest(); },
    async play(on) { if (on) { S.playing = true; clearTimeout(nap); const c = S.ctx, ok = await Promise.race([c.resume().then(() => true, () => false), new Promise((r) => setTimeout(r, 4000))]); if (!S.playing || S.ctx !== c) return; if (!ok && c.state !== 'running') { S.reset(); throw { stuck: true, says: 'El computador no me soltó el sonido. Revisa los parlantes y vuelve a tocar.' }; } } else rest(); S.node.port.postMessage({ on }); },
    // El sonido del equipo no respondió: se suelta y la próxima vez se pide uno nuevo.
    reset() { S.drop(); S.playing = false; clearTimeout(nap); S.ctx?.close().catch(() => {}); S.ctx = S.node = S.out = S.analyser = null; ready = null; },
    drop() { turn++; going = null; S.id = null; S.stems = []; S.voice = null; S.node?.port.postMessage({ load: true }); S.last = zero(); },
    // files: [{ role, name, blob }], en el orden en que están guardados. Si es la que ya está abierta, no lee nada.
    async load(id, files, tell) {
      await S.engine(); if (id && S.id === id) { S.start(); return S; } if (id && going?.id === id) return going.job; // la otra pantalla ya la estaba abriendo
      S.drop(); const own = going = { id }; own.job = S.read(id, files, tell); own.job.catch(() => {}).then(() => { if (going === own) going = null; }); return own.job;
    },
    async read(id, files, tell) {
      const mine = turn, p = plan(files.map((f) => f.role)), all = [...p.use, ...(p.rest >= 0 ? [p.rest] : [])], got = new Map(); let next = 0, done = 0, dur = 0;
      const gone = () => { if (mine !== turn) throw { gone: true }; };
      const one = async () => { while (next < all.length) { const i = all[next++], f = files[i]; tell?.(f.role, done, all.length); let b; try { b = await S.ctx.decodeAudioData(await f.blob.arrayBuffer()); } catch (_) { throw { file: f }; } gone(); if (b.duration > 15 * 60) throw { says: 'Esa grabación pasa de 15 minutos. Trae una canción más corta.' }; dur = Math.max(dur, b.duration); got.set(i, await pcm(b)); gone(); done++; } };
      await Promise.all([one(), one()]).catch((e) => { next = all.length; throw e; });
      const stems = p.use.map((i) => ({ role: files[i].role, ch: got.get(i) })), order = p.use.slice(); let sung = stems.find((s) => s.role === 'voz')?.ch || got.get(p.rest); const blobs = (sung ? [files.find((f, i) => all.includes(i) && f.role === 'voz') || files[p.rest]] : p.use.map((i) => files[i])).map((f) => f.blob);
      const bins = (ch) => curve(ch, RATE, dur / 400), top = (w) => { const m = Math.max(...w, 1e-6); return Array.from(w, (x) => Math.round(x / m * 100) / 100); }, voz = sung && bins(sung);
      if (p.rest >= 0) { const r = await minus(got.get(p.rest), stems.map((s) => s.ch)); gone(); if (r) { stems.push({ role: stems.length > 1 ? 'otros' : 'musica', ch: r }); order.push(p.rest); } }
      const sums = stems.map((s) => bins(s.ch)), wave = Array.from({ length: 400 }, (_, k) => Math.hypot(...sums.map((s) => s[k] || 0)));
      Object.assign(S, { id: id || null, stems: stems.map((s) => ({ role: s.role })), order, dur, wave: top(wave), sung: top(voz ? voz.slice(0, 400) : wave), voice: { blobs, alone: stems.some((s) => s.role === 'voz') } });
      stems.forEach((s) => S.node.port.postMessage({ stem: s.ch }, s.ch.map((c) => c.buffer))); return S;
    },
    at: (dur, speed = 1) => (S.last.on && S.ctx ? Math.max(0, Math.min(dur, S.last.at + Math.max(0, S.ctx.currentTime - S.last.t - (S.ctx.outputLatency || 0)) * speed)) : S.last.at),
    seek(s) { S.last = { ...S.last, at: s, t: S.ctx ? S.ctx.currentTime : 0 }; S.node?.port.postMessage({ seek: Math.round(s * RATE) }); },
  };
  return S;
}
export const motor = (host) => host.Studio936Canales || (host.Studio936Canales = create(host));
