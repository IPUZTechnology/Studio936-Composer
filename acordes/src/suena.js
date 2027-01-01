// Suena con los instrumentos grabados del estudio (js/guitarras-reales.js), por el mismo camino de la canción.
import { INST } from './musica.js';
const G = () => window.Studio936Guitarras; let T = [], S = [], vez = 0;
const abre = () => { const C = window.__studio936AudioCtx; if (C.state !== 'running') C.resume().catch(() => {}); return C; };
export const prepara = (inst) => Promise.resolve(G().load(abre(), INST[inst].voz)).catch(() => {});
// Calla de verdad: lo que suena, lo que falta por sonar y lo que todavía se estaba cargando.
export function calla() { vez++; T.forEach(clearTimeout); T = []; const t = window.__studio936AudioCtx.currentTime; S.forEach((n) => n?.stop?.(t)); S = []; }
// notas: [midi, segundos hasta que entra, fuerza]. Avisa cuando suena cada una, para mover la cuerda o la tecla.
export async function toca(inst, notas, avisa, dur = 2.6, fin) {
  const mia = vez, I = INST[inst]; await prepara(inst); if (mia !== vez) return; const C = abre(), out = window.__studio936MasterBus || C.destination, t0 = C.currentTime + .03;
  if (!G().ready(I.voz)) return fin && fin(); // sin internet y sin guardar: no suena, pero la pantalla sigue
  if (S.length > 120) S = S.slice(-60);
  notas.forEach(([midi, at, vel = 1, largo = dur], i) => { S.push(G().play(C, out, I.voz, { midi, vel: I.fuerza * vel, dur: largo, when: t0 + at, roomOut: out })); if (avisa) T.push(setTimeout(() => avisa(i, midi), (at + .03) * 1000)); });
  if (fin) T.push(setTimeout(fin, (notas.at(-1)[1] + (notas.at(-1)[3] || dur)) * 1000));
}
