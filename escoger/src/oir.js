// Oír antes de escoger: una frase corta con el instrumento, o la banda del estudio tocando el estilo. Suena por fuera de la canción y no cambia nada.
import { phrase, barsFor } from './catalogo.mjs';
import * as B from '../../libreria/src/banda.mjs';
const w = window, wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000)); let now = null;
export function hush() { const n = now; now = null; if (!n) return; clearInterval(n.clock); clearTimeout(n.last); try { n.out.gain.setTargetAtTime(0, n.c.currentTime, .03); setTimeout(() => n.out.disconnect(), 500); } catch (_) {} n.tell(null); }
// tell(id, 'carga' | 'suena') mientras dura; tell(null) al terminar; fail(texto) si no se pudo.
// own: el estilo con los acordes de una plantilla { chords: [un compás: [acorde, otro a la mitad]], full: desde qué compás va completo, bpm, solo: sin acordes, solo batería y percusión }.
export async function hear(kind, id, tell, fail, own) {
  const was = now?.id; hush(); if (was === id) return; const c = w.__studio936AudioCtx; if (!c) return fail('Este navegador no deja sonar todavía. Toca la pantalla y prueba otra vez.');
  c.resume(); const out = c.createGain(), me = now = { id, c, out, tell }; out.gain.value = .9; out.connect(w.__studio936MasterBus || c.destination); tell(id, 'carga'); const alive = () => now === me;
  const end = (s) => { me.last = setTimeout(() => alive() && hush(), s * 1000); };
  try {
    // Una frase de la canción: own = [{ inst, notes: [{ at, dur, midi, v }], beat: lo que dura una negra, vol }]. Así se oye un papel antes de dárselo a un instrumento.
    if (kind === 'frase') {
      const E = w.Studio936SampleEngine, real = await Promise.all(own.map((x) => E.load(c, x.inst).catch(() => false))); if (!alive()) return; tell(id, 'suena'); const t = c.currentTime + .06; let last = 0;
      own.forEach((x, i) => { const g = c.createGain(); g.gain.value = x.vol; g.connect(out); x.notes.forEach((n) => { const at = n.at * x.beat + (n.off || 0), dur = n.dur * x.beat; last = Math.max(last, at + dur); if (!real[i] || !E.playSampledNote(c, g, x.inst, n.midi, dur, n.v, t + at)) w.Studio936AppBridge.playNoteTo(g, x.inst, n.midi, dur, t + at, n.v * .45); }); }); return end(last + .5);
    }
    if (kind === 'instrumento') {
      const E = w.Studio936SampleEngine, real = await E.load(c, id), l = phrase(id); if (!alive()) return; tell(id, 'suena'); const t = c.currentTime + .06;
      l.forEach((n) => { if (!real || !E.playSampledNote(c, out, id, n.midi, n.dur, n.vel, t + n.at)) w.Studio936AppBridge.playNoteTo(out, id, n.midi, n.dur, t + n.at, n.vel * .4); }); return end(Math.max(...l.map((n) => n.at + n.dur)) + .7);
    }
    const O = w.Studio936Orquesta, R = w.Studio936Ritmos, cast = O.castFor(id, 'drums'), bpm = own?.bpm || B.bpmFor(id), chords = own?.chords || B.loop({ pc: 9, minor: true }, 0).map((x) => [x]), bars = own ? chords.length : barsFor(id, bpm), six = 15 / bpm, band = B.group(c, out), b = { style: id, force: id === 'cumbia' ? 2 : 1, cast, mem: {}, act: null };
    await Promise.race([Promise.all([B.tune(c, Object.values(cast)), B.kits(c, id, R)]), wait(12)]); if (!alive()) return; await Promise.race([w.Studio936Bateria.loadKit(c, 'studio').catch(() => {}), wait(3)]); if (!alive()) return; tell(id, 'suena');
    // Se programa poco antes de que suene, para poder parar en cualquier momento.
    let n = 0; const t = c.currentTime + .1, P = w.Studio936Compas?.de(id).pasos || 16, total = bars * P, run = () => { while (n < total && t + n * six < c.currentTime + .25) { const s = n % P, bar = Math.floor(n / P), c1 = chords[bar % chords.length], two = c1[1] && s > 7, after = chords[(bar + 1) % chords.length][0]; if (own) b.force = bar >= own.full ? 2 : 1; const all = B.play(b, bar, s, { chord: two ? c1[1] : c1[0], next: c1[1] && !two ? c1[1] : after, left: (c1[1] && !two ? 8 : P) - s, since: two ? s - 8 : s }, O, R); band.play(id, own?.solo ? all.filter((e) => e.lane) : all, s, t + n * six, six, {}, bpm); n++; } if (n >= total) { clearInterval(me.clock); end(1.3); } }; run(); me.clock = setInterval(run, 60);
  } catch (_) { if (alive()) { hush(); fail('No pude traer ese sonido. Revisa el internet y prueba otra vez.'); } }
}
