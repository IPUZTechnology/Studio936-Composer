// Cántalo — motor de sonido: instrumentos grabados, expresión de la voz y grabación.
(function (root) {
  'use strict';
  const PC = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 };
  // centro: nota cómoda del instrumento; lectura: octavas que sube la escritura en el pentagrama.
  const INST = {
    saxo: { nombre: 'Saxo', art: 'un saxo', color: '#ffd84d', centro: 62, sopla: true, lectura: 0, clave: 'sol', notas: 'Cs3 E3 G3 As3 Cs4 E4 G4 As4 Cs5 E5 Gs5' },
    violin: { nombre: 'Violín', art: 'un violín', color: '#ff7a90', centro: 73, sopla: true, lectura: 0, clave: 'sol', notas: 'G3 C4 E4 A4 C5 E5 A5 C6 E6' },
    electrica: { nombre: 'Guitarra eléctrica', art: 'una guitarra eléctrica', color: '#00ffcc', centro: 62, lectura: 12, clave: 'sol', real: 'electrica' },
    acustica: { nombre: 'Guitarra acústica', art: 'una guitarra acústica', color: '#ffae73', centro: 58, lectura: 12, clave: 'sol', real: 'acero' },
    espanola: { nombre: 'Guitarra española', art: 'una guitarra española', color: '#ff9f9f', centro: 58, lectura: 12, clave: 'sol', real: 'espanola' },
    bajo: { nombre: 'Bajo', art: 'un bajo', color: '#e27dff', centro: 38, lectura: 12, clave: 'fa', real: 'bajo' },
    piano: { nombre: 'Piano', art: 'un piano', color: '#f4f1e8', centro: 62, lectura: 0, clave: 'sol', real: 'piano' },
    bateria: { nombre: 'Batería', art: 'una batería', color: '#ff8a5c', kit: 'studio', centro: 38, golpes: { 36: 'Bombo', 38: 'Redoblante', 42: 'Platillo', 46: 'Platillo abierto', 45: 'Tom', 39: 'Palmas', 49: 'Crash' }, lectura: 0, clave: 'percusion' },
    bateriaRock: { nombre: 'Batería rock', art: 'una batería de rock', color: '#ff6b6b', kit: 'rock', centro: 38, golpes: { 36: 'Bombo', 38: 'Redoblante', 42: 'Platillo', 46: 'Platillo abierto', 45: 'Tom', 39: 'Palmas', 49: 'Crash' }, lectura: 0, clave: 'percusion' },
    // Sin grabaciones: estos los fabrica la app. Son el sintetizador del teclado MIDI.
    rhodes: { nombre: 'Rhodes', art: 'un Rhodes', color: '#7ab8ff', centro: 62, sinte: true, lectura: 0, clave: 'sol' },
    sinte: { nombre: 'Sintetizador', art: 'un sintetizador', color: '#ff5fd2', centro: 65, sinte: true, sopla: true, lectura: 0, clave: 'sol' },
    colchon: { nombre: 'Colchón', art: 'un colchón de fondo', color: '#b9f27c', centro: 62, sinte: true, sopla: true, lectura: 0, clave: 'sol' }
  };
  let ctx, master, wet, analyser;
  const banks = {}, chans = {};
  let alive = [];

  function context() {
    if (ctx) return ctx;
    ctx = new (root.AudioContext || root.webkitAudioContext)({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.004;
    master = ctx.createGain(); master.gain.value = 0.9;
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    master.connect(comp); 
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.08;
    comp.connect(lim); lim.connect(analyser); analyser.connect(ctx.destination);
    // Sala pequeña, para que el instrumento no suene pegado al oído.
    const n = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * 0.5; }
    const rev = ctx.createConvolver(); rev.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.2; wet.connect(rev); rev.connect(master);
    return ctx;
  }

  function load(id) {
    if (banks[id]) return banks[id];
    context();
    if (INST[id].sinte) return (banks[id] = Promise.resolve([]));
    // Si la batería grabada no carga, quedan los golpes fabricados.
    if (INST[id].golpes) return (banks[id] = root.Studio936Bateria.loadKit(ctx, INST[id].kit).then(() => []).catch(() => { delete banks[id]; return []; }));
    if (INST[id].real) return (banks[id] = root.Studio936Guitarras.load(ctx, INST[id].real, true).then(() => []).catch((e) => { delete banks[id]; throw e; }));
    banks[id] = Promise.all(INST[id].notas.split(' ').map(async (nm) => {
      const r = await fetch('sonidos/' + id + '-' + nm + '.mp3');
      if (!r.ok) throw new Error('No cargó el sonido ' + nm);
      const data = await r.arrayBuffer();
      const buf = await new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.then) p.then(ok, no); });
      const x = buf.getChannelData(0); let pk = 0, s = 0, on = 0;
      for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]));
      while (on < x.length && Math.abs(x[on]) < pk * 0.06) on++;
      const m = Math.min(x.length, on + ctx.sampleRate); for (let i = on; i < m; i++) s += x[i] * x[i];
      const [, l, o] = nm.match(/([A-G]s?)(\d)/);
      return { midi: PC[l] + 12 * (+o + 1), buf, on: on / buf.sampleRate, gain: Math.min(2.2, 0.16 / Math.sqrt(s / Math.max(1, m - on))) };
    })).catch((e) => { delete banks[id]; throw e; });
    return banks[id];
  }

  function channel(id) {
    context();
    if (!chans[id]) { const g = ctx.createGain(), w = ctx.createGain(); g.connect(master); g.connect(w); w.connect(wet); chans[id] = g; }
    return chans[id];
  }
  const setLevel = (id, v) => channel(id).gain.setTargetAtTime(v, context().currentTime, 0.015);

  // Sonidos fabricados. tone: brillo, ataque y movimiento, de 0 a 1.
  function synth(inst, chan, q, when, dur, live, tone) {
    const o = Object.assign({ brillo: .5, ataque: .2, mueve: .35 }, tone), f = 440 * Math.pow(2, (q.midi - 69 + (q.cents || 0) / 100) / 12), end = [], osc = (type, hz, cents) => { const n = ctx.createOscillator(); n.type = type; n.frequency.value = hz; n.detune.value = cents || 0; end.push(n); return n; }, gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const env = gain(0), out = gain(1), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1), lp = ctx.createBiquadFilter(), v = q.vel; let rel, pitch = [];
    lp.type = 'lowpass'; dur = Math.max(.05, dur);
    if (inst === 'rhodes') {
      // Barra que vibra (1:1) y campanita del martillo (14:1): el timbre abre al tocar fuerte.
      const a = osc('sine', f), m = osc('sine', f), mg = gain(0), b = osc('sine', f), t = osc('sine', f * 14), tg = gain(0), bg = gain(.35), ag = gain(.8);
      mg.gain.setValueAtTime(f * (.35 + 2.1 * v * v) * (.4 + 1.2 * o.brillo), when); mg.gain.exponentialRampToValueAtTime(f * .12, when + 1.4);
      tg.gain.setValueAtTime(f * 1.3 * v * o.brillo * Math.min(1, 700 / f), when); tg.gain.exponentialRampToValueAtTime(.01, when + .28);
      m.connect(mg); mg.connect(a.frequency); t.connect(tg); tg.connect(b.frequency); a.connect(ag); b.connect(bg); ag.connect(lp); bg.connect(lp);
      const g = .5 * (.25 + .75 * v), d = Math.max(.9, 4.6 - (q.midi - 40) * .055), at = .003 + o.ataque * .12;
      env.gain.setValueAtTime(0, when); env.gain.linearRampToValueAtTime(g, when + at); env.gain.setTargetAtTime(0, when + at, d / 2.6); lp.frequency.value = 5200; rel = .22;
      if (pan.pan) { const l = osc('sine', 4.6), lg = gain(o.mueve * .75); l.connect(lg); lg.connect(pan.pan); }
    } else {
      const pad = inst === 'colchon', g = (pad ? .24 : .33) * (.35 + .65 * v), at = pad ? .12 + o.ataque * 1.1 : .006 + o.ataque * .35; rel = pad ? .9 : .16;
      (pad ? [[-12, 1], [-5, 1], [5, 1], [12, 1]] : [[-7, 1], [7, 1]]).forEach(([c]) => pitch.push(osc('sawtooth', f, c))); pitch.push(osc(pad ? 'triangle' : 'square', f / 2)); pitch.forEach((n, i) => { const k = gain(i === pitch.length - 1 ? .5 : .7); n.connect(k); k.connect(lp); });
      const top = Math.min(14000, f * (pad ? 1.4 : 2) + (pad ? 2600 : 7500) * o.brillo * (.4 + .6 * v)); lp.Q.value = pad ? .6 : 2.4; lp.frequency.setValueAtTime(Math.min(top, f * 1.5 + 200), when); lp.frequency.linearRampToValueAtTime(top, when + at + .03); lp.frequency.setTargetAtTime(f * 1.6 + (top - f * 1.6) * .55, when + at + .03, pad ? 1.2 : .35);
      env.gain.setValueAtTime(0, when); env.gain.linearRampToValueAtTime(g, when + at); env.gain.setTargetAtTime(g * .78, when + at, .4);
      const l = osc('sine', pad ? .35 : 5.4), lg = gain(0); lg.gain.setValueAtTime(0, when + .12); lg.gain.linearRampToValueAtTime(o.mueve * (pad ? 16 : 26), when + .5); l.connect(lg); pitch.forEach((n) => lg.connect(n.detune));
      if (live > .02 && q.bend && dur > .12) { const b = ctx.createConstantSource && ctx.createConstantSource(); if (b) { b.offset.setValueCurveAtTime(Float32Array.from(q.bend, (x) => x * 100 * live), when, dur); pitch.forEach((n) => b.connect(n.detune)); end.push(b); } }
      if (live > .02 && q.force && dur > .12) out.gain.setValueCurveAtTime(Float32Array.from(q.force, (x, i) => 1 - live * .7 * (1 - (i < 3 ? 1 : x))), when, dur);
    }
    lp.connect(env); env.connect(out); out.connect(pan); pan.connect(chan);
    if (env.gain.cancelAndHoldAtTime) env.gain.cancelAndHoldAtTime(when + dur);
    env.gain.setTargetAtTime(0, when + dur, rel / 2.5);
    end.forEach((n) => { n.start(when); n.stop(when + dur + rel * 2.5); });
    const h = { stop(t) { const e = env.gain; try { e.cancelAndHoldAtTime ? e.cancelAndHoldAtTime(t) : (e.cancelScheduledValues(t), e.setValueAtTime(e.value, t)); e.setTargetAtTime(0, t, rel / 3); end.forEach((n) => n.stop(t + rel * 2)); } catch (_) {} } };
    alive.push(h); end[0].onended = () => { alive = alive.filter((k) => k !== h); pan.disconnect(); }; return h;
  }

  // Batería. Cualquier nota que llegue (por ejemplo, de un teclado MIDI) cae en la pieza que le toca.
  const PIEZA = { 35: 36, 37: 38, 40: 38, 41: 45, 43: 45, 44: 42, 47: 45, 48: 45, 50: 45, 51: 49, 52: 49, 53: 49, 55: 49, 57: 49, 59: 49 }, EN_TECLA = [36, 39, 38, 39, 38, 45, 42, 45, 42, 45, 46, 49];
  const piece = (m) => (INST.bateria.golpes[m] ? m : PIEZA[m] || EN_TECLA[((m % 12) + 12) % 12]);
  let hiss = null;
  function drum(chan, q, when, kit) {
    const m = piece(Math.round(q.midi)), v = q.vel, B = root.Studio936Bateria, r = B && B.hit(ctx, chan, B.NOTE[m], { vel: v, when, kit });
    if (r) { alive.push(r); r.src.onended = () => { alive = alive.filter((k) => k !== r); }; return r; }
    const out = ctx.createGain(), ends = [];
    if (!hiss) { hiss = new AudioBuffer({ length: 88200, sampleRate: 44100 }); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const env = (peak, decay, at) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(.001, peak), when + (at || .0015)); g.gain.exponentialRampToValueAtTime(.0001, when + decay); g.connect(out); return g; };
    const tone = (type, f0, f1, fall, peak, decay) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + fall); o.connect(env(peak, decay)); o.start(when); o.stop(when + decay + .02); ends.push(o); };
    const noise = (type, hz, qv, peak, decay, at) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss; f.type = type; f.frequency.value = hz; f.Q.value = qv; s.connect(f); f.connect(env(peak, decay, at)); s.start(when, Math.random() * .8); s.stop(when + decay + .02); ends.push(s); };
    const metal = (peak, decay, hz) => [1, 1.34, 1.79, 2.21, 2.68, 3.4].forEach((r) => { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(); o.type = 'square'; o.frequency.value = 317 * r; f.type = 'highpass'; f.frequency.value = hz; o.connect(f); f.connect(env(peak / 6, decay)); o.start(when); o.stop(when + decay + .02); ends.push(o); });
    if (m === 36) { tone('sine', 165, 47, .075, .95 * v, .42); tone('triangle', 95, 52, .05, .35 * v, .16); noise('bandpass', 3200, .8, .22 * v * v, .018); }
    else if (m === 38) { tone('triangle', 245, 178, .04, .5 * v, .15); tone('sine', 335, 270, .03, .24 * v, .1); noise('highpass', 1500, .4, .42 * v, .2); noise('bandpass', 4800, .7, .3 * v, .11); }
    else if (m === 42) { metal(.5 * v, .055, 7200); noise('highpass', 8200, .7, .3 * v, .06); }
    else if (m === 46) { metal(.5 * v, .42, 6500); noise('highpass', 7600, .6, .24 * v, .46); }
    else if (m === 45) { tone('sine', 190, 104, .11, .75 * v, .42); noise('bandpass', 1400, .7, .1 * v, .04); }
    else if (m === 39) { noise('bandpass', 1500, 1.1, .5 * v, .17, .012); noise('bandpass', 1900, 1.4, .4 * v, .05); }
    else { metal(.42 * v, 1.5, 4200); noise('highpass', 5200, .4, .34 * v, 1.7); }
    out.gain.value = .8; out.connect(chan);
    const h = { stop(t) { try { out.gain.setTargetAtTime(0, t, .02); ends.forEach((n) => n.stop(t + .12)); } catch (_) {} } };
    alive.push(h); ends[ends.length - 1].onended = () => { alive = alive.filter((k) => k !== h); setTimeout(() => { try { out.disconnect(); } catch (_) {} }, 400); }; return h;
  }

  // Una nota con la fuerza y los deslices de quien la cantó. live: 1 = toda la expresión, 0 = plana.
  function note(bank, inst, chan, q, when, dur, live, tied, tone) {
    if (INST[inst].golpes) return drum(chan, q, when, INST[inst].kit);
    if (INST[inst].real) { const h = root.Studio936Guitarras.play(ctx, chan, INST[inst].real, { midi: q.midi, cents: q.cents, vel: q.vel, when, dur: Math.max(.12, dur) }); if (h) { alive.push(h); h.src.onended = () => { alive = alive.filter((k) => k !== h); }; } return h; }
    if (INST[inst].sinte) return synth(inst, chan, q, when, dur, live, tone);
    const s = bank.reduce((a, b) => (Math.abs(b.midi - q.midi) < Math.abs(a.midi - q.midi) ? b : a));
    const I = INST[inst], src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), dyn = ctx.createGain(), env = ctx.createGain();
    const rate = Math.pow(2, (q.midi - s.midi + (q.cents || 0) / 100) / 12);
    src.buffer = s.buf; src.playbackRate.value = rate;
    dur = Math.max(0.05, dur);
    if (live > 0.02 && q.bend && I.sopla && dur > 0.12) src.playbackRate.setValueCurveAtTime(Float32Array.from(q.bend, (b) => rate * Math.pow(2, b * live / 12)), when, dur);
    if (live > 0.02 && q.force && I.sopla && dur > 0.12) dyn.gain.setValueCurveAtTime(Float32Array.from(q.force, (f, i) => 1 - live * 0.75 * (1 - (i < 3 ? 1 : f))), when, dur);
    lp.type = 'lowpass'; lp.frequency.value = Math.min(18000, 1800 + 14000 * Math.pow(q.vel, 1.6));
    const g = 0.9 * s.gain * (0.3 + 0.7 * q.vel), at = I.sopla ? (tied ? 0.045 : 0.018) : 0.003, rel = I.sopla ? 0.09 : 0.14;
    env.gain.setValueAtTime(0, when); env.gain.linearRampToValueAtTime(g, when + at);
    env.gain.setValueAtTime(g, when + dur); env.gain.setTargetAtTime(0, when + dur, rel / 3);
    src.connect(lp); lp.connect(dyn); dyn.connect(env); env.connect(chan);
    // En notas ligadas se salta el ataque del soplo para que suene como una sola frase.
    src.start(when, s.on + (I.sopla ? (tied ? 0.12 : 0.03) : 0)); src.stop(when + dur + rel * 2.5);
    const h = { src, env, stop(t) { try { env.gain.cancelScheduledValues(t); env.gain.setTargetAtTime(0, t, 0.03); src.stop(t + 0.2); } catch (_) {} } };
    alive.push(h); src.onended = () => { alive = alive.filter((k) => k !== h); };
    return h;
  }

  // Toca un canal en silencio y devuelve el audio, para guardarlo como toma en el estudio.
  async function render(inst, seconds, paintNotes) {
    const bank = await load(inst), live = ctx, playing = alive, sr = 44100, off = new (root.OfflineAudioContext || root.webkitOfflineAudioContext)(2, Math.ceil(seconds * sr), sr);
    const bus = off.createGain(), lim = off.createDynamicsCompressor(), room = off.createConvolver(), send = off.createGain();
    lim.threshold.value = -6; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = .001; lim.release.value = .08; send.gain.value = .16;
    const n = Math.floor(sr * 1.2), ir = off.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * .5; } room.buffer = ir;
    bus.connect(lim); bus.connect(send); send.connect(room); room.connect(lim); lim.connect(off.destination);
    ctx = off; alive = []; try { paintNotes(bank, bus); } finally { ctx = live; alive = playing; }
    return off.startRendering();
  }

  function take(buf, chan, when, from) {
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(chan);
    src.start(when, from || 0);
    const h = { stop(t) { try { src.stop(t); } catch (_) {} } }; alive.push(h); src.onended = () => { alive = alive.filter((k) => k !== h); };
  }
  function click(when, strong) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = strong ? 1760 : 1175;
    g.gain.setValueAtTime(0.22, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    o.connect(g); g.connect(ctx.destination); o.start(when); o.stop(when + 0.06);
    const h = { stop(t) { try { o.stop(t); } catch (_) {} } }; alive.push(h); o.onended = () => { alive = alive.filter((k) => k !== h); };
  }
  const silence = () => { const t = ctx ? ctx.currentTime : 0; alive.slice().forEach((h) => h.stop(t)); alive = []; };

  // Abre el micrófono o la entrada elegida SIN los filtros de llamada, que deforman los instrumentos.
  async function openInput(deviceId, onData) {
    context();
    // Sin escoger, entra por lo que se dejó en «Conectar mi equipo»; si ya no está, por la del computador.
    const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } }, gear = read('s936_equipo_v1'), hear = (id) => navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const own = !deviceId && gear?.id, stream = await hear(deviceId || own).catch((e) => { if (!own || e.name === 'NotAllowedError') throw e; return hear(''); });
    const src = ctx.createMediaStreamSource(stream), mute = ctx.createGain(); mute.gain.value = 0; mute.connect(ctx.destination);
    let node;
    try {
      await ctx.audioWorklet.addModule('worklet.js');
      node = new AudioWorkletNode(ctx, 'grabador'); node.port.onmessage = (e) => onData(e.data.x, e.data.end);
    } catch (_) {
      node = ctx.createScriptProcessor(1024, 1, 1); node.onaudioprocess = (e) => onData(new Float32Array(e.inputBuffer.getChannelData(0)), ctx.currentTime);
    }
    src.connect(node); node.connect(mute);
    const s = stream.getAudioTracks()[0].getSettings ? stream.getAudioTracks()[0].getSettings() : {};
    const m = gear && s.deviceId === gear.id && read('s936_consola_retraso_v1')?.[gear.name], out = (ctx.outputLatency || 0) + (ctx.baseLatency || 0); // el retraso medido en este equipo
    return { delay: m ? Math.max(0, m.late + out - m.out) : (s.latency || 0.01) + (ctx.outputLatency || ctx.baseLatency || 0), close() { try { src.disconnect(); node.disconnect(); } catch (_) {} stream.getTracks().forEach((t) => t.stop()); } };
  }

  root.CantaloMotor = { INST, piece, context, load, channel, setLevel, note, take, click, silence, render, openInput, analyser: () => analyser, now: () => (ctx ? ctx.currentTime : 0) };
})(window);
