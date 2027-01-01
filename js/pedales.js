// Los pedales y efectos de cada canal grabado. La toma original nunca cambia: el efecto se pone al tocar y al exportar.
// Primero lo que se puede probar sin sonido (pruebas/pedales.prueba.js), después el sonido y al final la pedalera.
(function (root) {
  'use strict';
  // ── Qué pedales hay ── Cada perilla va de 0 a 1. show(v) es lo que se lee; las de pasos (n) caen siempre en uno.
  const FIGS = [[.25, '♬', 'semicorchea'], [1 / 3, '♪³', 'tresillo'], [.5, '♪', 'corchea'], [.75, '♪.', 'corchea con puntillo'], [1, '♩', 'negra'], [1.5, '♩.', 'negra con puntillo']];
  const ROOMS = [[.5, 'Cuarto'], [1.3, 'Sala'], [2.3, 'Teatro'], [4, 'Catedral']];
  const step = (v, n) => Math.round(v * (n - 1)), fig = (v) => FIGS[step(v, FIGS.length)], room = (v) => ROOMS[step(v, ROOMS.length)], times = (v) => 1 + step(v, 8), word = (...w) => (v) => w[Math.min(w.length - 1, Math.floor(v * w.length))], num = (v) => String(Math.round(v * 100)), db = (v) => Math.round((v - .5) * 24);
  const FIG = { n: FIGS.length, show: (v) => fig(v)[1], say: (v) => fig(v)[2], fig: true };
  const PEDALS = {
    graves: { name: 'Limpiar graves', color: '#6a7278', tip: 'Quita golpes, aire y retumbe por debajo de la voz', knobs: [{ name: 'Desde', show: (v) => Math.round(60 + v * 180) + ' Hz' }] },
    tono: { name: 'Tono', color: '#3f7d3a', tip: 'Sube o baja los graves, los medios y los agudos', knobs: ['Graves', 'Medios', 'Agudos'].map((name) => ({ name, show: (v) => { const d = db(v); return (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d); }, say: (v) => db(v) + ' decibeles' })) },
    wah: { name: 'Wah', color: '#b58a12', tip: 'Se abre según la fuerza con que tocas: el sonido del funk', knobs: [{ name: 'Toque', show: word('Duro', 'Medio', 'Suave', 'Roce') }, { name: 'Abre', show: num }] },
    comp: { name: 'Compresor', color: '#557c94', tip: 'Empareja lo suave con lo fuerte', knobs: [{ name: 'Empareja', show: word('Poco', 'Medio', 'Firme', 'Mucho') }] },
    sat: { name: 'Saturación', color: '#c0682a', tip: 'Calienta y rompe el sonido, como un amplificador', knobs: [{ name: 'Fuerza', show: word('Tibia', 'Suave', 'Media', 'Fuerte') }, { name: 'Brillo', show: num }] },
    chorus: { name: 'Chorus', color: '#2a72c0', tip: 'Una copia que se mece: ensancha', knobs: [{ name: 'Velocidad', show: word('Lenta', 'Media', 'Rápida') }, { name: 'Mezcla', show: num }] },
    trem: { name: 'Trémolo', color: '#7a4fb0', tip: 'El volumen sube y baja al ritmo de la canción', knobs: [{ name: 'Ritmo', ...FIG }, { name: 'Fondo', show: num }] },
    eco: { name: 'Eco', color: '#12806f', tip: 'Repite a tiempo con la canción', knobs: [{ name: 'Tiempo', ...FIG }, { name: 'Repite', n: 8, show: (v) => (times(v) === 1 ? '1 vez' : times(v) + ' veces') }, { name: 'Mezcla', show: num }] },
    reverb: { name: 'Reverb', color: '#a83a4b', tip: 'El lugar donde suena', knobs: [{ name: 'Lugar', n: ROOMS.length, show: (v) => room(v)[1] }, { name: 'Mezcla', show: num }] },
  };
  const F = { tr: 1 / 5, co: 2 / 5, cp: 3 / 5, ne: 4 / 5 }, R = [0, 1 / 3, 2 / 3, 1], N = (n) => (n - 1) / 7;
  // En cada sonido listo: el pedal que aparece está pisado; el que no, apagado.
  const BOARDS = {
    guitarra: { pedals: ['wah', 'comp', 'sat', 'tono', 'chorus', 'trem', 'eco', 'reverb'], base: { tono: [.5, .5, .5], wah: [.5, .6], comp: [.35], sat: [.35, .55], chorus: [.25, .4], trem: [F.co, .5], eco: [F.cp, N(3), .3], reverb: [R[1], .25] },
      presets: { Limpia: { comp: [.35], reverb: [R[1], .25] }, Funk: { comp: [.8], sat: [.08, .85], chorus: [.12, .22], reverb: [R[0], .16] }, 'Funk wah': { wah: [.6, .7], comp: [.7], sat: [.15, .75], reverb: [R[0], .14] }, Balada: { comp: [.4], chorus: [.25, .4], eco: [F.ne, N(3), .22], reverb: [R[2], .38] }, Blues: { comp: [.3], sat: [.35, .5], reverb: [R[1], .28] }, Rock: { comp: [.45], sat: [.75, .6], eco: [F.cp, N(2), .15], reverb: [R[1], .2] }, 'Cañón': { comp: [.65], chorus: [.2, .35], eco: [F.cp, N(5), .4], reverb: [R[3], .5] } } },
    voz: { pedals: ['graves', 'comp', 'tono', 'chorus', 'eco', 'reverb'], base: { tono: [.5, .5, .5], graves: [.22], comp: [.45], chorus: [.25, .2], eco: [F.ne, N(3), .2], reverb: [R[1], .25] },
      presets: { Natural: { graves: [.22], comp: [.35], reverb: [R[1], .14] }, 'Cálida': { graves: [.12], comp: [.55], chorus: [.15, .16], reverb: [R[1], .26] }, 'Íntima': { graves: [.17], comp: [.75], reverb: [R[0], .22] }, Grande: { graves: [.3], comp: [.6], eco: [F.ne, N(3), .2], reverb: [R[2], .4] }, 'Cañón': { graves: [.35], comp: [.5], eco: [F.cp, N(5), .4], reverb: [R[3], .5] } } },
    // Los demás canales: teclados, vientos, cuerdas, bajo y batería.
    otro: { pedals: ['comp', 'tono', 'chorus', 'eco', 'reverb'], base: { tono: [.5, .5, .5], comp: [.35], chorus: [.2, .3], eco: [F.ne, N(3), .2], reverb: [R[1], .25] },
      presets: { Natural: { comp: [.25], reverb: [R[1], .14] }, Brillante: { comp: [.35], tono: [.42, .5, .71], reverb: [R[1], .16] }, 'Cálido': { comp: [.35], tono: [.62, .5, .33], reverb: [R[1], .2] }, Ancho: { chorus: [.2, .4], reverb: [R[2], .25] }, Grande: { comp: [.3], eco: [F.ne, N(3), .18], reverb: [R[2], .42] } } },
  };
  const boardOf = (id) => (/^voz\d*$/.test(id || '') ? 'voz' : /^guitarra\d*$/.test(id || '') ? 'guitarra' : id && !['guia', 'chart', '*'].includes(id) ? 'otro' : null);
  const unit = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
  // Lo guardado puede venir de otra versión o de un archivo: queda completo y dentro de sus límites.
  function clean(board, fx) {
    const B = BOARDS[board], from = fx && typeof fx === 'object' ? fx : {}, out = { preset: typeof from.preset === 'string' ? from.preset.slice(0, 24) : '', pedals: {} };
    B.pedals.forEach((p) => { const was = from.pedals && from.pedals[p] || {}; out.pedals[p] = { on: was.on === true, k: B.base[p].map((d, i) => unit(was.k && was.k[i], d)) }; });
    return out;
  }
  function preset(board, name) { const B = BOARDS[board], P = B.presets[name], out = { preset: name, pedals: {} }; B.pedals.forEach((p) => { out.pedals[p] = { on: !!P[p], k: [...(P[p] || B.base[p])] }; }); return out; }
  const active = (fx) => (fx && fx.pedals ? Object.values(fx.pedals).some((p) => p.on === true) : false);
  const ecoTime = (v, bpm) => fig(v)[0] * 60 / (bpm || 95);
  const ecoBack = (n) => (n <= 1 ? 0 : Math.pow(10, -1 / (n - 1))); // la última repetición queda 20 dB por debajo de la primera
  // Segundos que siguen sonando después de la última nota.
  function tail(board, fx, bpm) { const p = clean(board, fx).pedals; return (p.eco && p.eco.on ? ecoTime(p.eco.k[0], bpm) * (times(p.eco.k[1]) + 1) : 0) + (p.reverb && p.reverb.on ? room(p.reverb.k[0])[0] : 0); }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { PEDALS, BOARDS, boardOf, clean, preset, active, tail, ecoTime, ecoBack }; return; }

  // ── El sonido ──
  // La sala se fabrica aquí, siempre igual: lo que se oye es lo que se exporta.
  const halls = {};
  function hall(ctx, i) {
    const rate = ctx.sampleRate, key = rate + ':' + i; if (halls[key]) return halls[key];
    const secs = ROOMS[i][0], len = Math.ceil(rate * secs), wait = Math.round(rate * [.004, .012, .02, .032][i]), rise = rate * [.001, .006, .015, .04][i], out = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: rate }); let seed = 936 + i; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
    for (let c = 0; c < 2; c++) {
      const x = out.getChannelData(c); let low = 0, slow = 0, sum = 0;
      for (let n = wait; n < len; n++) { const t = (n - wait) / rate, open = .62 * Math.exp(-2.2 * t / secs) + .1; low += open * (rnd() - low); slow += .018 * (low - slow); x[n] = (low - slow) * Math.exp(-6.9 * t / secs) * Math.min(1, (n - wait) / rise); }
      for (let k = 0; k < 7; k++) { const n = wait + Math.round(rate * (.003 + Math.abs(rnd()) * .012 * (i + 1.5))); if (n < len) x[n] += (rnd() > 0 ? .5 : -.5) / (1 + k * .4); }
      for (let n = 0; n < len; n++) sum += x[n] * x[n]; const g = 1 / Math.sqrt(sum || 1); for (let n = 0; n < len; n++) x[n] *= g;
    }
    return (halls[key] = out);
  }
  const CURVE = (() => { const c = new Float32Array(4097); for (let i = 0; i < c.length; i++) { const x = (i / 2048 - 1) * 8; c[i] = Math.tanh(x + .12) - Math.tanh(.12); } return c; })();
  // Cada pedal: { in, out, set(perillas, bpm, put), sync? }. put(param, valor) mueve sin chasquidos.
  const BUILD = {
    graves(ctx) { const a = ctx.createBiquadFilter(); a.type = 'highpass'; a.Q.value = .7; return { in: a, out: a, set: ([v], _, put) => put(a.frequency, 60 + v * 180) }; },
    tono(ctx) {
      const [a, b, c] = [['lowshelf', 180], ['peaking', 1100], ['highshelf', 4200]].map(([t, f]) => { const q = ctx.createBiquadFilter(); q.type = t; q.frequency.value = f; q.Q.value = .7; return q; }); a.connect(b); b.connect(c);
      return { in: a, out: c, set: (k, _, put) => [a, b, c].forEach((q, i) => put(q.gain, (k[i] - .5) * 24)) };
    },
    // Sigue el volumen de lo que se toca y con eso abre el filtro.
    wah(ctx) {
      const i = ctx.createGain(), o = ctx.createGain(), bp = ctx.createBiquadFilter(), dry = ctx.createGain(), wet = ctx.createGain(), abs = ctx.createWaveShaper(), slow = ctx.createBiquadFilter(), feel = ctx.createGain(), cap = ctx.createWaveShaper(), range = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 2.6; abs.curve = new Float32Array([1, 0, 1]); slow.type = 'lowpass'; slow.frequency.value = 11; slow.Q.value = .5; cap.curve = new Float32Array([0, 0, 1]); dry.gain.value = .22; wet.gain.value = 2.3;
      i.connect(dry); dry.connect(o); i.connect(bp); bp.connect(wet); wet.connect(o); i.connect(abs); abs.connect(slow); slow.connect(feel); feel.connect(cap); cap.connect(range); range.connect(bp.detune);
      return { in: i, out: o, set: ([touch, open], _, put) => { put(feel.gain, 1.5 * Math.pow(14, touch)); put(range.gain, 1000 + 3000 * open); } };
    },
    comp(ctx) { const c = ctx.createDynamicsCompressor(), g = ctx.createGain(); c.knee.value = 14; c.attack.value = .008; c.release.value = .16; c.connect(g); return { in: c, out: g, set: ([v], _, put) => { put(c.threshold, -14 - 24 * v); put(c.ratio, 2 + 5 * v); put(g.gain, .84 - .4 * v) /* devuelve lo que el compresor sube solo */; } }; },
    sat(ctx) {
      const hp = ctx.createBiquadFilter(), pre = ctx.createGain(), sh = ctx.createWaveShaper(), lp = ctx.createBiquadFilter(), post = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 85; lp.type = 'lowpass'; lp.Q.value = .8; sh.curve = CURVE; sh.oversample = '4x';
      hp.connect(pre); pre.connect(sh); sh.connect(lp); lp.connect(post);
      return { in: hp, out: post, set: ([v, tone], _, put) => { const k = Math.pow(10, .25 + 1.35 * v); put(pre.gain, k / 8); put(post.gain, .075 / Math.tanh(k * .075)); put(lp.frequency, 1400 * Math.pow(2, tone * 2.5)); } };
    },
    chorus(ctx) {
      const i = ctx.createGain(), o = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), lfo = ctx.createOscillator(); i.connect(dry); dry.connect(o); wet.connect(o); lfo.start();
      [[.013, 1, -.75], [.019, -1, .75]].forEach(([at, way, side]) => { const d = ctx.createDelay(.06), m = ctx.createGain(), p = ctx.createStereoPanner(); d.delayTime.value = at; m.gain.value = way * .0026; p.pan.value = side; lfo.connect(m); m.connect(d.delayTime); i.connect(d); d.connect(p); p.connect(wet); });
      return { in: i, out: o, set: ([r, m], _, put) => { put(lfo.frequency, .25 * Math.pow(12, r)); put(dry.gain, 1 - .3 * m); put(wet.gain, .85 * m); } };
    },
    trem(ctx) {
      const g = ctx.createGain(), m = ctx.createGain(); let lfo = ctx.createOscillator(), hz = 1; m.connect(g.gain); lfo.connect(m); lfo.start();
      return { in: g, out: g, set: ([f, d], bpm, put) => { hz = 1 / ecoTime(f, bpm); put(lfo.frequency, hz); put(g.gain, 1 - d * .4); put(m.gain, d * .48); },
        sync(t) { if (!(t > ctx.currentTime)) return; const next = ctx.createOscillator(); next.frequency.value = hz; next.connect(m); next.start(t); lfo.stop(t); lfo = next; } };
    },
    // De un lado al otro, y cada repetición un poco más oscura, como una cinta.
    eco(ctx) {
      const i = ctx.createGain(), o = ctx.createGain(), send = ctx.createGain(), wet = ctx.createGain(); i.connect(o); i.connect(send); wet.connect(o);
      const side = (pan) => { const d = ctx.createDelay(4), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), fb = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 3600; lp.Q.value = .5; hp.type = 'highpass'; hp.frequency.value = 170; hp.Q.value = .5; p.pan.value = pan; d.connect(lp); lp.connect(hp); hp.connect(p); p.connect(wet); hp.connect(fb); return { d, fb }; };
      const a = side(-.45), b = side(.45); send.connect(a.d); a.fb.connect(b.d); b.fb.connect(a.d);
      return { in: i, out: o, set: ([t, n, m], bpm, put) => { const s = Math.min(3.9, ecoTime(t, bpm)) - .0008, k = ecoBack(times(n)); put(a.d.delayTime, s); put(b.d.delayTime, s); put(a.fb.gain, k); put(b.fb.gain, k); put(wet.gain, m); } };
    },
    reverb(ctx) {
      const i = ctx.createGain(), o = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(); let c = null, now = -1; i.connect(dry); dry.connect(o); wet.connect(o);
      return { in: i, out: o, set: ([r, m], _, put) => {
        const k = step(r, ROOMS.length); if (k !== now) { now = k; const old = c, next = ctx.createConvolver(); next.normalize = false; next.buffer = hall(ctx, k); i.connect(next); next.connect(wet); c = next; if (old) { i.disconnect(old); old.disconnect(); } }
        put(dry.gain, 1 - .35 * m); put(wet.gain, m * .75);
      } };
    },
  };
  // Una pedalera conectada: lo que entra por «in» sale por dest con los pedales pisados, en su orden.
  function rack(ctx, board, dest) {
    const live = !(ctx instanceof OfflineAudioContext), input = ctx.createGain(), out = ctx.createGain(), units = {}; let wired = null, want = '', timer = 0; out.connect(dest);
    const wire = () => { if (wired !== null) { input.disconnect(); wired.split(',').filter(Boolean).forEach((p) => units[p].out.disconnect()); } let last = input; want.split(',').filter(Boolean).forEach((p) => { last.connect(units[p].in); last = units[p].out; }); last.connect(out); wired = want; };
    const put = (param, v) => { if (live && wired !== null) param.setTargetAtTime(v, ctx.currentTime, .02); else param.value = v; };
    return {
      in: input,
      set(fx, bpm, dry) {
        const p = clean(board, fx).pedals, on = dry ? [] : BOARDS[board].pedals.filter((id) => p[id].on); on.forEach((id) => { const fresh = !units[id]; units[id] = units[id] || BUILD[id](ctx); units[id].set(p[id].k, bpm, fresh ? (q, v) => { q.value = v; } : put); }); want = on.join();
        if (want === wired) return; if (!live || wired === null) { wire(); return; }
        // Al pisar un pedal en plena canción: baja un instante, cambia los cables y vuelve.
        clearTimeout(timer); out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(0, ctx.currentTime, .006); timer = setTimeout(() => { wire(); out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(1, ctx.currentTime, .008); }, 30);
      },
      sync: (t) => Object.values(units).forEach((u) => u.sync && u.sync(t)),
    };
  }
  const kindOf = (board) => (board === 'guitarra' ? 'Pedales' : 'Efectos');
  const T = () => root.Studio936TrackRecorder, bpmNow = () => (root.Studio936Compas?.n?.() || 4) * 60 / T().barSeconds();
  // Los sonidos que cada quien arma y guarda, en este equipo.
  const MINE = 's936_pedales_mios_v1', mine = (board) => { try { const l = JSON.parse(localStorage.getItem(MINE) || '{}')[board]; return Array.isArray(l) ? l.filter((m) => m && typeof m.name === 'string').slice(0, 24) : []; } catch (_) { return []; } };
  const keep = (board, list) => { try { localStorage.setItem(MINE, JSON.stringify({ ...JSON.parse(localStorage.getItem(MINE) || '{}'), [board]: list })); root.Studio936Respaldo?.soon(); return true; } catch (_) { return false; } };
  const racks = new Map(); let dry = ''; // canal que se está oyendo sin pedales, solo mientras la pedalera está abierta
  const fxOf = (id) => T().laneFx(id), apply = (r) => r.rack.set(fxOf(r.id), bpmNow(), dry === r.id);
  // Por dónde debe entrar el sonido de un canal para llegar a dest con sus pedales.
  function tap(ctx, id, dest, key) {
    const board = boardOf(id); if (!board) return dest; const k = (key || '') + id; let r = racks.get(k);
    if (!r || r.ctx !== ctx) { r = { id, ctx, rack: rack(ctx, board, dest) }; racks.set(k, r); apply(r); } return r.rack.in;
  }
  const refresh = (id) => racks.forEach((r) => { if (!id || r.id === id) apply(r); });
  const begin = (t) => { refresh(); racks.forEach((r) => r.rack.sync(t)); };
  // Para exportar: la misma pedalera, en el audio que se arma sin sonar.
  function offline(ctx, id, fx, bpm, dest) { const board = boardOf(id); if (!board || !active(fx)) return dest; const r = rack(ctx, board, dest); r.set(fx, bpm); return r.in; }

  // ── La pedalera ──
  const CSS = `
.s936pd{position:fixed;left:0;right:0;bottom:0;z-index:9000;display:flex;flex-direction:column;gap:14px;max-height:100dvh;overflow-y:auto;box-sizing:border-box;padding:14px 28px 20px;background:var(--pletina),#15191b;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 -18px 50px rgba(0,0,0,.6);border-radius:24px 24px 0 0;font:600 14px/1.2 Inter,system-ui,sans-serif;color:#e8f4f2;animation:s936pdup .22s ease-out}
@keyframes s936pdup{from{transform:translateY(60px);opacity:0}}
.s936pd *{box-sizing:border-box}
.s936pd-top{display:flex;align-items:center;flex-wrap:wrap;gap:12px 22px}
.s936pd-top h2{margin:0;font-size:20px;font-weight:800;color:#fff;letter-spacing:0;text-transform:none}.s936pd-top p{margin:4px 0 0;font-size:13px;font-weight:500;color:#b3c6c2}
.s936pd button{font:inherit;color:#d6e6e3;border:0;background:none;border-radius:10px;padding:0 16px;min-height:40px;cursor:pointer;white-space:nowrap}
.s936pd button:focus-visible,.s936pd [role=slider]:focus-visible{outline:2px solid #26e8e0;outline-offset:2px}
.s936pd-set{display:flex;gap:4px;padding:4px;border-radius:14px;background:rgba(0,0,0,.45);box-shadow:inset 0 1px 3px #000;overflow-x:auto;scrollbar-width:none}
.s936pd-set button:hover{background:rgba(255,255,255,.08)}.s936pd-set button[aria-checked=true]{background:#26e8e0;color:#04211f;font-weight:800}
.s936pd-do{margin-left:auto;display:flex;gap:10px}.s936pd-do button{background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}.s936pd-do button[hidden]{display:none}.s936pd-do button:hover{background:rgba(255,255,255,.15)}
.s936pd-do .is-play{background:#1fae6b;color:#03150c;font-weight:800;box-shadow:none}.s936pd-do .is-play:hover{background:#2cc67d}.s936pd-do .is-play:disabled{opacity:.4;cursor:default}
.s936pd-do button[aria-pressed=true]{background:#ffc857;color:#2b1c00;font-weight:800}
.s936pd-board{display:flex;align-items:center;padding:20px 26px;border-radius:18px;overflow-x:auto;scrollbar-width:thin;background:repeating-linear-gradient(0deg,rgba(255,255,255,.018) 0 2px,transparent 2px 4px),linear-gradient(180deg,#0a0c0d,#131718);box-shadow:inset 0 3px 14px #000,inset 0 0 0 1px rgba(255,255,255,.06)}
.s936pd-jack{flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:12px;color:#b3c6c2}.s936pd-jack:first-child{margin-left:auto}.s936pd-jack:last-child{margin-right:auto}
.s936pd-jack i{width:44px;height:44px;border-radius:50%;background:radial-gradient(circle,#000 0 24%,#6f787b 26% 34%,#23292b 36% 60%,#7f898c 62% 70%,#2b3234 72%)}
.s936pd-cable{flex:1 1 20px;min-width:16px;max-width:80px;height:34px}.s936pd-cable svg{display:block;width:100%;height:100%;overflow:visible}
.s936pd-slot{flex:none;display:flex}
.s936pd-ped{display:flex;flex-direction:column;align-items:center;justify-content:space-between;height:264px;min-width:148px;padding:14px 14px 18px;border-radius:16px;background:linear-gradient(160deg,rgba(255,255,255,.34),rgba(255,255,255,0) 34%),linear-gradient(180deg,var(--c),color-mix(in srgb,var(--c),#000 42%));box-shadow:inset 0 2px 1px rgba(255,255,255,.45),inset 0 -5px 8px rgba(0,0,0,.4),inset 0 0 0 1px rgba(0,0,0,.35),0 12px 22px rgba(0,0,0,.65);transition:filter .16s}
.s936pd-ped.is-off{filter:saturate(.35) brightness(.66)}
.s936pd-knobs{display:flex;gap:6px;justify-content:center}
.s936pd-knob{display:flex;flex-direction:column;align-items:center;gap:4px;width:68px;padding:2px 0;border-radius:12px;cursor:ns-resize;touch-action:none;user-select:none;-webkit-user-select:none}
.s936pd-knob svg{width:58px;height:58px;pointer-events:none}.s936pd-knob span{font-size:12px;font-weight:700;color:#fff}
.s936pd-knob em{display:flex;align-items:center;justify-content:center;height:24px;min-width:34px;font-style:normal;font-size:13px;font-weight:800;color:#fff;background:rgba(0,0,0,.52);border-radius:6px;padding:0 7px;white-space:nowrap}.s936pd-knob em.is-fig{font-size:20px;line-height:1}
.s936pd-ped h3{margin:0;font-size:17px;font-weight:900;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.5);white-space:nowrap;letter-spacing:0;text-transform:none}
.s936pd button.s936pd-foot{display:flex;align-items:center;gap:12px;min-height:58px;padding:0 28px 0 6px;border-radius:30px}
.s936pd-foot i{width:10px;height:10px;border-radius:50%;background:#ff4b3e;box-shadow:inset 0 0 4px #fff,0 0 14px 4px rgba(255,75,62,.75)}.is-off .s936pd-foot i{background:#3a1512;box-shadow:inset 0 1px 2px #000}
.s936pd-foot b{width:46px;height:46px;border-radius:50%;background:radial-gradient(circle at 38% 30%,#fff,#c9d0d2 28%,#7d8689 58%,#444b4e 74%);box-shadow:0 0 0 5px #1a1e20,0 0 0 6px rgba(255,255,255,.22),0 5px 9px 4px rgba(0,0,0,.6);transition:transform .08s}.s936pd-foot:active b{transform:translateY(2px) scale(.96)}
.s936tr-lanebtn-lg.has-pedals{position:relative;color:#7dffe0;border-color:rgba(38,232,224,.55)}.s936tr-lanebtn-lg.has-pedals::after{content:'';position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#26e8e0;box-shadow:0 0 0 2px #121212,0 0 9px 2px rgba(38,232,224,.6)}
@media (max-width:760px),(max-height:620px){.s936pd{padding:12px 12px 14px;gap:10px;border-radius:18px 18px 0 0}.s936pd-do{margin-left:0;flex-wrap:wrap;gap:8px}.s936pd button{padding:0 12px}.s936pd-board{padding:14px}.s936pd-set{max-width:100%}}
@media (prefers-reduced-motion:reduce){.s936pd{animation:none}}`;
  const CABLE = '<svg viewBox="0 0 60 34" preserveAspectRatio="none" aria-hidden="true"><path d="M-6 10C16 10 14 32 30 32S44 10 66 10" fill="none" stroke="#000" stroke-width="8"/><path d="M-6 9C16 9 14 31 30 31S44 9 66 9" fill="none" stroke="#2b8f88" stroke-width="4.500"/></svg>';
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
  const spot = (deg) => { const r = (deg - 90) * Math.PI / 180; return (30 + 25 * Math.cos(r)).toFixed(1) + ' ' + (30 + 25 * Math.sin(r)).toFixed(1); };
  const face = (v) => { const a = -135 + v * 270; return `<path d="M${spot(-135)}A25 25 0 1 1 ${spot(135)}" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="4" stroke-linecap="round"/>` + (v > .004 ? `<path d="M${spot(-135)}A25 25 0 ${v * 270 > 180 ? 1 : 0} 1 ${spot(a)}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>` : '') + `<circle cx="30" cy="32" r="18" fill="rgba(0,0,0,.45)"/><circle cx="30" cy="30" r="18" fill="#1b1f21"/><circle cx="30" cy="30" r="14" fill="#343b3e"/><circle cx="28" cy="27" r="9" fill="rgba(255,255,255,.07)"/><g transform="rotate(${a} 30 30)"><rect x="28.500" y="13" width="3" height="12" rx="1.500" fill="#fff"/></g>`; };
  let ui = null;
  function close() { if (!ui) return; const was = ui; ui = null; dry = ''; refresh(was.id); was.box.remove(); if (was.page) { was.page.style.paddingBottom = was.pad; was.page.scrollTop = was.top; } removeEventListener('keydown', was.key, true); was.back?.isConnected && was.back.focus({ preventScroll: true }); paint(); }
  function paint() { document.querySelectorAll('[data-pedal]').forEach((b) => light(b, b.dataset.pedal)); }
  function knob(def, get, put) {
    const k = el('div', 's936pd-knob'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), read = el('em', def.fig ? 'is-fig' : ''); svg.setAttribute('viewBox', '0 0 60 60'); svg.setAttribute('aria-hidden', 'true'); k.tabIndex = 0; k.setAttribute('role', 'slider'); k.setAttribute('aria-label', def.name); k.setAttribute('aria-valuemin', '0'); k.setAttribute('aria-valuemax', '100'); k.append(svg, el('span', '', def.name), read);
    const snap = (v) => { const u = unit(v, 0); return def.n ? Math.round(u * (def.n - 1)) / (def.n - 1) : u; }, draw = () => { const v = get(); svg.innerHTML = face(v); read.textContent = def.show(v); k.setAttribute('aria-valuenow', String(Math.round(v * 100))); k.setAttribute('aria-valuetext', def.say ? def.say(v) : def.show(v)); }, move = (v) => { const s = snap(v); if (s === get()) return; put(s); draw(); }, jump = def.n ? 1 / (def.n - 1) : .05;
    let from = null; k.onpointerdown = (e) => { from = { y: e.clientY, x: e.clientX, v: get() }; k.setPointerCapture(e.pointerId); }; k.onpointermove = (e) => { if (from) move(from.v + (from.y - e.clientY + (e.clientX - from.x) * .5) / 150); }; k.onpointerup = k.onpointercancel = () => { from = null; };
    k.addEventListener('wheel', (e) => { e.preventDefault(); move(get() + (e.deltaY < 0 ? jump : -jump)); }, { passive: false });
    k.onkeydown = (e) => { const d = { ArrowUp: jump, ArrowRight: jump, ArrowDown: -jump, ArrowLeft: -jump, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); move(get() + d); } };
    draw(); return k;
  }
  function open(id) {
    const board = boardOf(id); if (!board) return; const again = ui && ui.id === id; close(); if (again) return;
    const B = BOARDS[board]; let fx = clean(board, fxOf(id)); const box = el('section', 's936pd'), name = T().laneInfo(id).label, kind = kindOf(board), many = kind.toLowerCase(); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', kind + ' de ' + name);
    const save = () => { T().setLaneFx(id, fx); refresh(id); paint(); };
    const head = el('div', 's936pd-top'), title = el('div'), set = el('div', 's936pd-set'), act = el('div', 's936pd-do'), has = T().hasTakes(id); title.append(el('h2', '', kind + ' · ' + name), el('p', '', has ? 'Tu grabación original queda intacta' : 'Graba algo en este canal y lo oyes con sus ' + many)); set.setAttribute('role', 'radiogroup'); set.setAttribute('aria-label', 'Sonidos listos');
    const mark = () => { [...set.children].forEach((b) => b.setAttribute('aria-checked', String(b.dataset.set === (fx.preset || (active(fx) ? '' : 'no'))))); drop.hidden = !fx.preset || !mine(board).some((m) => m.name === fx.preset); };
    const choices = () => { set.replaceChildren(); [['no', 'Sin ' + many], ...Object.keys(B.presets).map((n) => [n, n]), ...mine(board).map((m) => [m.name, '★ ' + m.name, m])].forEach(([k, label, own]) => { const b = el('button', '', label); b.dataset.set = k; b.setAttribute('role', 'radio'); b.onclick = () => { if (k === 'no') { fx.preset = ''; Object.values(fx.pedals).forEach((p) => { p.on = false; }); } else fx = own ? { ...clean(board, own), preset: k } : preset(board, k); hush(false); save(); fill(); }; set.append(b); }); mark(); };
    const play = el('button', 'is-play'), glyph = el('span', '', T().listening() === id ? '■' : '▶'), raw = el('button', '', 'Oír sin ' + many), bye = el('button', '', 'Cerrar'); glyph.dataset.only = id; play.append(glyph, ' Escuchar'); play.disabled = !has; play.onclick = () => T().hearLane(id, glyph);
    const hush = (on) => { dry = on ? id : ''; raw.setAttribute('aria-pressed', String(on)); refresh(id); }; raw.setAttribute('aria-pressed', 'false'); raw.onclick = () => hush(dry !== id); bye.onclick = close;
    // Guardar lo que está puesto con un nombre propio; borrar, solo los propios.
    const store = el('button', '', 'Guardar el mío'), drop = el('button', '', 'Borrar este');
    store.onclick = () => { const said = prompt('Nombre de tu sonido (por ejemplo, Funk mío):', ''), name = (said || '').trim().slice(0, 24); if (!name) return; if (B.presets[name]) { alert('«' + name + '» ya es uno de los sonidos listos. Ponle otro nombre.'); return; } fx.preset = name; const old = mine(board).find((m) => m.name === name); keep(board, [...mine(board).filter((m) => m.name !== name), { ...(old?.id ? { id: old.id } : {}), name, pedals: JSON.parse(JSON.stringify(fx.pedals)) }]); save(); choices(); set.querySelector('[aria-checked=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
    drop.onclick = () => { if (!confirm('¿Borrar «' + fx.preset + '» de tus sonidos? El canal sigue sonando igual.')) return; const out = mine(board).find((m) => m.name === fx.preset), N = root.Studio936Nube; if (out && N) root.Studio936Respaldo?.gone('pedal', out.id || board + '.' + N.hash(out.name)); keep(board, mine(board).filter((m) => m.name !== fx.preset)); fx.preset = ''; save(); choices(); };
    act.append(play, raw, store, drop, bye); head.append(title, set, act);
    const table = el('div', 's936pd-board'), jack = (t) => { const j = el('div', 's936pd-jack'); j.append(el('i'), t); return j; }, cable = () => { const c = el('div', 's936pd-cable'); c.innerHTML = CABLE; return c; };
    function fill() {
      const at = table.scrollLeft; table.replaceChildren(jack('Entra'), cable()); mark();
      B.pedals.forEach((p) => {
        const D = PEDALS[p], S = fx.pedals[p], slot = el('div', 's936pd-slot s936vi-keep'), ped = el('article', 's936pd-ped' + (S.on ? '' : ' is-off')), knobs = el('div', 's936pd-knobs'), foot = el('button', 's936pd-foot'); ped.style.setProperty('--c', D.color); ped.title = D.tip;
        const press = (on) => { S.on = on; ped.classList.toggle('is-off', !on); foot.setAttribute('aria-pressed', String(on)); };
        // Girar una perilla de un pedal apagado también lo prende: así se oye lo que se está moviendo.
        D.knobs.forEach((def, i) => knobs.append(knob(def, () => S.k[i], (v) => { S.k[i] = v; fx.preset = ''; if (!S.on) press(true); mark(); save(); })));
        foot.setAttribute('aria-label', D.name); foot.setAttribute('aria-pressed', String(S.on)); foot.append(el('i'), el('b')); foot.onclick = () => { press(!S.on); fx.preset = ''; mark(); save(); };
        ped.append(knobs, el('h3', '', D.name), foot); slot.append(ped); table.append(slot, cable());
      });
      table.append(jack('Sale')); table.scrollLeft = at;
    }
    choices(); fill(); box.append(head, table); const back = document.activeElement; document.body.append(box);
    const key = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open],.s936tr-clipmenu,.s936vi')) { e.stopPropagation(); close(); } };
    ui = { id, box, back, key }; addEventListener('keydown', key, true);
    // El canal queda a la vista, justo encima de sus pedales.
    const lane = [...document.querySelectorAll(`.s936tr-lanerow[data-instrument="${id}"]`)].find((r) => r.offsetWidth), page = lane && (lane.closest('#s936-chart-view-panel') || document.scrollingElement);
    if (page) { ui.page = page; ui.pad = page.style.paddingBottom; ui.top = page.scrollTop; page.style.paddingBottom = box.offsetHeight + 16 + 'px'; const over = lane.getBoundingClientRect().bottom - (innerHeight - box.offsetHeight) + 10; if (over > 0) page.scrollTop += over; }
    (set.querySelector('[aria-checked=true]') || set.firstChild).focus({ preventScroll: true });
  }
  // Si hay alguno pisado, el botón del canal lleva una luz.
  function light(b, id) { if (boardOf(id)) { b.dataset.pedal = id; b.classList.toggle('has-pedals', active(fxOf(id))); } }
  { const s = el('style'); s.id = 's936pdCss'; s.textContent = CSS; document.head.append(s); }
  root.Studio936Pedales = { boardOf, active, tail: (id, fx, bpm) => (boardOf(id) && active(fx) ? tail(boardOf(id), fx, bpm) : 0), tap, begin, refresh, offline, open, close, light, changed: () => { close(); refresh(); paint(); }, preset: (id, name) => preset(boardOf(id), name), names: (id) => Object.keys(BOARDS[boardOf(id)].presets) };
})(typeof window !== 'undefined' ? window : globalThis);
