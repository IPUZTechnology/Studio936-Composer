// Hablar con Calíope: oírla y que ella oiga. El audio de la persona se vuelve texto en el servidor y no se guarda en ningún lado.
const W = window, ctx = () => { const c = W.__studio936AudioCtx || (W.__studio936AudioCtx = new (W.AudioContext || W.webkitAudioContext)()); if (c.state !== 'running') c.resume(); return c; };
const RATE = 16000, MAX = 30, CALLA = 1.3, ESPERA = 7;
/** Decide cuándo terminó de hablar, con el nivel de cada instante. Aparte para poderlo probar. */
export function turno() {
  const reciente = []; let habla = 0, calla = 0, total = 0; // el ruido del cuarto es lo más bajo que se oyó en los últimos tres segundos: entre sílaba y sílaba siempre se asoma
  return (nivel, dt) => { total += dt; reciente.push(nivel); if (reciente.length * dt > 3) reciente.shift(); const sube = nivel > Math.max(.012, Math.min(...reciente) * 3); if (sube) { habla += dt; calla = 0; } else if (habla > .18) calla += dt; else habla = Math.max(0, habla - dt * .5); return total >= MAX || (habla > .18 && calla >= CALLA) ? 'listo' : habla <= .18 && total >= ESPERA ? 'nada' : ''; };
}
export function wav(x) { const b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b), t = (i, s) => [...s].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0))); t(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, x.length * 2, true); for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); return b; }
async function plano(blob) { const c = ctx(), b = await c.decodeAudioData(await blob.arrayBuffer()), n = Math.min(Math.ceil(b.duration * RATE), RATE * 39), o = new OfflineAudioContext(1, n, RATE), s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0); }

/** Abre el micrófono. Graba con js/grabar.js, el mismo de los canales: así no depende de que cada navegador sepa comprimir. nivel(0..1) en cada cuadro; fin(audio) con el WAV, o fin(null) si nadie habló. Devuelve { listo, deja }. Lanza 'permiso' si no hay micrófono. */
export async function oye({ nivel, fin, falla }) {
  const c = ctx(); let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { throw new Error('permiso'); }
  const suelta = () => s.getTracks().forEach((t) => t.stop()); let rec; try { rec = await W.Studio936Grabar.start(c, s); } catch { suelta(); throw new Error('permiso'); }
  const pasa = c.createMediaStreamSource(s), an = c.createAnalyser(), x = new Float32Array(1024), T = turno(); let t0 = performance.now(), va = true; an.fftSize = 1024; pasa.connect(an);
  const cierra = async (si) => { if (!va) return; va = false; clearInterval(id); pasa.disconnect(); let cinta; try { cinta = await rec.end(); } catch { suelta(); if (si) falla(); return; } suelta(); if (!si) return; let a; try { a = wav(await plano(W.Studio936Grabar.wav(cinta, 0, cinta.dur))); } catch { falla(); return; } fin(a); };
  const id = setInterval(() => { an.getFloatTimeDomainData(x); let q = 0; for (const v of x) q += v * v; const r = Math.sqrt(q / x.length), h = performance.now(), d = T(r, (h - t0) / 1000); t0 = h; nivel(Math.min(1, r * 7)); if (d) { cierra(d === 'listo'); if (d === 'nada') fin(null); } }, 50);
  return { listo: () => cierra(true), deja: () => cierra(false) };
}

// ── Su voz ──
let boca = null; export const calla = () => { const b = boca; boca = null; b?.(); };
/** Lo dice. modo: con qué sonó ('suya', 'equipo' o '' si no se pudo). fin: cuando termina o la callan. */
export async function di(texto, en, voz, fin) {
  calla(); let vivo = true; const acaba = () => { if (!vivo) return; vivo = false; if (boca === corta) boca = null; para(); fin(); }; let para = () => {}; const corta = acaba; boca = corta; const c = ctx();
  try { const a = await W.Studio936IA.voice(texto, en ? 'en' : 'es', voz); if (!vivo) return ''; const b = await c.decodeAudioData(a); if (!vivo) return ''; const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.onended = acaba; para = () => { s.onended = null; try { s.stop(); } catch { /* ya terminó */ } }; s.start(); return 'suya'; } catch { if (!vivo) return ''; }
  const S = W.speechSynthesis, v = S?.getVoices().filter((x) => x.lang.toLowerCase().startsWith(en ? 'en' : 'es')); if (!v?.length) { acaba(); return ''; }
  const u = new SpeechSynthesisUtterance(texto); u.voice = v.find((x) => /419|MX|CO|US/.test(x.lang)) || v[0]; u.lang = u.voice.lang; u.onend = u.onerror = acaba; para = () => { u.onend = u.onerror = null; S.cancel(); }; S.cancel(); S.speak(u); return 'equipo';
}
