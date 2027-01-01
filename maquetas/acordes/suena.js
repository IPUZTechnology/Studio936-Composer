// Suena con los instrumentos grabados del estudio (js/guitarras-reales.js), no con un tono de prueba.
import { INST } from './musica.js';
let C, out; const T = [];
function abre() { if (!C) { C = new AudioContext(); out = C.createDynamicsCompressor(); out.connect(C.destination); } if (C.state === 'suspended') C.resume(); return C; }
export function prepara(inst) { abre(); return window.Studio936Guitarras.load(C, INST[inst].voz).catch(() => {}); }
export function calla() { T.splice(0).forEach(clearTimeout); }
// notas: [midi, segundos hasta que entra, fuerza]. Avisa cuando suena cada una, para mover la cuerda o la tecla.
export async function toca(inst, notas, avisa, dur = 2.6) {
  await prepara(inst); const G = window.Studio936Guitarras, t0 = C.currentTime + .03, I = INST[inst];
  notas.forEach(([midi, at, vel = 1], i) => { G.play(C, out, I.voz, { midi, vel: I.fuerza * vel, dur, when: t0 + at, roomOut: out }); if (avisa) T.push(setTimeout(() => avisa(i, midi), (at + .03) * 1000)); });
}
