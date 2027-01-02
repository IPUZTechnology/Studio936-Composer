// La energía de la canción: el bombeo con el bombo, los cambios dibujados en el tiempo y la «Subida y caída».
// Primero las cuentas (se prueban en pruebas/energia.prueba.js), después el sonido, que usa la orquesta (js/orquesta.js), y al final la puerta de la pantalla (energia/).
// Lo que se guarda va dentro de la orquesta, así viaja con la canción:
//   bombeo: { f, largo, quien: { bajo, tu, acomp, adorno, colchon, efectos }, sigue: 'bombo' o 'tiempos' }. Sin él, suena el empuje de siempre de lo electrónico.
//   club: la batería de club en vez de la del estilo.
//   golpes: { parte: { receta, largo (compases de subida), redoble, barrido, tono, filtro, bombo, silencio, golpe, cae } }. La parte es donde pega.
//   lineas: { parte: { 'músico:qué': [[compás, 0 a 1], …] } }
(function (root) {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, geo = (a, b, k) => a * Math.pow(b / a, k), ease = (k) => k * k * (3 - 2 * k);
  // bombo: en qué punto de la subida se va el bombo (1: no se va). silencio: semicorcheas calladas antes del golpe.
  const RECETAS = {
    club: { redoble: .75, barrido: .7, tono: .45, filtro: .75, bombo: .5, silencio: 4, golpe: .85, cae: .6 },
    festival: { redoble: 1, barrido: .9, tono: .9, filtro: .9, bombo: .5, silencio: 8, golpe: 1, cae: .75 },
    oscuro: { redoble: .35, barrido: .65, tono: 0, filtro: .9, bombo: .75, silencio: 4, golpe: 1, cae: .9 },
    suave: { redoble: 0, barrido: .35, tono: 0, filtro: .6, bombo: 1, silencio: 0, golpe: .35, cae: .3 }
  };
  const BOMBEOS = { suave: { f: .38, largo: .45 }, fuerte: { f: .72, largo: .6 }, extremo: { f: .96, largo: .8 } };
  const QUIEN = { bajo: 1, tu: 1, acomp: 1, adorno: 1, colchon: 1, efectos: 1, loops: 1, loopsRitmo: 0 };
  // Qué se puede dibujar: [nombre, valor de descanso]
  const QUE = { filtro: ['Filtro', 1], volumen: ['Volumen', 1], eco: ['Eco', 0], sala: ['Espacio', 0] };
  const OPEN = 20000, LOW = 20;
  const alive = (m) => !!m && !!(m.bombeo || m.club || Object.keys(m.golpes || {}).length || Object.values(m.lineas || {}).some((l) => Object.values(l).some((p) => p.length)));
  // Deja solo lo que sirve: lo que llega de una canción guardada puede venir roto.
  function clean(m) {
    const out = {}, num = (x, d, a = 0, b = 1) => (Number.isFinite(x) ? clamp(x, a, b) : d); if (!m || typeof m !== 'object') return out;
    if (m.club) out.club = 1;
    if (m.bombeo && typeof m.bombeo === 'object') out.bombeo = { f: num(m.bombeo.f, .7), largo: num(m.bombeo.largo, .6), quien: Object.fromEntries(Object.keys(QUIEN).map((r) => [r, (m.bombeo.quien?.[r] ?? QUIEN[r]) ? 1 : 0])), sigue: m.bombeo.sigue === 'tiempos' ? 'tiempos' : 'bombo' };
    for (const [k, g] of Object.entries(m.golpes || {})) if (g && typeof g === 'object') { const receta = RECETAS[g.receta] ? g.receta : 'club', R = RECETAS[receta]; (out.golpes = out.golpes || {})[k] = { receta, largo: Math.round(num(g.largo, 4, 1, 16)), ...Object.fromEntries(Object.keys(R).map((q) => [q, q === 'silencio' ? Math.round(num(g[q], R[q], 0, 16)) : num(g[q], R[q])])) }; }
    for (const [k, l] of Object.entries(m.lineas || {})) for (const [t, p] of Object.entries(l || {})) { const q = QUE[t.split(':')[1]], pts = q && Array.isArray(p) ? p.filter((x) => Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1])).map((x) => [Math.max(0, x[0]), clamp(x[1], 0, 1)]).sort((a, b) => a[0] - b[0]) : []; if (pts.length) ((out.lineas = out.lineas || {})[k] = out.lineas[k] || {})[t] = pts; }
    return out;
  }
  // Dónde va la canción. parts: [{ key, bars }] en orden; here: { key, turn, turns, at (semicorcheas desde que empezó la parte) }; pasos: semicorcheas de un compás.
  function lugar(m, parts, here, pasos = 16) {
    const i = parts.findIndex((p) => p.key === here.key), P = parts[i], out = { key: here.key, x: here.at, pasos, sube: null, cae: null }; if (!P) return out;
    const total = P.bars * pasos, last = (here.turn || 1) >= (here.turns || 1), next = last && parts[i + 1], g = next && m.golpes?.[next.key];
    if (g) { const L = Math.min(g.largo, P.bars) * pasos; if (here.at >= total - L) out.sube = { g, L, from: total - L, drop: next.key, end: total - Math.min(g.silencio, L - 4) }; }
    const c = m.golpes?.[here.key]; if (c && (here.turn || 1) === 1 && i > 0) out.cae = { g: c };
    return out;
  }
  const linea = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return b[0] === a[0] ? b[1] : mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return pts[pts.length - 1][1]; };
  const corte = (v) => (v >= .995 ? OPEN : geo(110, OPEN, v));
  // Cómo está cada músico en la semicorchea x de la parte. role «aire»: los ecos y la sala de todos.
  function estado(m, L, role, x) {
    const s = { lp: OPEN, hp: LOW, vol: 1, eco: 0, sala: 0 }, D = m.lineas?.[L.key] || {};
    for (const who of role === 'aire' ? ['todos'] : ['todos', role]) { const at = (q) => { const p = D[who + ':' + q]; return p?.length ? linea(p, x / L.pasos) : null; }; let v; if ((v = at('filtro')) != null) s.lp = Math.min(s.lp, corte(v)); if ((v = at('volumen')) != null) s.vol *= v; if ((v = at('eco')) != null) s.eco = Math.max(s.eco, v); if ((v = at('sala')) != null) s.sala = Math.max(s.sala, v); }
    if (L.cae && role !== 'aire' && role !== 'efectos' && role !== 'drums') s.vol *= 1 + .15 * L.cae.g.golpe; // después del golpe, todos más grandes
    const S = L.sube; if (!S || x < S.from || role === 'efectos') return s;
    const q = clamp((x - S.from) / (S.end - S.from), 0, 1), f = S.g.filtro;
    if (role === 'bajo') { s.hp = geo(LOW, 30 + 260 * f, ease(q)); if (S.g.bombo < 1) s.vol *= 1 - f * ease(clamp((q - S.g.bombo + .1) / .25, 0, 1)); }
    else if (role === 'drums' || role === 'perc' || role === 'raspa' || role === 'loopsRitmo') s.hp = geo(LOW, 30 + 520 * f, clamp(q * 1.6 - .6, 0, 1));
    else { s.lp = Math.min(s.lp, geo(OPEN * Math.pow(.05, f), OPEN, Math.pow(q, .8))); s.hp = geo(LOW, 30 + 470 * f, ease(q)); s.sala = Math.max(s.sala, .3 * f * q); s.eco = Math.max(s.eco, .2 * f * q * q); s.vol *= 1 - .32 * f * ease(q); }
    if (x >= S.end && role !== 'aire') s.vol = 0;
    return s;
  }
  // Qué piezas de la batería se callan en la subida.
  function calla(L, lane, x) {
    const S = L.sube; if (!S || x < S.from) return false; if (x >= S.end) return true; const q = (x - S.from) / (S.end - S.from), g = S.g;
    if (lane === 'kick') return q >= g.bombo; if (lane === 'snare' || lane === 'clap') return g.redoble > 0 && q >= .5; return g.bombo < 1 && q >= .75 && !/^hat|shaker/.test(lane);
  }
  // El redoble: cada vez más seguido. Devuelve los golpes de esta semicorchea: [[fracción del paso, fuerza]].
  function redoble(L, x) {
    const S = L.sube; if (!S || x < S.from || x >= S.end || !S.g.redoble) return []; const left = S.end - x, n = S.end - S.from, q = (x - S.from) / n, v = S.g.redoble * mix(.3, 1, q * q), at = x - S.from, accent = at % 4 === 0 ? 1 : .8;
    if (q < .5) return at % 4 === 0 ? [[0, v]] : []; if (q < .75) return at % 2 === 0 ? [[0, v * accent]] : []; if (left <= 4 && S.g.redoble > .5) return [[0, v], [.5, v * .8]]; return [[0, v * accent]];
  }
  // La curva del bombeo: [[segundos, nivel]], desde el golpe del bombo hasta que el músico vuelve. Vuelve un poco más fuerte, para que bombear no lo deje atrás. gap: lo que falta para el bombo siguiente.
  function curva(b, gap) { const top = 1 + .3 * b.f, low = top * (1 - b.f), hold = .012 + .05 * b.largo, end = Math.max(hold + .04, gap * (.42 + .5 * b.largo)), out = [[hold, low]]; for (let i = 1; i <= 8; i++) out.push([mix(hold, end, i / 8), mix(low, top, ease(i / 8))]); return out; }
  const nuevo = (receta, bars) => ({ receta, largo: Math.max(1, Math.min(bars, receta === 'festival' ? 8 : bars >= 8 && receta !== 'suave' ? 8 : 4)), ...RECETAS[receta] });
  const CUENTAS = { RECETAS, BOMBEOS, QUIEN, QUE, alive, clean, lugar, linea, corte, estado, calla, redoble, curva, nuevo };
  if (typeof module !== 'undefined' && module.exports) { module.exports = CUENTAS; return; }

  // ── Sonido ──
  const noises = new WeakMap(), rooms = {}, G = (c, v) => { const g = c.createGain(); g.gain.value = v; return g; }, join = (...n) => n.reduce((a, b) => (a.connect(b), b));
  const filter = (c, type, hz, q = .7) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
  function noise(c) { let b = rooms['n' + c.sampleRate]; if (!b) { b = rooms['n' + c.sampleRate] = new AudioBuffer({ numberOfChannels: 2, length: c.sampleRate * 3, sampleRate: c.sampleRate }); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } return b; }
  function hall(c) { let b = rooms['h' + c.sampleRate]; if (!b) { const n = Math.floor(c.sampleRate * 2.8); b = rooms['h' + c.sampleRate] = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: c.sampleRate }); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const e = Math.pow(1 - i / n, 3); lp += (.25 + .5 * e) * ((Math.random() * 2 - 1) * e - lp); d[i] = lp * .6; } } } return b; }
  // Los eslabones que se le suman a cada músico: filtro, volumen dibujado y bombeo.
  function cadena(c) { const lp = filter(c, 'lowpass', OPEN, .9), hp = filter(c, 'highpass', LOW, .7), vol = G(c, 1), duck = G(c, 1); join(lp, hp, vol); return { lp, hp, vol, duck, was: {} }; }
  // Los ecos y la sala de todos, en una sola salida que también bombea.
  function aire(c, bpm) {
    const A = { ...cadena(c), eco: G(c, 1), sala: G(c, 1) }, d1 = c.createDelay(2), d2 = c.createDelay(2), back = G(c, .46), cut = filter(c, 'highpass', 320), soft = filter(c, 'lowpass', 6500), l = c.createStereoPanner(), r = c.createStereoPanner(), v = c.createConvolver(), low = filter(c, 'highpass', 220); l.pan.value = -.7; r.pan.value = .7; d1.delayTime.value = d2.delayTime.value = Math.min(1.9, 45 / bpm); v.buffer = hall(c);
    join(A.eco, cut, soft, d1, l, A.duck); join(d1, d2, r, A.duck); join(d2, back, d1); join(A.sala, low, v, A.duck); A.vol.connect(A.duck); return A;
  }
  // Lleva un valor de a hasta b en una semicorchea, sin chasquidos y sin repetir lo que ya está puesto.
  function lleva(n, name, param, a, b, t, six, exp) { if (n.was[name] === a && a === b) return; const r = exp ? 'exponentialRampToValueAtTime' : 'linearRampToValueAtTime'; if (n.was[name] === undefined) param.setValueAtTime(a, t); else if (Math.abs(n.was[name] - a) > 1e-4) { param.setValueAtTime(n.was[name], t); param[r](a, t + .006); } else param.setValueAtTime(a, t); param[r](b, t + six); n.was[name] = b; }
  function mueve(n, a, b, t, six, sends) { lleva(n, 'lp', n.lp.frequency, a.lp, b.lp, t, six, 1); lleva(n, 'hp', n.hp.frequency, a.hp, b.hp, t, six, 1); lleva(n, 'vol', n.vol.gain, a.vol, b.vol, t, six); if (sends) { lleva(n, 'eco', n.eco.gain, a.eco * .8, b.eco * .8, t, six); lleva(n, 'sala', n.sala.gain, a.sala * .9, b.sala * .9, t, six); } }
  function bombea(n, b, k, t, gap) { const p = n.duck.gain, c = curva({ f: b.f * k, largo: b.largo }, gap); try { p.cancelScheduledValues(t); } catch (_) {} p.setTargetAtTime(c[0][1], t, .0025); p.setValueAtTime(c[0][1], t + c[0][0]); c.slice(1).forEach(([s, v]) => p.linearRampToValueAtTime(v, t + s)); }
  // El barrido y el tono que suben. from: en qué punto de la subida se empieza a oír (si se arranca a la mitad). Devuelve cómo callarlo.
  function sube(c, out, g, o) {
    const t = o.when, dur = o.dur, z = t + dur * (1 - o.from), q0 = o.from, src = [], all = G(c, 1), line = (p, a, b, exp, pow = 1) => { const f = (q) => (exp ? geo(a, b, Math.pow(q, pow)) : mix(a, b, Math.pow(q, pow))), N = 12; p.setValueAtTime(f(q0), t); for (let i = 1; i <= N; i++) { const q = mix(q0, 1, i / N); p[exp ? 'exponentialRampToValueAtTime' : 'linearRampToValueAtTime'](f(q), t + dur * (q - q0)); } }; all.connect(out);
    if (g.barrido) { const s = c.createBufferSource(), bp = filter(c, 'bandpass', 400, 1.1), hp = filter(c, 'highpass', 200), e = G(c, 0), trem = G(c, 1), lfo = c.createOscillator(), deep = G(c, 0); s.buffer = noise(c); s.loop = true; line(bp.frequency, 380, 8200, true); line(hp.frequency, 180, 2400, true); line(e.gain, .0, .62 * g.barrido, false, 1.7); lfo.type = 'triangle'; lfo.frequency.value = o.bpm / 30; line(deep.gain, 0, .34, false, 2); join(lfo, deep); deep.connect(trem.gain); join(s, bp, hp, trem, e, all); src.push(s, lfo); }
    if (g.tono) { const e = G(c, 0), lp = filter(c, 'lowpass', 900, 3), hp = filter(c, 'highpass', 220); line(e.gain, .0, .15 * g.tono, false, 1.5); line(lp.frequency, 700, 9000, true); join(lp, hp, e, all); [[-11, -.7], [0, 0], [9, .7], [1204, .3]].forEach(([cents, side]) => { const s = c.createOscillator(), p = c.createStereoPanner(); s.type = 'sawtooth'; s.detune.value = cents; p.pan.value = side; const hz = 440 * Math.pow(2, (57 + ((o.root - 9 + 12) % 12) - 69) / 12); line(s.frequency, hz, hz * 2, true, 1.6); join(s, p, lp); src.push(s); }); }
    all.gain.setValueAtTime(1, z); all.gain.linearRampToValueAtTime(0, z + .03); src.forEach((s) => { s.start(t); s.stop(z + .05); }); if (src[0]) src[0].onended = () => { try { all.disconnect(); } catch (_) {} };
    return { send: all, stop(at) { try { all.gain.cancelScheduledValues(at); all.gain.setTargetAtTime(0, at, .02); src.forEach((s) => s.stop(at + .15)); } catch (_) {} } };
  }
  // El golpe: un bombo muy grave que se hunde, el estallido y, si se pide, el barrido que baja.
  function golpe(c, out, g, o) {
    const t = o.when;
    if (g.golpe) { const b = c.createOscillator(), e = G(c, 0), sh = c.createWaveShaper(), w = new Float32Array(513); for (let i = 0; i < 513; i++) w[i] = Math.tanh((i / 256 - 1) * 1.8); sh.curve = w; b.frequency.setValueAtTime(120, t); b.frequency.exponentialRampToValueAtTime(41, t + .16); b.frequency.exponentialRampToValueAtTime(30, t + 1.6); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.34 * g.golpe, t + .003); e.gain.setTargetAtTime(0, t + .12, .34); join(b, e, sh, out); b.start(t); b.stop(t + 2.4);
      const s = c.createBufferSource(), lp = filter(c, 'lowpass', 11000), hp = filter(c, 'highpass', 500), n = G(c, 0); s.buffer = noise(c); lp.frequency.setValueAtTime(12000, t); lp.frequency.exponentialRampToValueAtTime(900, t + 1.5); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(.3 * g.golpe, t + .002); n.gain.setTargetAtTime(0, t + .01, .3); join(s, lp, hp, n); n.connect(out); if (o.room) n.connect(o.room); s.start(t); s.stop(t + 2.6); s.onended = () => { try { sh.disconnect(); n.disconnect(); } catch (_) {} }; }
    if (g.cae) { const s = c.createBufferSource(), bp = filter(c, 'bandpass', 6000, .9), e = G(c, 0), d = 480 / o.bpm; s.buffer = noise(c); s.loop = true; bp.frequency.setValueAtTime(7500, t); bp.frequency.exponentialRampToValueAtTime(260, t + d); e.gain.setValueAtTime(.3 * g.cae, t); e.gain.linearRampToValueAtTime(0, t + d); join(s, bp, e, out); s.start(t, 1); s.stop(t + d + .02); s.onended = () => { try { e.disconnect(); } catch (_) {} }; }
  }
  // Un golpe del redoble: caja y palma de la batería de club, o la fabricada si no ha cargado. tone: 0 a 1, qué tanto ha subido.
  function caja(c, out, v, when) { const B = root.Studio936Bateria, S = root.Studio936Sintes; ['snare', 'clap'].forEach((lane, i) => { const k = { vel: v, volume: i ? .5 : .8, when, kit: 'club' }; if (!(B && B.hit(c, out, lane, k))) S && S.drum(c, out, lane, { ...k, volume: k.volume * .6 }); }); }

  // ── La puerta de la pantalla ──
  const V = '?v=3'; let loading = null, isOpen = false, back = null;
  const load = () => loading || (loading = new Promise((ok, no) => { const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'energia/energia.css' + V; js.src = 'energia/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css); }));
  async function open() { if (isOpen) return; isOpen = true; back = document.activeElement; try { await load(); if (isOpen) root.Studio936EnergiaApp.open(); } catch (_) { isOpen = false; root.Studio936TrackRecorder?.say?.('No pude abrir esta parte. Revisa el internet y prueba otra vez.'); } }
  function close() { if (!isOpen) return; isOpen = false; root.Studio936EnergiaApp?.close(); if (back?.isConnected) back.focus({ preventScroll: true }); back = null; }
  function button() { const b = document.createElement('button'); b.type = 'button'; b.className = 's936-ch-export s936-ch-energia'; b.title = 'Energía: subida y caída, bombeo y cambios dibujados'; b.setAttribute('aria-label', 'Energía'); b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18c6 0 8-3 10-13v13h8"/></svg><span>Energía</span>'; b.onclick = open; return b; }
  root.Studio936Energia = Object.assign({ cadena, aire, mueve, bombea, sube, golpe, caja, open, close, button, isOpen: () => isOpen }, CUENTAS);
})(typeof window !== 'undefined' ? window : globalThis);
