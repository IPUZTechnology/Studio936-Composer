// Oír antes de escoger: una frase corta con el instrumento, o la banda del estudio tocando el estilo. Suena por fuera de la canción y no cambia nada.
import { phrase, barsFor } from './catalogo.mjs';
import * as B from '../../libreria/src/banda.mjs';
const w = window, wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000)); let now = null;
export function hush() { const n = now; now = null; if (!n) return; clearInterval(n.clock); clearTimeout(n.last); try { n.out.gain.setTargetAtTime(0, n.c.currentTime, .03); setTimeout(() => n.out.disconnect(), 500); } catch (_) {} n.tell(null); }
// tell(id, 'carga' | 'suena') mientras dura; tell(null) al terminar; fail(texto) si no se pudo.
export async function hear(kind, id, tell, fail) {
  const was = now?.id; hush(); if (was === id) return; const c = w.__studio936AudioCtx; if (!c) return fail('Este navegador no deja sonar todavía. Toca la pantalla y prueba otra vez.');
  c.resume(); const out = c.createGain(), me = now = { id, c, out, tell }; out.gain.value = .9; out.connect(w.__studio936MasterBus || c.destination); tell(id, 'carga'); const alive = () => now === me;
  const end = (s) => { me.last = setTimeout(() => alive() && hush(), s * 1000); };
  try {
    if (kind === 'instrumento') {
      const E = w.Studio936SampleEngine, real = await E.load(c, id), l = phrase(id); if (!alive()) return; tell(id, 'suena'); const t = c.currentTime + .06;
      l.forEach((n) => { if (!real || !E.playSampledNote(c, out, id, n.midi, n.dur, n.vel, t + n.at)) w.Studio936AppBridge.playNoteTo(out, id, n.midi, n.dur, t + n.at, n.vel * .4); }); return end(Math.max(...l.map((n) => n.at + n.dur)) + .7);
    }
    const O = w.Studio936Orquesta, R = w.Studio936Ritmos, cast = O.castFor(id, 'drums'), bpm = B.bpmFor(id), bars = barsFor(id, bpm), six = 15 / bpm, chords = B.loop({ pc: 9, minor: true }, 0), band = B.group(c, out), b = { style: id, force: id === 'cumbia' ? 2 : 1, cast, mem: {}, act: null };
    await Promise.race([Promise.all([B.tune(c, Object.values(cast)), B.kits(c, id, R)]), wait(12)]); if (!alive()) return; await Promise.race([w.Studio936Bateria.loadKit(c, 'studio').catch(() => {}), wait(3)]); if (!alive()) return; tell(id, 'suena');
    // Se programa poco antes de que suene, para poder parar en cualquier momento.
    let n = 0; const t = c.currentTime + .1, total = bars * 16, run = () => { while (n < total && t + n * six < c.currentTime + .25) { const s = n % 16, bar = Math.floor(n / 16); band.play(id, B.play(b, bar, s, { chord: chords[bar % 4], next: chords[(bar + 1) % 4], left: 16 - s, since: s }, O, R), s, t + n * six, six, {}, bpm); n++; } if (n >= total) { clearInterval(me.clock); end(1.3); } }; run(); me.clock = setInterval(run, 60);
  } catch (_) { if (alive()) { hush(); fail('No pude traer ese sonido. Revisa el internet y prueba otra vez.'); } }
}
