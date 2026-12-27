// Instrumentos electrónicos y de acompañamiento fabricados en el navegador (sin grabaciones ni descargas).
// Los usan la orquesta del Chart (js/orquesta.js), el selector de instrumentos, el teclado MIDI y la melodía.
(function () {
  'use strict';
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // w onda, n voces, spread desafinación (centésimas), wide estéreo, f filtro [inicio, pico, sostenido], fa/fd subida y caída del filtro,
  // a/d/s/r volumen, sub octava abajo, rev/eco efectos, g nivel, hp quita graves, vib vibrato.
  const V = {
    bajoSub: { w: 'triangle', f: [500, 900, 420], fd: .08, a: .004, d: .3, s: .8, r: .05, sub: .5, g: .62 },
    bajoAcido: { w: 'sawtooth', q: 11, f: [140, 1700, 210], fd: .09, a: .003, d: .14, s: .5, r: .035, sub: .5, g: .4 },
    bajoReese: { w: 'sawtooth', n: 3, spread: 22, f: [380, 900, 620], fd: .5, a: .012, d: .4, s: .9, r: .07, sub: .7, g: .3 },
    bajoWobble: { w: 'sawtooth', n: 3, spread: 14, q: 7, f: [300, 700, 700], fd: .3, a: .008, d: .3, s: 1, r: .06, sub: .8, g: .3, wob: 1 },
    sinteAncho: { w: 'sawtooth', n: 5, spread: 24, wide: .85, q: .8, f: [1400, 7600, 3900], fd: .22, a: .008, d: .2, s: .75, r: .12, rev: .35, eco: .2, g: .3, hp: 140 },
    pluck: { w: 'square', n: 2, spread: 8, wide: .4, q: 4, f: [420, 3600, 480], fd: .06, a: .002, d: .11, s: .1, r: .08, rev: .3, eco: .42, g: .75 },
    stab: { w: 'sawtooth', n: 3, spread: 15, wide: .6, q: 2.4, f: [600, 4200, 620], fd: .09, a: .003, d: .14, s: .25, r: .07, rev: .4, g: .6, hp: 180 },
    colchon: { w: 'sawtooth', n: 3, spread: 17, wide: .9, q: .7, f: [450, 1900, 1500], fa: 1.1, fd: .9, a: .35, d: 1, s: .9, r: .45, rev: .5, g: .3, hp: 170 },
    cuerdas: { w: 'sawtooth', n: 4, spread: 13, wide: .8, q: .5, f: [900, 3000, 2500], fa: .35, fd: .6, a: .17, d: .6, s: .9, r: .28, rev: .45, g: .3, hp: 190, vib: 7 },
    metales: { w: 'sawtooth', n: 3, spread: 9, wide: .5, q: .9, f: [500, 4300, 2500], fa: .045, fd: .16, a: .022, d: .16, s: .75, r: .07, rev: .3, g: .42, hp: 170, vib: 5 },
    acordeon: { w: 'square', n: 3, spread: 11, wide: .3, q: .6, f: [2400, 3300, 3000], fd: .2, a: .03, d: .2, s: .92, r: .06, rev: .16, g: .3, hp: 230 },
    organo: { organ: 1, a: .006, r: .05, rev: .2, g: .4 },
    rhodes: { fm: 1, a: .003, r: .16, rev: .24, g: .75 }
  };
  const fx = new WeakMap();
  let noise = null;
  function room(ctx, out) {
    let r = fx.get(ctx); if (r) return r;
    const len = Math.floor(ctx.sampleRate * 1.9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += .55 * ((Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) - lp); d[i] = lp * .5; } }
    const rev = ctx.createConvolver(), eco = ctx.createDelay(1.5), back = ctx.createGain(), hp = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(); rev.buffer = ir; rev.connect(out);
    eco.delayTime.value = .36; back.gain.value = .38; hp.type = 'highpass'; hp.frequency.value = 480; pan.pan.value = .35; eco.connect(hp); hp.connect(back); back.connect(eco); hp.connect(pan); pan.connect(out);
    fx.set(ctx, r = { rev, eco }); return r;
  }
  // El eco cae a tiempo con la canción (tres semicorcheas).
  function tempo(ctx, bpm) { const r = fx.get(ctx); if (r && bpm && r.bpm !== bpm) { r.bpm = bpm; r.eco.delayTime.setTargetAtTime(Math.min(1.4, 45 / bpm), ctx.currentTime, .05); } }

  // Para que todos queden a la altura de los instrumentos grabados (medido con pruebas de nivel).
  const EVEN = { bajoSub: .42, bajoAcido: .66, bajoReese: .55, bajoWobble: .45, rhodes: .34, acordeon: .66, pluck: .75, stab: .72, metales: .85, cuerdas: 1.2 };
  // o: { midi, dur, vel (0 a 1), volume, when, roomOut, bpm }
  function play(ctx, dest, id, o) {
    const p = V[id]; if (!p) return null;
    const t = Math.max(o.when || 0, ctx.currentTime), dur = Math.max(.04, o.dur), v = Math.max(.05, Math.min(1, o.vel)), f = hz(o.midi), g = p.g * (EVEN[id] || 1) * (o.volume == null ? v : o.volume), end = t + dur, off = end + p.r * 6, src = [], env = ctx.createGain();
    const osc = (type, freq, cents, to) => { const s = ctx.createOscillator(); s.type = type; s.frequency.value = freq; if (cents) s.detune.value = cents; if (to) s.connect(to); src.push(s); return s; }, gain = (x, to) => { const k = ctx.createGain(); k.gain.value = x; if (to) k.connect(to); return k; };
    if (p.fm) {
      // Barra que vibra y campanita del martillo: abre al tocar fuerte.
      const body = osc('sine', f, 0, gain(.8, env)), m = osc('sine', f), mg = gain(0, body.frequency), bell = osc('sine', f, 0, gain(.3, env)), b = osc('sine', f * 14), bg = gain(0, bell.frequency); m.connect(mg); b.connect(bg);
      mg.gain.setValueAtTime(f * (.35 + 1.9 * v * v), t); mg.gain.exponentialRampToValueAtTime(f * .1, t + 1.4); bg.gain.setValueAtTime(f * v * Math.min(1, 700 / f), t); bg.gain.exponentialRampToValueAtTime(.01, t + .28);
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g, t + p.a); env.gain.setTargetAtTime(0, t + p.a, Math.max(.35, 1.7 - (o.midi - 40) * .02));
    } else if (p.organ) {
      [[.5, .5], [1, 1], [1.5, .28], [2, .5], [3, .22], [4, .14]].forEach(([h, a]) => osc('sine', f * h, 0, gain(a * .42, env))); const l = osc('sine', 5.8); l.connect(gain(g * .12, env.gain));
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g, t + p.a);
    } else {
      const lp = ctx.createBiquadFilter(), n = p.n || 1, open = .55 + .6 * v, F = p.f.map((x) => Math.min(16000, Math.max(x * open, f * 1.1))); let out = lp; lp.type = 'lowpass'; lp.Q.value = p.q || .8;
      lp.frequency.setValueAtTime(F[0], t); lp.frequency.exponentialRampToValueAtTime(F[1], t + (p.fa || .006)); lp.frequency.setTargetAtTime(F[2], t + (p.fa || .006), p.fd);
      if (p.wob) { const l = osc('sine', (o.bpm || 100) / 60 * (dur > 60 / (o.bpm || 100) * .8 ? 2 : 3)); l.connect(gain(F[1] * .75, lp.frequency)); }
      if (p.hp) { const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = p.hp; lp.connect(h); out = h; } out.connect(env);
      const main = []; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; let to = gain(1 / Math.sqrt(n), lp); if (p.wide && u) { const q = ctx.createStereoPanner(); q.pan.value = u * p.wide; q.connect(to); to = q; } main.push(osc(p.w, f, u * p.spread + (n > 1 ? Math.random() * 4 - 2 : 0), to)); }
      if (p.sub) osc('sine', f, 0, gain(p.sub, env));
      if (p.vib) { const l = osc('sine', 5.2), k = gain(0); k.gain.setValueAtTime(0, t + .15); k.gain.linearRampToValueAtTime(p.vib, t + .6); l.connect(k); main.forEach((s) => k.connect(s.detune)); }
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g, t + p.a); env.gain.setTargetAtTime(g * p.s, t + p.a, p.d);
    }
    // Se suelta la nota desde donde esté su volumen.
    if (env.gain.cancelAndHoldAtTime) env.gain.cancelAndHoldAtTime(end); env.gain.setTargetAtTime(0, end, p.r);
    env.connect(dest); if (o.roomOut) { const r = room(ctx, o.roomOut); tempo(ctx, o.bpm); if (p.rev) { const k = gain(p.rev, r.rev); env.connect(k); } if (p.eco) { const k = gain(p.eco, r.eco); env.connect(k); } }
    src.forEach((s) => { s.start(t); s.stop(off); }); src[0].onended = () => { try { env.disconnect(); } catch (_) {} };
    return { env, stop(at) { try { env.gain.cancelScheduledValues(at); env.gain.setTargetAtTime(0, at, .03); src.forEach((s) => s.stop(at + .3)); } catch (_) {} } };
  }

  // Batería electrónica. lane: las mismas piezas del editor de batería.
  function drum(ctx, dest, lane, o) {
    const t = Math.max(o.when || 0, ctx.currentTime), v = Math.max(.05, Math.min(1, o.vel == null ? .8 : o.vel)) * (o.volume == null ? 1 : o.volume), out = ctx.createGain(); out.connect(dest); let last = null;
    if (!noise || noise.sampleRate !== ctx.sampleRate) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const amp = (g, dec, at) => { const e = ctx.createGain(); e.gain.setValueAtTime(0, t + (at || 0)); e.gain.linearRampToValueAtTime(g * v, t + (at || 0) + .001); e.gain.setTargetAtTime(0, t + (at || 0) + .002, dec); e.connect(out); return e; };
    const tone = (type, a, b, fall, g, dec) => { const s = ctx.createOscillator(); s.type = type; s.frequency.setValueAtTime(a, t); s.frequency.exponentialRampToValueAtTime(b, t + fall); s.connect(amp(g, dec)); s.start(t); s.stop(t + dec * 8); last = s; };
    const hiss = (type, f, q, g, dec, at) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(amp(g, dec, at)); s.start(t + (at || 0), Math.random() * .3); s.stop(t + (at || 0) + Math.min(.65, dec * 8)); last = s; };
    if (lane === 'kick') { tone('sine', 210, 47, .085, .95, .085); hiss('highpass', 2500, .7, .16, .004); }
    else if (lane === 'snare') { [0, .01, .02].forEach((x) => hiss('bandpass', 1600, 1.1, .5, .007, x)); hiss('bandpass', 1500, .8, .62, .065, .028); tone('triangle', 230, 170, .04, .24, .045); hiss('highpass', 4500, .7, .16, .05); }
    else if (lane === 'clap') { [0, .011, .022].forEach((x) => hiss('bandpass', 1500, 1.2, .6, .008, x)); hiss('bandpass', 1400, .9, .6, .07, .03); }
    else if (lane === 'hatClosed') hiss('highpass', 9000, .8, .24, .016);
    else if (lane === 'hatOpen') hiss('highpass', 7800, .8, .24, .085);
    else if (/^tom/.test(lane)) { const f = lane === 'tomHigh' ? 210 : lane === 'tomMid' ? 160 : 115; tone('sine', f * 1.5, f, .06, .6, .11); }
    else if (lane === 'crash') hiss('highpass', 4200, .5, .3, .09);
    else if (lane === 'ride') { hiss('highpass', 8200, .7, .15, .07); tone('square', 820, 815, .05, .025, .06); }
    else { tone('square', 860, 780, .03, .1, .025); hiss('bandpass', 3000, 1.4, .2, .018); }
    if (last) last.onended = () => { try { out.disconnect(); } catch (_) {} };
    return { stop(at) { out.gain.setTargetAtTime(0, at, .02); } };
  }
  window.Studio936Sintes = { has: (id) => !!V[id], play, drum, ids: Object.keys(V) };
})();
