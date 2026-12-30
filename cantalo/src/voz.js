// Lo que se cantó, como voz: se oye la letra (la IA del estudio), y se afina y se limpia aquí mismo, en segundo plano, con el mismo motor de Afinar mi voz.
import { pieces, gather } from '../../karaoke/src/letra.mjs';
const NOISE = .65, LOW = .25, HOP = .02; let worker = null, turn = 0; const waits = new Map();
function ask(m) {
  if (!worker) { worker = new Worker('../js/afinar-trabajo.js?v=2'); worker.onmessage = ({ data: d }) => { const w = waits.get(d.job); waits.delete(d.job); if (w) d.error ? w[1](new Error(d.error)) : w[0](d); }; worker.onerror = (e) => { waits.forEach((w) => w[1](new Error(e.message || 'afinar'))); waits.clear(); worker = null; }; }
  return new Promise((ok, no) => { m.job = ++turn; waits.set(m.job, [ok, no]); worker.postMessage(m); });
}
// tk: la grabación. notes: [{ a, b, pitch, to }]. Deja tk.wet (Float32Array) y tk.tune, listos para sonar y para seguir en Afinar mi voz.
export async function shape(tk, id, notes, { tuned, robot, clean }) {
  const want = tuned && notes.some((q) => q.to != null) ? notes : notes.map((q) => ({ ...q, to: null })), sig = JSON.stringify([want.map((q) => [q.a, q.b, q.to]), robot, !!clean]); if (tk.sig === sig) return; const mine = tk.want = sig;
  if (!tk.ear) tk.ear = ask({ op: 'hear', unit: id, channels: [tk.x], rate: tk.sr }).catch((e) => { tk.ear = null; throw e; }); const ear = await tk.ear; if (tk.want !== mine) return;
  const wash = clean ? { noise: ear.noise ? NOISE : 0, breaths: ear.breaths.map((q) => ({ a: q.a, b: q.b, g: LOW })) } : null, dirty = !!wash && (wash.noise > 0 || wash.breaths.length > 0);
  if (!dirty && want.every((q) => q.to == null)) { tk.wet = tk.wetBuf = tk.tune = null; tk.sig = sig; return; }
  const r = await ask({ op: 'sing', unit: id, notes: want, robot, clean: dirty ? wash : null }); if (tk.want !== mine) return;
  tk.wet = r.channels[0]; tk.wetBuf = null; tk.sig = sig; tk.tune = { robot, by: 'melodia', notes: want.map((q) => [q.a, q.b, q.pitch, q.to]), clean: dirty ? { noise: wash.noise, breaths: wash.breaths.map((q) => [q.a, q.b, q.g, 0]) } : undefined };
}
// La letra: solo viaja el sonido de la voz, en pedazos cortos. Devuelve { words, lang }, en segundos desde el primer tiempo.
export async function words(tk, hear) {
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(tk.x.length / tk.sr * 16000)), 16000), b = off.createBuffer(1, tk.x.length, tk.sr), s = off.createBufferSource(); b.copyToChannel(tk.x, 0); s.buffer = b; s.connect(off.destination); s.start(); const x = (await off.startRendering()).getChannelData(0);
  const n = Math.round(16000 * HOP), e = new Float32Array(Math.ceil(x.length / n)); let top = 0; for (let k = 0; k < e.length; k++) { let v = 0; for (let i = k * n; i < Math.min(x.length, (k + 1) * n); i++) v += x[i] * x[i]; e[k] = Math.sqrt(v / n); } for (const v of x) top = Math.max(top, Math.abs(v)); const up = Math.min(8, .7 / Math.max(.02, top));
  const wav = (from, to) => { const a = x.subarray(Math.floor(from * 16000), Math.ceil(to * 16000)), v = new DataView(new ArrayBuffer(44 + a.length * 2)), T = (i, t) => [...t].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0))); T(0, 'RIFF'); v.setUint32(4, 36 + a.length * 2, true); T(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); T(36, 'data'); v.setUint32(40, a.length * 2, true); a.forEach((q, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, q * up)) * 32767, true)); return new Blob([v], { type: 'audio/wav' }); };
  let lang = ''; const parts = []; for (const p of pieces(e, HOP, true)) { const r = await hear(wav(p.from, p.to), lang); parts.push({ from: p.from, words: r.words }); if (!lang && r.words.length > 2 && /^(es|en|pt|fr|it|de)$/.test(r.lang)) lang = r.lang; }
  return { words: gather(parts, e, HOP, true).map((w) => ({ t: w.t, a: Math.max(0, w.a - tk.pre), b: Math.max(.05, w.b - tk.pre) })), lang };
}
