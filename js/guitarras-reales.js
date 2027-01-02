// Guitarras, ukelele, piano, bajo, tres, tiple, acordeón y vientos grabados de verdad (js/guitarras/, dominio público). Las usan los acordes de la app y Cántalo.
// Cada nota tiene tres fuerzas; al repetir una nota se alterna la grabación para que no suene a máquina.
(function () {
  const BASE = new URL('guitarras/', document.currentScript.src).href, V = '?v=7', WIND = { gaita: .5, gaitaMacho: .3, millo: .6, sordina: .35, sordinaRecta: .3, trompeta: .3, saxo: .4, violin: .12, trombones: .2 }, LOUD = { acordeon: 1.2, gaita: 2, gaitaMacho: 1.9, millo: 1.9, sordina: 2.1, sordinaRecta: 1.9, trompeta: 2, saxo: 2, violin: 1.7, chelo: 1.6, cuerdas: 1.25, lead: 2.1, trombones: .9 }; // cuánto sube la nota al entrar, en semitonos
  // Piano y bajo: siempre la grabación más cercana (alternar cambiaría el timbre) y sin desafinar al azar.
  // Los que ya vibran en la grabación, por fuerza: a esos no se les suma otro vibrato.
  const REC_VIB = { trompeta: [1, 1, 0], saxo: [0, 1, 0], violin: [1, 1, 1] };
  const STEADY = { trompeta: 1, sordinaRecta: 1, saxo: 1, violin: 1, chelo: 1, cuerdas: 1, lead: 1, piano: 1, bajo: 1, contrabajo: 1, tuba: 1, acordeon: 1, tres: 1, tiple: 1, tipleSolo: 1, gaita: 1, gaitaMacho: 1, millo: 1, sordina: 1, trombones: 1 }, DAMP = { tiple: .035, tipleSolo: .05, piano: .11, bajo: .05, contrabajo: .07, tuba: .05, acordeon: .025, gaita: .03, gaitaMacho: .03, millo: .03, sordina: .05, sordinaRecta: .045, trompeta: .05, saxo: .05, violin: .07, chelo: .1, cuerdas: .16, lead: .05, trombones: .04 };
  const banks = {}, loads = {}, last = {}, rooms = new WeakMap(), rings = new WeakMap();
  const map = () => window.Studio936GuitarrasMapa || {};
  const has = (id) => !!map()[id];

  function decode(ctx, data) { return new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.then) p.then(ok, no); }); }
  async function layer(ctx, id, i) {
    const r = await fetch(BASE + id + '-' + (i + 1) + '.mp3' + V); if (!r.ok) throw new Error('No cargó la guitarra ' + id);
    const buf = await decode(ctx, await r.arrayBuffer()), x = buf.getChannelData(0), sr = buf.sampleRate;
    // Cada navegador corre el MP3 unos milisegundos: se busca dónde empieza de verdad cada nota.
    return { buf, notes: map()[id][i].map(([midi, at, dur, cents, gain]) => {
      let k = Math.max(0, Math.round((at - .06) * sr)); const end = Math.round((at + .12) * sr); while (k < end && Math.abs(x[k]) < .012) k++;
      const on = Math.max(0, k / sr - .002); return { midi, on, dur: at + dur - on, cents, gain };
    }) };
  }
  // Primero la fuerza media, para sonar pronto; las otras dos llegan enseguida.
  function load(ctx, id, all) {
    if (!loads[id]) {
      const b = banks[id] = [], one = map()[id].length === 1, mid = layer(ctx, id, one ? 0 : 1).then((l) => { b[1] = l; });
      const rest = mid.then(() => Promise.all((one ? [] : [0, 2].filter((i) => map()[id][i])).map((i) => layer(ctx, id, i).then((l) => { b[i] = l; }))));
      loads[id] = { mid, rest }; mid.catch(() => { delete loads[id]; delete banks[id]; }); rest.catch(() => {});
    }
    return all ? loads[id].rest : loads[id].mid;
  }
  const ready = (id) => !!(banks[id] && banks[id][1]);

  function pick(id, midi, vel) {
    const b = banks[id], want = vel < .42 ? 0 : vel < .78 ? 1 : 2, l = b[want] || b[1], one = map()[id].length === 1, d = (n) => Math.abs(n.midi - midi), min = Math.min(...l.notes.map(d));
    const near = l.notes.filter((n) => d(n) <= Math.max(min, Math.min(2, min + 2))).sort((p, q) => d(p) - d(q)), key = id + Math.round(midi);
    const n = (!STEADY[id] && near.find((q) => q !== last[key])) || near[0]; last[key] = n; return { l, n, one, vib: !!REC_VIB[id]?.[l === b[2] ? 2 : l === b[0] ? 0 : 1] };
  }
  function room(ctx, out) {
    let r = rooms.get(out); if (r) return r;
    const len = Math.floor(ctx.sampleRate * .9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += .45 * ((Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5) - lp); d[i] = lp * .5; } }
    r = ctx.createConvolver(); r.buffer = ir; r.connect(out); rooms.set(out, r); return r;
  }
  // Soplar: la nota llega desde un poco abajo y, si es larga, vibra.
  function breathe(ctx, src, rate, up, when, end, vib) {
    src.playbackRate.setValueAtTime(rate * Math.pow(2, -up / 12), when); src.playbackRate.setTargetAtTime(rate, when, .025); if (vib || end - when < .45) return;
    const lfo = ctx.createOscillator(), k = ctx.createGain(); lfo.frequency.value = 5.2; k.gain.setValueAtTime(0, when + .22); k.gain.linearRampToValueAtTime(rate * .011, when + .7); lfo.connect(k); k.connect(src.playbackRate); lfo.start(when); lfo.stop(end + .4);
  }
  // Toca una nota. o: { midi, cents, vel (0 a 1), dur, when, volume, roomOut }. Devuelve cómo apagarla, o null si no ha cargado.
  function play(ctx, dest, id, o) {
    if (!ready(id)) return null;
    // El tiple: la nota cae en uno de sus órdenes. El primero, de tres delgadas iguales, está grabado aparte (su nota más 100).
    const T = window.Studio936Tiple, tip = T && T.is(id) ? T.place(id, o.midi) : null; if (tip) o = { ...o, midi: tip.midi + (tip.thin ? 100 : 0) };
    const vel = Math.max(.05, Math.min(1, o.vel * (.96 + Math.random() * .08))), { l, n, one, vib } = pick(id, o.midi, vel), when = Math.max(o.when, ctx.currentTime), rate = Math.pow(2, (o.midi - n.midi + ((o.cents || 0) - n.cents + (STEADY[id] ? 0 : Math.random() * 4 - 2)) / 100) / 12);
    const src = ctx.createBufferSource(), env = ctx.createGain(), g = n.gain * (LOUD[id] || 1) * (o.volume == null ? 1.45 * (.22 + .78 * vel) : o.volume), end = when + Math.min(o.dur, n.dur / rate - .06), damp = DAMP[id] || .07;
    src.buffer = l.buf; src.playbackRate.value = rate; if (WIND[id]) breathe(ctx, src, rate, WIND[id], when, end, vib); env.gain.setValueAtTime(g, when); env.gain.setValueAtTime(g, Math.max(when, end)); env.gain.setTargetAtTime(0, Math.max(when, end), damp);
    // Con una sola fuerza grabada, tocar suave quita brillo.
    if (one) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.value = id === 'acordeon' ? 9000 + 7000 * vel : 1500 * Math.pow(9, vel); src.connect(lp); lp.connect(env); } else src.connect(env); env.connect(dest); if (o.roomOut && id !== 'bajo') { const s = ctx.createGain(); s.gain.value = .22; env.connect(s); s.connect(room(ctx, o.roomOut)); }
    src.start(when, n.on, n.dur); src.stop(Math.max(when, end) + damp * 6);
    // La misma cuerda no puede sonar dos veces: la nota nueva apaga la anterior igual.
    const key = id + Math.round(o.midi), prev = play.on[key]; if (prev && prev.ctx === ctx && prev.end > when && prev.when < when) { try { prev.env.gain.cancelScheduledValues(when); prev.env.gain.setTargetAtTime(0, when, .012); } catch (_) {} }
    play.on[key] = { ctx, env, when, end: end + damp * 4 };
    if (tip) { const all = rings.get(ctx) || {}; rings.set(ctx, all); let cut = end; T.pluck(all[id] = all[id] || [], { at: when, course: tip.course, cut(t) { if (t >= cut) return; cut = t; try { env.gain.cancelScheduledValues(t); env.gain.setTargetAtTime(0, t, .009); } catch (_) {} } }); }
    return { src, env, stop(t) { try { env.gain.cancelScheduledValues(t); env.gain.setTargetAtTime(0, t, .03); src.stop(t + .2); } catch (_) {} } };
  }
  play.on = {};
  window.Studio936Guitarras = { has, load, ready, play };
})();
