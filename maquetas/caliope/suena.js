// La lira de Calíope: cuerdas pulsadas hechas con cuentas (Karplus-Strong), sin grabaciones de nadie.
// Con ellas se comparan de verdad los acordes, la melodía y la velocidad de «como estaba» y «como queda».
let C, out;
const cuerdas = {};
function abre() {
  if (!C) {
    C = new AudioContext(); out = C.createGain(); out.gain.value = .55;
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

const AC = { Am7: [45, 52, 60, 64, 67], D7: [38, 50, 57, 60, 66], Gmaj7: [43, 50, 59, 62, 66], Cmaj7: [48, 55, 59, 64, 67], Bm7: [47, 54, 57, 62, 66], Em7: [40, 52, 59, 62, 67] };
// [tiempo en que entra, nota]. Es el Coro de la canción inventada de las fotos: cuatro compases de cuatro.
const MEL = [[0, 72], [1, 74], [2, 76], [4, 74], [5.5, 72], [8, 71], [10, 74], [12, 74]];
export const VIEJO = ['Am7', 'D7', 'Gmaj7', 'Gmaj7'], NUEVO = ['Cmaj7', 'D7', 'Bm7', 'Em7'];
// Toca los cuatro compases y avisa en qué nota va. Devuelve cómo callarlo.
export function toca({ acordes = VIEJO, sube = 0, bpm = 95, fondo = .2, canto = .42 }, nota, fin) {
  abre(); const b = 60 / bpm, t0 = C.currentTime + .12, S = [], T = [];
  acordes.forEach((a, k) => [0, 2].forEach((h) => AC[a].forEach((m, i) => { if (!h || i) S.push(pulsa(m, t0 + (k * 4 + h) * b + i * .045, fondo * (h ? .6 : 1), (i - 2) * .16)); })));
  MEL.forEach(([p, m], i) => { S.push(pulsa(m + (i === 7 ? sube : 0), t0 + p * b, canto)); T.push(setTimeout(() => nota(i), (t0 - C.currentTime + p * b) * 1000)); });
  T.push(setTimeout(fin, (t0 - C.currentTime + 16 * b) * 1000));
  return () => { T.forEach(clearTimeout); S.forEach((s) => { try { s.stop(C.currentTime + .03); } catch { /* ya había terminado */ } }); };
}
