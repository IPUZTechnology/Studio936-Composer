// El sintetizador de la persona: un sonido es una lista corta de perillas (0 a 1) que se guarda con la canción, y lo toca cualquier músico de la banda.
// Primero las cuentas (se prueban en pruebas/sintetizador.prueba.js), después el sonido y al final la puerta de la pantalla (sintetizador/). También vive aquí el arpegiador.
(function (root) {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const ONDAS = { sierra: 'Sierra', cuadrada: 'Cuadrada', triangulo: 'Triángulo', seno: 'Suave' }, FILTROS = { bajo: 'Deja los graves', banda: 'Deja el medio', alto: 'Deja los agudos' }, DESTINOS = { filtro: 'El brillo', tono: 'El tono', volumen: 'El volumen' };
  // Cuánto dura una vuelta del movimiento, en tiempos (negras).
  const VUELTAS = [[16, '4 compases'], [4, '1 compás'], [2, '2 tiempos'], [1, '1 tiempo'], [.5, 'Medio tiempo'], [1 / 3, 'Tresillo'], [.25, 'Un cuarto']];
  // Lo que trae un sonido nuevo. brillo, filo, golpe y cae son el filtro; entrada, caida, sostiene y suelta, el volumen.
  const BASE = { onda: 'sierra', onda2: 'cuadrada', mezcla: 0, octava2: 0, separa: .1, grosor: .3, sub: 0, ruido: 0, metal: 0, filtro: 'bajo', brillo: .6, filo: .15, golpe: .3, cae: .35, entrada: 0, caida: .4, sostiene: .7, suelta: .2, mueve: 0, vuelta: 1, que: 'filtro', calor: 0, coro: 0, eco: 0, sala: .15, resbala: 0, octava: 0 };
  const P = (nombre, para, x) => ({ nombre, para, ...BASE, ...x });
  // Sonidos de partida, hechos aquí. para: a qué músico le quedan.
  const PARTIDA = {
    bajoGordo: P('Bajo gordo', 'bajo', { grosor: .34, sub: .6, brillo: .3, filo: .25, golpe: .4, cae: .25, sostiene: .6, suelta: .08, calor: .35, sala: 0 }),
    bajoElastico: P('Bajo elástico', 'bajo', { onda: 'cuadrada', grosor: 0, sub: .5, brillo: .16, filo: .55, golpe: .62, cae: .28, caida: .3, sostiene: .2, suelta: .06, calor: .3, resbala: .25, sala: 0 }),
    bajoLiquido: P('Bajo líquido', 'bajo', { grosor: 0, brillo: .22, filo: .82, golpe: .55, cae: .22, caida: .25, sostiene: .35, suelta: .05, calor: .5, resbala: .4, sala: 0, eco: .08 }),
    bajoOscuro: P('Bajo oscuro', 'bajo', { onda2: 'sierra', mezcla: .5, separa: .45, grosor: .34, sub: .7, brillo: .36, filo: .1, golpe: .1, sostiene: 1, suelta: .12, mueve: .3, vuelta: 1, calor: .45, sala: 0 }),
    bajoQueHabla: P('Bajo que habla', 'bajo', { onda: 'cuadrada', onda2: 'sierra', mezcla: .5, grosor: .34, sub: .7, brillo: .36, filo: .6, golpe: 0, sostiene: 1, suelta: .08, mueve: .62, vuelta: 4, calor: .6, sala: 0 }),
    festival: P('Festival', 'acomp', { grosor: 1, onda2: 'sierra', mezcla: .35, octava2: 1, brillo: .8, filo: .05, golpe: .25, cae: .4, sostiene: .8, suelta: .28, sala: .45, eco: .15 }),
    golpeHouse: P('Golpe de house', 'acomp', { onda2: 'cuadrada', mezcla: .35, grosor: .34, brillo: .36, filo: .3, golpe: .6, cae: .22, caida: .22, sostiene: .1, suelta: .14, calor: .2, sala: .35, eco: .2 }),
    organoClub: P('Órgano de club', 'acomp', { onda: 'seno', onda2: 'triangulo', mezcla: .5, octava2: 1, grosor: 0, metal: .18, brillo: .7, golpe: .2, cae: .1, caida: .3, sostiene: .45, suelta: .08, calor: .3, sala: .2 }),
    corte: P('Cortado', 'acomp', { grosor: .67, brillo: .62, golpe: 0, sostiene: 1, suelta: .1, mueve: 1, vuelta: 6, que: 'volumen', sala: .35, eco: .15 }),
    gotas: P('Gotas', 'adorno', { onda: 'cuadrada', grosor: .34, brillo: .4, filo: .35, golpe: .62, cae: .18, caida: .2, sostiene: 0, suelta: .2, sala: .35, eco: .5 }),
    vidrio: P('Vidrio', 'adorno', { onda: 'seno', grosor: 0, metal: .6, brillo: .9, golpe: 0, caida: .5, sostiene: 0, suelta: .4, coro: .4, sala: .5, eco: .3 }),
    lider: P('Líder de trance', 'adorno', { grosor: .67, onda2: 'cuadrada', mezcla: .3, octava2: -1, brillo: .74, filo: .2, golpe: .25, sostiene: .85, suelta: .36, resbala: .3, calor: .2, sala: .35, eco: .4 }),
    silbido: P('Silbido', 'adorno', { onda: 'triangulo', grosor: 0, brillo: .6, golpe: 0, sostiene: 1, suelta: .38, entrada: .18, mueve: .22, vuelta: 5, que: 'tono', resbala: .45, sala: .5, eco: .35 }),
    colchonTibio: P('Colchón tibio', 'colchon', { grosor: .67, onda2: 'sierra', mezcla: .4, separa: .25, brillo: .5, filo: .05, golpe: 0, entrada: .6, sostiene: 1, suelta: .6, coro: .5, mueve: .2, vuelta: 0, sala: .55 }),
    olas: P('Olas', 'colchon', { grosor: 1, brillo: .46, filo: .3, golpe: 0, entrada: .5, sostiene: 1, suelta: .55, mueve: .6, vuelta: 1, sala: .5, eco: .2 }),
    aire: P('Aire', 'colchon', { onda: 'triangulo', grosor: .67, ruido: .3, brillo: .72, filo: .15, golpe: 0, entrada: .68, sostiene: 1, suelta: .65, coro: .6, mueve: .25, vuelta: 0, sala: .6 })
  };
  const ENTEROS = { vuelta: [0, VUELTAS.length - 1], octava2: [-2, 2], octava: [-2, 2] }, ELEGIR = { onda: ONDAS, onda2: ONDAS, filtro: FILTROS, que: DESTINOS }, esMio = (id) => typeof id === 'string' && /^mio[\w-]{1,24}$/.test(id);
  // Deja solo lo que sirve: una canción guardada puede venir rota.
  function clean(p) {
    p = p && typeof p === 'object' ? p : {}; const out = { nombre: String(p.nombre || 'Mi sonido').slice(0, 40), para: ['bajo', 'acomp', 'adorno', 'colchon'].includes(p.para) ? p.para : 'acomp' };
    for (const [k, d] of Object.entries(BASE)) out[k] = ELEGIR[k] ? (ELEGIR[k][p[k]] ? p[k] : d) : !Number.isFinite(p[k]) ? d : ENTEROS[k] ? Math.round(clamp(p[k], ...ENTEROS[k])) : clamp(p[k], 0, 1);
    if (Number.isFinite(p.par)) out.par = clamp(p.par, .05, 8); return out;
  }
  const cleanAll = (l) => Object.fromEntries(Object.entries(l && typeof l === 'object' ? l : {}).filter(([id, p]) => esMio(id) && p && typeof p === 'object').slice(0, 40).map(([id, p]) => [id, clean(p)]));
  const corte = (v) => 60 * Math.pow(300, v), tiempos = (p) => ({ a: .002 + 2 * p.entrada ** 3, d: .03 + 2.4 * p.caida ** 2.5, r: .012 + 1.4 * p.suelta ** 2.5, fd: .015 + 1.6 * p.cae ** 2.5 }), voces = (p) => 1 + 2 * Math.round(p.grosor * 3);
  // «Sorpréndeme»: al azar, pero siempre dentro de lo que le queda al músico.
  function azar(para, r = Math.random) {
    const like = Object.values(PARTIDA).filter((x) => x.para === para), a = like[Math.floor(r() * like.length)], b = like[Math.floor(r() * like.length)], out = { ...a }; Object.keys(BASE).forEach((k) => { if (ELEGIR[k] || ENTEROS[k]) { if (r() < .4) out[k] = b[k]; } else out[k] = clamp(a[k] + (b[k] - a[k]) * r() + (r() - .5) * .22 * (a[k] || b[k] ? 1 : 0), 0, 1); });
    if (para !== 'bajo') { out.sub = Math.min(out.sub, .2); } out.brillo = Math.max(out.brillo, para === 'bajo' ? .14 : .3); if (out.sostiene < .15) out.caida = Math.max(.16, out.caida); out.octava = 0; out.nombre = 'Sorpresa'; delete out.par; return clean(out);
  }

  // ── El arpegiador ── a: { modo, paso (semicorcheas), octavas, largo, patron (una letra por nota: 0 calla, 1 suena, 2 acento) }.
  const MODOS = { sube: 'Sube', baja: 'Baja', vaiven: 'Sube y baja', azar: 'Al azar', juntas: 'Todas juntas' }, PASOS = [[4, 'Negras'], [2, 'Corcheas'], [4 / 3, 'Tresillos'], [1, 'Semicorcheas'], [.5, 'Fusas']], ARPEGIO = { modo: 'sube', paso: 1, octavas: 2, largo: .5, patron: '2111211121112111' };
  function cleanArp(a) { if (!a || typeof a !== 'object') return null; const near = PASOS.reduce((m, [x]) => (Math.abs(x - a.paso) < Math.abs(m - a.paso) ? x : m), 1), pat = String(a.patron || '').replace(/[^012]/g, '').slice(0, 16); return { modo: MODOS[a.modo] ? a.modo : 'sube', paso: near, octavas: Math.round(clamp(Number(a.octavas) || 1, 1, 3)), largo: clamp(Number.isFinite(a.largo) ? a.largo : .5, 0, 1), patron: /[12]/.test(pat) ? pat.padEnd(16, '0') : ARPEGIO.patron }; }
  function fila(a, notas) { const up = [...new Set(notas)].sort((x, y) => x - y), all = Array.from({ length: a.octavas }, (_, o) => up.map((m) => m + 12 * o)).flat(); return a.modo === 'baja' ? all.reverse() : a.modo === 'vaiven' && all.length > 2 ? [...all, ...all.slice(1, -1).reverse()] : all; }
  // Lo que suena en la semicorchea «at» (desde que empezó la parte). since: desde que empezó el acorde. Devuelve [{ midi, dur, vel, at }], en semicorcheas.
  function arpegio(a, notas, at, since) {
    const out = [], n = a.patron.length, on = (k) => a.patron[((k % n) + n) % n], F = fila(a, notas), first = Math.ceil((at - since) / a.paso - 1e-6); if (!F.length) return out;
    for (let k = Math.ceil(at / a.paso - 1e-6); k * a.paso < at + 1 - 1e-6; k++) {
      const g = on(k); if (g === '0') continue; let i = 0; for (let j = first; j < k; j++) if (on(j) !== '0') i++;
      const play = a.modo === 'juntas' ? F : [F[a.modo === 'azar' ? Math.floor(Math.abs(Math.sin((k + 1) * 12.9898) * 43758.5453) % 1 * F.length) : i % F.length]];
      play.forEach((midi) => out.push({ midi, at: Math.max(0, k * a.paso - at), dur: a.paso * (.16 + .9 * a.largo), vel: (g === '2' ? .78 : .5) * (a.modo === 'juntas' ? .8 : 1) }));
    }
    return out;
  }
  const CUENTAS = { BASE, PARTIDA, ONDAS, FILTROS, DESTINOS, VUELTAS, MODOS, PASOS, ARPEGIO, esMio, clean, cleanAll, cleanArp, corte, tiempos, voces, azar, arpegio, fila };
  if (typeof module !== 'undefined' && module.exports) { module.exports = CUENTAS; return; }

  // ── Sonido ──
  const S = () => root.Studio936Sintes, waves = new WeakMap(), curves = {}, last = new WeakMap(); let mios = {}, noise = null;
  // Cada voz arranca en otro punto de su onda: así muchas juntas suenan anchas desde el primer instante y no dan un golpe.
  function wave(c, name, turn) {
    let w = waves.get(c); if (!w) waves.set(c, w = {}); const k = name + turn; if (w[k]) return w[k]; const N = name === 'seno' ? 2 : 900, re = new Float32Array(N), im = new Float32Array(N), ph = Math.PI * 2 * ((turn * .381966) % 1);
    for (let n = 1; n < N; n++) { const b = name === 'seno' ? 1 : name === 'sierra' ? .64 / n * (n % 2 ? 1 : -1) : n % 2 ? (name === 'cuadrada' ? .9 / n : 1 / (n * n) * (n % 4 === 1 ? 1 : -1)) : 0; im[n] = b * Math.cos(n * ph); re[n] = b * Math.sin(n * ph); }
    return (w[k] = c.createPeriodicWave(re, im, { disableNormalization: true }));
  }
  const curve = (k) => { k = Math.round(k * 20) / 20; if (!curves[k]) { const w = curves[k] = new Float32Array(1025); for (let i = 0; i < 1025; i++) w[i] = Math.tanh((i / 512 - 1) * k + .08 * (k > 1 ? 1 : 0)) - Math.tanh(.08 * (k > 1 ? 1 : 0)); } return curves[k]; };
  // Una nota. x: el sonido. o: lo mismo que recibe js/sintes.js ({ midi, dur, vel, volume, when, roomOut, bpm }).
  function nota(c, dest, x, o) {
    const T = tiempos(x), t = Math.max(o.when || 0, c.currentTime), dur = Math.max(.04, o.dur), end = t + dur, off = end + Math.min(8, T.r * 6) + .03, v = clamp(o.vel, .05, 1), f = hz(o.midi + 12 * x.octava), src = [], tuned = [], bpm = o.bpm || root.Studio936AppBridge?.getBpm?.() || 110, level = .22 * (x.par || 1) * (o.volume == null ? v : o.volume);
    const G = (k, to) => { const g = c.createGain(); g.gain.value = k; if (to) g.connect(to); return g; }, side = (p, to) => { const n = c.createStereoPanner(); n.pan.value = p; n.connect(to); return n; }, osc = (w, freq, cents, to) => { const s = c.createOscillator(); if (w) s.setPeriodicWave(w); s.frequency.value = freq; s.detune.value = cents || 0; if (to) s.connect(to); src.push(s); return s; };
    const mix = G(1), n = voces(x), spread = n > 1 ? 7 + 24 * x.grosor : 0, one = Math.cos(x.mezcla * Math.PI / 2), two = Math.sin(x.mezcla * Math.PI / 2);
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = one / Math.sqrt(n) * (1 - .25 * Math.abs(u)), to = G(a, u ? side(u * .85, mix) : mix); tuned.push(osc(wave(c, x.onda, n > 1 ? i + 1 + (o.midi % 5) : 0), f, Math.sign(u) * Math.pow(Math.abs(u), 1.3) * spread + (n > 1 ? Math.random() * 3 - 1.5 : 0), to)); }
    if (x.mezcla > .01) [-1, 1].forEach((u) => tuned.push(osc(wave(c, x.onda2, 3 + u), f * Math.pow(2, x.octava2), u * x.separa * 30, G(two * .7, side(u * .35, mix)))));
    if (x.metal > .01) { const m = osc(null, f * 3.5, 0), d = G(0), top = f * 6 * x.metal * (.4 + .6 * v); m.connect(d); d.gain.setValueAtTime(top, t); d.gain.setTargetAtTime(top * .12, t, .03 + T.d * .35); tuned.slice(0, n).forEach((s) => d.connect(s.frequency)); tuned.push(m); }
    if (x.ruido > .01) { if (!noise || noise.sampleRate !== c.sampleRate) { noise = new AudioBuffer({ length: c.sampleRate * 2, sampleRate: c.sampleRate }); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(G(x.ruido * .5, mix)); src.push(s); s.from = Math.random() * 1.9; }
    // El filtro: dos seguidos, para que cierre de verdad. Se abre más al tocar fuerte.
    const kind = { bajo: 'lowpass', banda: 'bandpass', alto: 'highpass' }[x.filtro], F = clamp(corte(x.brillo) * Math.pow(f / 262, .35) * (.75 + .35 * v), 30, 17500), peak = clamp(F * Math.pow(2, 5.5 * x.golpe * (.5 + .5 * v)), 30, 17500), A = c.createBiquadFilter(), B = c.createBiquadFilter(), fa = Math.min(.25, T.a * .7) + .002;
    A.type = B.type = kind; A.Q.value = kind === 'bandpass' ? .5 + x.filo * 9 : x.filo * 21; B.Q.value = kind === 'bandpass' ? .5 : -2; [A, B].forEach((q) => { const p = q.frequency; p.setValueAtTime(F, t); if (x.golpe > .01) { p.exponentialRampToValueAtTime(peak, t + fa); p.setTargetAtTime(F, t + fa, T.fd); } }); mix.connect(A); A.connect(B); let out = B;
    if (x.calor > .01) { const k = 1 + 7 * x.calor, i = G(.9), w = c.createWaveShaper(), g = G(1 / Math.pow(k, .55)); w.curve = curve(k); w.oversample = '2x'; out.connect(i); i.connect(w); w.connect(g); out = g; }
    const env = G(0); out.connect(env); out = env; const grave = x.sub > .01 && osc(null, f * (o.midi + 12 * x.octava < 40 ? 1 : .5), 0, G(x.sub * .8, env)); // el grave no pasa por el filtro: queda firme
    if (x.mueve > .01) {
      const l = osc(null, bpm / 60 / VUELTAS[x.vuelta][0], 0); if (x.que === 'filtro') { const k = G(3000 * x.mueve); l.connect(k); k.connect(A.detune); k.connect(B.detune); }
      else if (x.que === 'tono') { const k = G(0); k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(420 * x.mueve ** 2, t + Math.min(.35, dur * .4)); l.connect(k); tuned.forEach((s) => k.connect(s.detune)); }
      else { const g = G(1 - x.mueve * .5), k = G(x.mueve * .5, g.gain), w = c.createWaveShaper(); w.curve = new Float32Array([-1, -1, -.9, 0, .9, 1, 1]); l.connect(w); w.connect(k); env.connect(g); out = g; }
    }
    if (x.resbala > .01) { const was = last.get(dest), slow = .015 + .28 * x.resbala ** 1.6; if (was && was.t < t && t - was.end < .12 && was.f !== f) (grave ? [...tuned, grave] : tuned).forEach((s) => { const to = s.frequency.value; s.frequency.setValueAtTime(to * was.f / f, t); s.frequency.exponentialRampToValueAtTime(to, t + Math.min(slow, dur)); }); if (!was || t >= was.t) last.set(dest, { f, t, end }); }
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(level, t + T.a); env.gain.setTargetAtTime(level * x.sostiene, t + T.a, T.d);
    const drop = (at) => { if (env.gain.cancelAndHoldAtTime) env.gain.cancelAndHoldAtTime(at); else env.gain.cancelScheduledValues(at); env.gain.setTargetAtTime(0, at, T.r); }; if (!o.held) drop(end);
    if (x.coro > .01) { const m = G(.85); out.connect(m); [[.5, -1, 0], [.67, 1, .004]].forEach(([r, s, more]) => { const d = c.createDelay(.05), k = G(.0028), p = side(s * .9, m); osc(null, r, 0, k); d.delayTime.value = .011 + more; k.connect(d.delayTime); out.connect(d); d.connect(G(.7 * x.coro, p)); }); out = m; }
    out.connect(dest); if (o.roomOut && (x.sala > .01 || x.eco > .01)) { const r = S().room(c, o.roomOut); S().tempo(c, r, bpm); if (x.sala > .01) out.connect(G(x.sala * .8, r.rev)); if (x.eco > .01) out.connect(G(x.eco * .8, r.eco)); }
    src.forEach((s) => { s.from ? s.start(t, s.from) : s.start(t); if (!o.held) s.stop(off); }); src[0].onended = () => { try { env.disconnect(); out.disconnect(); } catch (_) {} };
    return { env, suelta(at) { drop(at); src.forEach((s) => s.stop(at + T.r * 6 + .05)); }, stop(at) { try { env.gain.cancelScheduledValues(at); env.gain.setTargetAtTime(0, at, .03); src.forEach((s) => s.stop(at + .3)); } catch (_) {} } };
  }
  // Todos quedan al mismo volumen: se toca una nota en silencio, se mide y se guarda cuánto hay que subirla o bajarla.
  async function parejo(x) {
    const rate = 44100, grave = x.para === 'bajo', off = new OfflineAudioContext(1, rate * 2.3, rate), hp = off.createBiquadFilter(), sh = off.createBiquadFilter(), una = (when, dur) => nota(off, hp, { ...x, par: 1, eco: 0, sala: 0 }, { midi: grave ? 36 : 62, dur, vel: .7, volume: .7, when, bpm: 120 }); hp.type = 'highpass'; hp.frequency.value = 45; sh.type = 'highshelf'; sh.frequency.value = 1500; sh.gain.value = 5; hp.connect(sh); sh.connect(off.destination);
    una(0, 1.1); if (x.para !== 'colchon') una(1.75, .11); // una larga y una corta: un sonido que se apaga y otro que se queda deben oírse parejos en las dos
    const all = (await off.startRendering()).getChannelData(0), d = all.subarray(0, rate * 1.6), w = rate / 10, rms = (a, n) => { let s = 0; for (let j = a; j < a + n; j++) s += all[j] ** 2; return Math.sqrt(s / n); }; let top = 1e-6; for (let i = 0; i + w < d.length; i += w / 2) top = Math.max(top, rms(i, w)); if (x.para !== 'colchon') { const k = x.para === 'adorno' ? .8 : .5; top = Math.pow(top, 1 - k) * Math.pow(Math.max(1e-6, rms(rate * 1.75, rate * .2)) * CORTA, k); }
    const par = clamp((META[x.para] || META.acomp) / top, .05, 8), N = 220, k = Math.floor(d.length / N), forma = Array.from({ length: N }, (_, i) => { let m = 0; for (let j = i * k; j < (i + 1) * k; j++) m = Math.max(m, Math.abs(d[j])); return m; }), at = Math.max(1, forma.indexOf(Math.max(...forma))) * k; // de una vez, su dibujo: la onda de cerca, donde suena más, y cómo nace y se apaga
    return { par, onda: Array.from(d.subarray(at, at + Math.floor(rate * (grave ? .05 : .014)))), forma };
  }
  const CORTA = 1.5;
  const META = { bajo: .15, acomp: .105, adorno: .18, colchon: .11 }; // a la altura de los sonidos de siempre, medidos igual

  // ── La puerta de la pantalla ──
  const V = '?v=2'; let loading = null, isOpen = false, back = null;
  const load = () => loading || (loading = new Promise((ok, no) => { const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'sintetizador/sintetizador.css' + V; js.src = 'sintetizador/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css); }));
  async function open(role) { if (isOpen) return; isOpen = true; back = document.activeElement; try { await load(); if (isOpen) root.Studio936SintetizadorApp.open(role); } catch (_) { isOpen = false; root.Studio936TrackRecorder?.say?.('No pude abrir esta parte. Revisa el internet y prueba otra vez.'); } }
  function close() { if (!isOpen) return; isOpen = false; root.Studio936SintetizadorApp?.close(); if (back?.isConnected) back.focus({ preventScroll: true }); back = null; }
  function button() { const b = document.createElement('button'); b.type = 'button'; b.className = 's936-ch-export s936-ch-sinte'; b.title = 'Sintetizador: crea los sonidos de la banda, y arpegios'; b.setAttribute('aria-label', 'Sintetizador'); b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="8" r="4"/><path d="M7 8V5.500"/><circle cx="17" cy="8" r="4"/><path d="M17 8l2-1.500M3 17h18M3 21h18"/></svg><span>Sintetizador</span>'; b.onclick = () => open(); return b; }
  // Los sonidos que la persona guardó para todas sus canciones. Suben a su nube (js/respaldo.js).
  const LIB = 's936_sintes_mios_v1', libreria = { lista() { try { const l = JSON.parse(localStorage.getItem(LIB)); return Array.isArray(l) ? l.filter((x) => esMio(x?.id)).map((x) => ({ ...clean(x), id: x.id })) : []; } catch (_) { return []; } }, guarda(x) { const l = libreria.lista(), i = l.findIndex((y) => y.id === x.id), y = { ...clean(x), id: x.id }; if (i < 0) l.push(y); else l[i] = y; localStorage.setItem(LIB, JSON.stringify(l)); root.Studio936Respaldo?.soon(); }, quita(id) { localStorage.setItem(LIB, JSON.stringify(libreria.lista().filter((x) => x.id !== id))); root.Studio936Respaldo?.gone('sinte', id); } };
  root.Studio936Sintetizador = Object.assign({ has: (id) => !!mios[id], play: (c, dest, id, o) => nota(c, dest, mios[id], o), nota, parejo, pon: (l) => { mios = l || {}; }, libreria, nuevoId: () => 'mio' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), open, close, button, isOpen: () => isOpen }, CUENTAS);
})(typeof window !== 'undefined' ? window : globalThis);
