// La lira de Calíope: cuerdas pulsadas hechas con cuentas (Karplus-Strong), sin grabaciones de nadie.
// Con ellas se comparan los acordes, la melodía y la velocidad de «como estaba» y «como queda».
let C, out;
const cuerdas = {};
function abre() {
  if (!C) {
    C = window.__studio936AudioCtx || new (window.AudioContext || window.webkitAudioContext)(); out = C.createGain(); out.gain.value = .55;
    const lim = C.createDynamicsCompressor(), sala = C.createConvolver(), moja = C.createGain(), n = Math.round(C.sampleRate * 2.2), b = C.createBuffer(2, n, C.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += .35 * ((Math.random() * 2 - 1) - y); d[i] = y * (1 - i / n) ** 3; } }
    sala.buffer = b; moja.gain.value = .32; out.connect(lim); out.connect(sala); sala.connect(moja); moja.connect(lim); lim.connect(C.destination);
  }
  if (C.state === 'suspended') C.resume();
  return C;
}
function cuerda(midi) {
  if (cuerdas[midi]) return cuerdas[midi];
  const r = C.sampleRate, f = 440 * 2 ** ((midi - 69) / 12), n = Math.round(r * 2.8), b = C.createBuffer(1, n, r), d = b.getChannelData(0), per = r / f - .5, p = Math.floor(per), fr = per - p, line = new Float32Array(p + 2);
  let y = 0; for (let i = 0; i < line.length; i++) { y += .5 * ((Math.random() * 2 - 1) - y); line[i] = y; }
  // El retardo no es entero: se interpola, para que las notas agudas queden afinadas.
  const L = line.length, at = (k) => line[((k % L) + L) % L]; let prev = 0, top = 0;
  for (let i = 0; i < n; i++) { const x = at(i - p) * (1 - fr) + at(i - p - 1) * fr, v = .9975 * .5 * (x + prev); prev = x; line[i % L] = v; d[i] = v; top = Math.max(top, Math.abs(v)); }
  for (let i = 0; i < n; i++) d[i] *= Math.min(1, i / 60, (n - i) / 9000) / top;
  return (cuerdas[midi] = b);
}
function pulsa(midi, t, vol, pan = 0) { const s = C.createBufferSource(), g = C.createGain(), q = C.createStereoPanner(); s.buffer = cuerda(midi); g.gain.value = vol; q.pan.value = pan; s.connect(g); g.connect(q); q.connect(out); s.start(t); return s; }
export const toque = (notas, paso = .055, vol = .3) => { abre(); const t = C.currentTime + .02; notas.forEach((m, i) => pulsa(m, t + i * paso, vol)); };

// Toca unos compases ({ bpm, tiempos, acordes: [{ b, midis }], notas: [{ b, midi }] }) y avisa en qué nota va. Devuelve cómo callarlo.
export function toca({ bpm, tiempos, acordes, notas }, nota, fin) {
  abre(); const b = 60 / bpm, t0 = C.currentTime + .12, S = [], T = [], luego = (f, t) => T.push(setTimeout(f, (t0 - C.currentTime + t * b) * 1000));
  acordes.forEach((a, k) => { const m = [...a.midis].sort((x, y) => x - y), z = acordes[k + 1]?.b ?? tiempos; for (let h = a.b; h < z; h += 2) m.forEach((n, i) => { if (h === a.b || i) S.push(pulsa(n, t0 + h * b + i * .045, .2 * (h === a.b ? 1 : .6), Math.max(-1, Math.min(1, (i - 2) * .16)))); }); });
  notas.forEach((n, i) => { S.push(pulsa(n.midi, t0 + n.b * b, .42)); luego(() => nota(i), n.b); }); luego(fin, tiempos);
  return () => { T.forEach(clearTimeout); S.forEach((s) => { try { s.stop(C.currentTime + .03); } catch { /* ya había terminado */ } }); };
}
