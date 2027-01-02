// Baterías grabadas de verdad (js/baterias/). Las usan el ritmo de la app, el editor de batería y Cántalo.
// Cada batería se descarga por su lado, sin hacer fila con los demás instrumentos.
(function () {
  const BASE = new URL('baterias/', document.currentScript.src).href, V = '?v=7';
  const bufs = {}, loads = {}, last = {}, open = new WeakMap(), rooms = new WeakMap();
  const map = () => window.Studio936BateriasMapa || {};
  // Qué tan fuerte va cada pieza en la mezcla, en decibeles.
  const MIX = { kick: 1, snare: 0, aro: -5, hatClosed: -13, hatOpen: -11, tomHigh: -2, tomMid: -2, tomLow: -1, crash: -7, ride: -13, conga: -4, tumba: -3, bongo: -5, cowbell: -9, claves: -9, shaker: -13, guiro: -10, tambourine: -10, clap: -4,
    congaQuemado: -7, congaTapada: -13, bongoBajo: -5, bongoTapado: -14, timbal: -5, timbalBajo: -4, cascara: -12, campana: -7, llamador: -5, alegre: -2, alegreQuemado: -7, alegreTapado: -8, alegreBajo: -5, tambora: 0, tamboraPalo: -12, guacharaca: -10, guacharacaCorta: -10.5, maracon: -12, cajonGrave: 0, cajonAgudo: -3, cajonSuave: -13, palmaSeca: -8, palmaSorda: -12,
    yembeBajo: -5, yembe: -3, yembePalmada: -4, dundun: -2, sangban: -3, kenkeni: -5, hierro: -15, shekere: -12, agogo: -14, agogoBajo: -14, hablador: -6, cajaAbierto: -5, cajaQuemado: -8, cajaFondo: -4, cajaCanto: -8.5 };
  const PERC = ['conga', 'tumba', 'bongo', 'cowbell', 'claves', 'shaker', 'guiro', 'tambourine', 'clap'], LATIN = ['congaQuemado', 'congaTapada', 'bongoBajo', 'bongoTapado', 'timbal', 'timbalBajo', 'cascara', 'campana', 'llamador', 'alegre', 'alegreQuemado', 'alegreTapado', 'alegreBajo', 'tambora', 'tamboraPalo', 'guacharaca', 'guacharacaCorta', 'maracon'];
  // Los de la cumbia se sientan como en una rueda: cada tambor en su lado, la tambora al centro.
  const SIDE = { llamador: -.35, alegre: .28, alegreQuemado: .28, alegreTapado: .28, alegreBajo: .28, guacharaca: .55, guacharacaCorta: .55, maracon: -.6,
    yembeBajo: .08, yembe: .12, yembePalmada: .12, sangban: -.22, kenkeni: -.42, hierro: .45, shekere: -.55, agogo: .6, agogoBajo: .5, hablador: -.25, cajaAbierto: -.15, cajaQuemado: -.15, cajaFondo: -.15, cajaCanto: -.15 };
  const AFRICA = ['yembeBajo', 'yembe', 'yembePalmada', 'dundun', 'sangban', 'kenkeni', 'hierro', 'shekere', 'agogo', 'agogoBajo', 'hablador']; // los fabrica herramientas/africa.py
  const CAJA = ['cajaAbierto', 'cajaQuemado', 'cajaFondo', 'cajaCanto', 'guacharaca', 'guacharacaCorta']; // la caja vallenata y la guacharaca (herramientas/vallenata.py)
  const CAJON = ['cajonGrave', 'cajonAgudo', 'cajonSuave', 'palmaSeca', 'palmaSorda'], MACHINE = { urban: 'urbana', club: 'club' };
  // La batería «electrónica» sigue con su sonido de máquina: esa es su gracia.
  const fileOf = (lane, kit) => (CAJON.includes(lane) ? 'cajon' : CAJA.includes(lane) ? 'vallenata' : AFRICA.includes(lane) ? 'africa' : LATIN.includes(lane) ? 'latina' : MACHINE[kit] && map()[MACHINE[kit]]?.[lane] ? MACHINE[kit] : kit === 'electronic' ? null : PERC.includes(lane) ? 'percusion' : kit === 'rock' ? 'rock' : 'studio');

  function load(ctx, file) {
    if (!map()[file]) return Promise.reject(new Error('Batería desconocida'));
    if (!loads[file]) {
      loads[file] = fetch(BASE + file + '.mp3' + V).then((r) => { if (!r.ok) throw new Error('No cargó la batería ' + file); return r.arrayBuffer(); })
        .then((d) => new Promise((ok, no) => { const p = ctx.decodeAudioData(d, ok, no); if (p && p.then) p.then(ok, no); }))
        .then((buf) => {
          const x = buf.getChannelData(0), y = buf.numberOfChannels > 1 ? buf.getChannelData(1) : x, sr = buf.sampleRate, lanes = {};
          // Cada navegador corre el MP3 unos milisegundos: se busca dónde empieza de verdad cada golpe.
          Object.entries(map()[file]).forEach(([lane, layers]) => { lanes[lane] = layers.map((l) => l.map(([at, dur, gain]) => {
            let k = Math.max(0, Math.round((at - .05) * sr)); const end = Math.round((at + .1) * sr); while (k < end && Math.abs(x[k]) < .02 && Math.abs(y[k]) < .02) k++;
            const on = Math.max(0, k / sr - .001); return { on, dur: at + dur - on, gain };
          })); });
          bufs[file] = { buf, lanes };
        });
      loads[file].catch(() => { setTimeout(() => { delete loads[file]; }, 15000); });
    }
    return loads[file];
  }
  const loadKit = (ctx, kit) => Promise.all([fileOf('kick', kit), 'percusion', 'latina', map().cajon && 'cajon', map().vallenata && 'vallenata'].filter(Boolean).map((f) => load(ctx, f)));

  // Los tambores africanos pesan aparte: se traen solo cuando hay algo que los toca.
  const trae = (ctx, lanes) => Promise.all([lanes.some((l) => AFRICA.includes(l)) && 'africa', lanes.some((l) => /^(kick|snare|tom)/.test(l)) && 'studio'].filter(Boolean).map((f) => load(ctx, f)));

  function room(ctx, out) {
    let r = rooms.get(out); if (r) return r;
    const len = Math.floor(ctx.sampleRate * .7), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += .5 * ((Math.random() * 2 - 1) * Math.pow(1 - i / len, 4) - lp); d[i] = lp * .5; } }
    r = ctx.createConvolver(); r.buffer = ir; r.connect(out); rooms.set(out, r); return r;
  }
  // Un golpe. o: { vel (0 a 1), volume, when, kit, roomOut }. Devuelve cómo apagarlo, o null si todavía no cargó (y la pide).
  function hit(ctx, dest, lane, o) {
    if (lane === 'percussion') lane = PERC.includes(o.voice) || AFRICA.includes(o.voice) ? o.voice : 'conga';
    const file = fileOf(lane, o.kit); if (!file || !map()[file]) return null;
    const b = bufs[file]; if (!b || !b.lanes[lane]) { load(ctx, file).catch(() => {}); return null; }
    const soft = o.kit === 'soft', vel = Math.max(.03, Math.min(1, (o.vel == null ? .8 : o.vel) * (soft ? .72 : 1) * (.95 + Math.random() * .1)));
    const layers = b.lanes[lane], takes = layers[Math.min(layers.length - 1, Math.floor(Math.pow(vel, 1.15) * layers.length))], key = file + lane; let i = lane === 'guacharacaCorta' ? (takes.indexOf(last[key]) + 1) % takes.length : Math.floor(Math.random() * takes.length); // la guacharaca va una arriba y una abajo, no al azar
    if (takes.length > 1 && takes[i] === last[key]) i = (i + 1) % takes.length; const s = last[key] = takes[i];
    const when = Math.max(o.when || 0, ctx.currentTime), src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b.buf; src.playbackRate.value = .992 + Math.random() * .016;
    g.gain.value = s.gain * Math.pow(10, (MIX[lane] || 0) / 20) * Math.pow(vel, 1.25) * (o.volume == null ? 1 : o.volume);
    let end = src; if (soft) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; src.connect(lp); end = lp; }
    if (SIDE[lane] && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = SIDE[lane]; end.connect(p); end = p; }
    end.connect(g); g.connect(dest); if (o.roomOut && !MACHINE[o.kit]) { const w = ctx.createGain(); w.gain.value = file === 'rock' ? .16 : .1; g.connect(w); w.connect(room(ctx, o.roomOut)); }
    src.start(when, s.on, s.dur);
    const h = { src, stop(t) { try { g.gain.setTargetAtTime(0, t, .02); src.stop(t + .15); } catch (_) {} } };
    // El pie cierra el platillo: un golpe cerrado calla al abierto. Cada loop (aparte) tiene sus propios platillos.
    if (lane === 'hatClosed' || lane === 'hatOpen') { const all = open.get(ctx) || open.set(ctx, {}).get(ctx), k = o.aparte || '', was = all[k]; if (was && was.when < when) was.h.stop(when); all[k] = lane === 'hatOpen' ? { h, when } : null; }
    return h;
  }
  const NOTE = { 36: 'kick', 38: 'snare', 37: 'aro', 42: 'hatClosed', 46: 'hatOpen', 45: 'tomMid', 48: 'tomHigh', 41: 'tomLow', 39: 'clap', 49: 'crash', 51: 'ride', 56: 'cowbell', 63: 'conga', 64: 'tumba', 60: 'bongo', 70: 'shaker', 73: 'guiro', 75: 'claves', 54: 'tambourine', 62: 'congaQuemado', 61: 'bongoBajo', 65: 'timbal', 66: 'timbalBajo', 74: 'guacharaca', 69: 'maracon', 71: 'palmaSorda', 72: 'palmaSeca', 76: 'cajonAgudo', 77: 'cajonGrave', 78: 'cajonSuave' };
  window.Studio936Bateria = { load, loadKit, trae, hit, NOTE, ready: (f) => !!bufs[f] };

  // En la app: se trae al primer toque, para que el ritmo ya empiece con la batería de verdad.
  if (!window.CantaloMotor) addEventListener('pointerdown', () => setTimeout(() => { const ctx = window.__studio936AudioCtx; if (ctx) loadKit(ctx, 'studio').catch(() => {}); }, 400), { once: true });
})();
