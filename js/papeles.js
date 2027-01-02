// El papel de un instrumento: los acordes, la melodía, la segunda voz o sus propias notas.
// Lo usan los canales que toca el estudio (suite-pro-track-recorder.js) y Practicar (practica.js). Primero las cuentas, que se prueban en pruebas/papeles.prueba.js.
(function (root) {
  'use strict';
  const mod = (n) => ((n % 12) + 12) % 12, N = () => root.Studio936Compas?.n?.() || 4; // negras por compás
  const NAMES = { acordes: 'Acordes', melodia: 'Melodía', segunda: 'Segunda voz', mias: 'Mis notas' }, drum = (inst) => !!root.Studio936Bongos?.es(inst), nameOf = (papel, inst) => (drum(inst) ? { mias: 'Mis golpes' }[papel] || 'Ritmo' : NAMES[papel]); // un tambor no lleva acordes ni melodía: toca el golpe del estilo
  // ── Cada músico es un canal: musico, musico2… Sus notas propias van con las de la melodía, en la llave «parte~canal». ──
  const isPlayer = (id) => /^musico\d*$/.test(id || ''), keyOf = (section, lane) => section + '~' + lane, split = (key) => { const i = String(key).indexOf('~'); return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)]; };
  // Qué hace en una parte: { p: papel, off: compases en que se calla }. st: { papel: el de toda la canción, en: { parte: {…} } }.
  const at = (st, section) => { const own = st?.en?.[section]; return { p: own && own.p !== undefined ? own.p : st?.papel || '', off: own?.off || [] }; };
  const used = (st, sections) => sections.filter((k) => at(st, k).p);

  // ── La altura cómoda de cada instrumento ── La melodía sube o baja octavas enteras hasta quedar cerca.
  const HOME = { lead: 70, trumpet: 69, sordina: 69, sordinaRecta: 69, sax: 62, violin: 74, cello: 55, cuerdas: 67, bass: 43, contrabajo: 43, bajoSub: 40, bajoAcido: 40, bajoReese: 40, bajoWobble: 40, bajo70: 40, bajo80: 40, gaitaMacho: 67, trombones: 60 };
  const BASS = /^(bass|contrabajo|bajo)/;
  function lift(inst, midis, below) {
    if (!midis.length) return 0; const m = [...midis].sort((a, b) => a - b), up = 12 * Math.round(((HOME[inst] || 67) - m[m.length >> 1]) / 12); return below ? Math.min(0, up) : up;
  }

  // ── La segunda voz ── Una tercera por debajo, en la escala de la canción. En las notas largas y en los golpes, una nota del acorde que suena.
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  function scale(chords, melody) {
    const w = Array(12).fill(0); chords.forEach((c) => c.forEach((p) => { w[mod(p)] += 1; })); melody.forEach((n) => { w[mod(n.midi)] += n.duration || 1; }); let best = null;
    for (let t = 0; t < 12; t++) { const set = MAJOR.map((i) => mod(t + i)), v = set.reduce((a, p) => a + w[p], 0) + (w[t] + w[mod(t + 7)] + w[mod(t + 9)]) * .01; if (!best || v > best.v + 1e-9) best = { v, set }; } return new Set(best.set);
  }
  // notes: [{ bar, beat, duration, midi }]. chord(nota): sus notas (0 a 11), o nada. Devuelve las mismas notas, con otra altura.
  function second(notes, chord, key) {
    let prev = null, was = null; const pulse = (root.Studio936Compas?.ahora?.().pulso || 4) / 4;
    return notes.map((n) => {
      const c = [...new Set((chord(n) || []).map(mod))], inChord = (m) => c.includes(mod(m)), all = new Set(key); c.forEach((p) => { if (all.has(p)) return; [1, -1].forEach((d) => { const q = mod(p + d); if (!c.includes(q)) all.delete(q); }); all.add(p); });
      const strong = n.duration >= 1 || Math.abs(n.beat / pulse - Math.round(n.beat / pulse)) < .01; let best = null;
      for (let d = 3; d <= 9; d++) {
        const m = n.midi - d; if (!all.has(mod(m))) continue;
        const cost = Math.abs(d - 3.5) + (d === 5 ? 1 : d === 6 ? 2 : d === 7 ? 3 : 0) + (c.length && !inChord(m) ? (!strong ? .8 : inChord(n.midi) ? 4 : 1.5) : 0) + (prev == null ? 0 : Math.abs(m - prev) * .12) + (prev != null && n.midi !== was && m === prev ? .3 : 0);
        if (!best || cost < best.cost) best = { m, cost };
      }
      was = n.midi; prev = best ? best.m : n.midi - 12; const { syllable, ...rest } = n; return { ...rest, midi: prev };
    });
  }

  // ── Los acordes ── Como los toca ese instrumento en ese estilo, con la misma mano que en la orquesta (js/orquesta.js).
  // Un viento o un violín no rasguea: sostiene una nota del acorde, la más cercana a la que traía.
  const ONE = { trumpet: 1, sordina: 1, sordinaRecta: 1, sax: 1, violin: 1, cello: 1, gaita: 1, gaitaMacho: 1, millo: 1, lead: 1, lider80: 1 };
  // steps: los tiempos de la canción, [{ instance, section, bar, beat, chord, rhythm }]. Devuelve { parte: [{ bar, beat, duration, midi, v, off }] }; off: segundos de atraso.
  function chords(steps, inst, style, bpm, O, rhythm) {
    const out = {}, seen = new Set(), mem = {}, S = O.BANDS[style] || O.BANDS.pop, bass = BASS.test(inst), one = ONE[inst] && !(S.turno && (inst === 'gaitaMacho' || [].concat(S.adorno[0]).includes(inst))), rest = (s) => !s.chord || s.rhythm === 'rest'; let hold = null, voice = null;
    steps.forEach((s, i) => {
      const id = s.instance + '/' + s.bar + '/' + s.beat; if (seen.has(id)) return; seen.add(id); const list = out[s.instance] = out[s.instance] || []; if (rest(s)) return;
      let k = 1; while (i + k < steps.length && steps[i + k].beat && !rest(steps[i + k]) && steps[i + k].chord === s.chord) k++; let b = 0; while (b < 3 && i - b > 0 && steps[i - b].beat && steps[i - b - 1].chord === s.chord && !rest(steps[i - b - 1])) b++;
      const after = steps[i + k], next = after && !rest(after) ? after.chord : '', tones = O.pcs(s.chord); if (!tones.length) return;
      if (one) { if (b) return; const c = HOME[inst] || 67, from = hold ?? c, pool = []; for (let m = c - 9; m <= c + 9; m++) if (tones.includes(mod(m))) pool.push(m); hold = pool.reduce((p, m) => (Math.abs(m - from) + Math.abs(m - c) * .2 < Math.abs(p - from) + Math.abs(p - c) * .2 ? m : p)); list.push({ bar: s.bar, beat: s.beat, duration: k - .06, midi: hold, v: .42, off: 0 }); return; }
      if (!b) voice = O.voicing(s.chord, inst, 62, voice);
      for (let sub = 0; sub < 4; sub++) {
        const step = s.beat * 4 + sub, late = O.swing(style, step, bpm);
        O.events({ style, step, bar: s.bar, section: s.section, chord: s.chord, next, left: k * 4 - sub, since: b * 4 + sub, notes: voice, steps: rhythm.chord, ghost: rhythm.ghost, bpm, cast: bass ? { bajo: inst } : { tu: inst }, mem, first: !i })
          .forEach((e) => list.push({ bar: s.bar, beat: s.beat + sub / 4, duration: e.dur / 4, midi: e.midi, v: e.vel * .46, off: late + e.off }));
      }
    });
    return out;
  }
  const API = { NAMES, nameOf, drum, isPlayer, keyOf, split, at, used, HOME, lift, scale, second, chords, ONE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // ── En el estudio ──
  const P = () => root.Studio936Pentagram, X = () => root.Studio936SuiteProChart?.practice, O = () => root.Studio936Orquesta;
  let made = { id: '' }, bare = false; // bare: la canción como está escrita, sin el tono ni el estilo de la práctica (para exportar)
  function plain(fn) { const was = bare; bare = true; try { return fn(); } finally { bare = was; } }
  // La canción de este momento: sus tiempos, ya en el tono en que se practica. Se rehace solo si algo cambió.
  function song() {
    const E = root.Studio936SuiteProChart?.songExport, steps = (bare ? E.steps() : X()?.steps('')) || [], tone = bare ? 0 : X()?.tone() || 0, style = (() => { const v = (!bare && X()?.style()) || document.getElementById('styleSelect')?.value; return O().BANDS[v] ? v : 'pop'; })(), bpm = (bare ? E.bpm() : root.Studio936SuiteProChart?.getCurrentChartBpm()) || 95, id = [style, bpm, tone, root.Studio936Tiple?.tuning(), ...steps.map((s) => s.instance + s.bar + s.beat + s.chord + s.rhythm)].join();
    if (made.id === id) return made; const by = {}, keys = [...new Set(steps.map((s) => s.instance))]; steps.forEach((s) => { by[s.instance + '/' + s.bar + '/' + s.beat] = s.chord && s.rhythm !== 'rest' ? s.chord : by[s.instance + '/' + s.bar + '/' + (s.beat - 1)] || ''; });
    return (made = { id, steps, tone, style, bpm, keys, chord: (key, n) => O().pcs(by[key + '/' + n.bar + '/' + Math.floor(n.beat + 1e-6)] || ''), comp: {} });
  }
  const tune = (key, tone) => P().getNotes(key).map((n) => ({ ...n, midi: n.midi + tone })).sort((a, b) => a.bar - b.bar || a.beat - b.beat);
  const whole = (s) => s.keys.flatMap((k) => tune(k, s.tone));
  const keyNow = (s, all) => scale(s.steps.filter((x) => x.chord).map((x) => O().pcs(x.chord)), all);
  // Lo que toca en una parte, en compases y tiempos: [{ bar, beat, duration, midi, v, off }].
  function part(papel, inst, key, lane) {
    if (!papel || !P() || !O()) return []; const s = song();
    if (papel === 'mias') return tune(keyOf(key, lane), drum(inst) ? 0 : s.tone).map((n) => ({ ...n, v: drum(inst) ? (n.beat % 1 < .01 ? .92 : n.beat % .5 < .01 ? .7 : .58) : .8 })); // a un tambor sin acentos se le oye la máquina
    if (drum(inst)) { if (!s.comp[inst]) s.comp[inst] = root.Studio936Bongos.ritmo(s.steps, s.style, root.Studio936Compas?.ahora?.().pasos); return s.comp[inst][key] || []; }
    if (papel === 'acordes') { const k = inst; if (!s.comp[k]) s.comp[k] = chords(s.steps, inst, s.style, s.bpm, O(), (root.Studio936Rhythms || {})[s.style] || {}); return s.comp[k][key] || []; }
    const all = whole(s); if (!all.length) return []; const mine = tune(key, s.tone), up = lift(inst, all.map((n) => n.midi), papel === 'segunda');
    return (papel === 'segunda' ? second(mine, (n) => s.chord(key, n), keyNow(s, all)) : mine).map(({ syllable, ...n }) => ({ ...n, midi: n.midi + up, v: papel === 'segunda' ? .62 : .8 }));
  }
  // Un canal en una parte, sin los compases en que se calla.
  const lane = (st, id, key) => { const { p, off } = at(st, key); return !p ? [] : part(p, st.inst || 'piano', key, id).filter((n) => !off.includes(n.bar)); };
  // Para verlo y oírlo antes de escogerlo (escoger/src/papel.jsx). look: una parte entera, en negras. taste: los dos primeros compases con notas, de la primera parte que las tenga; con: la melodía, para la segunda voz.
  const flat = (l) => l.map((n) => ({ at: n.bar * N() + n.beat, dur: n.duration, midi: n.midi, v: n.v, off: n.off || 0 }));
  const look = (papel, inst, key, id) => flat(part(papel, inst, key, id));
  function taste(papel, inst, keys, id) {
    for (const key of keys) {
      const l = part(papel, inst, key, id); if (!l.length) continue; const from = Math.min(...l.map((n) => n.bar)), cut = (x) => flat(x.filter((n) => n.bar >= from && n.bar < from + 2).map((n) => ({ ...n, bar: n.bar - from })));
      return { notes: cut(l), con: papel === 'segunda' ? cut(part('melodia', 'piano', key)) : [], beats: 2 * N(), beat: 60 / song().bpm };
    } return null;
  }
  const hasTune = () => (P()?.parts() || []).some((p) => P().getNotes(p.key).some((n) => Number.isFinite(n.midi)));
  // Una parte que se mueve, se duplica o se quita se lleva sus notas propias (commitStructure en suite-pro-pentagram.js).
  const lanesIn = (store) => [...new Set(Object.keys(store).map((k) => split(k)[1].replace(/__quitada_.*/, '')).filter(Boolean))];
  root.Studio936Papeles = Object.assign(API, { plain, plainNow: () => bare, song, part, lane, look, taste, hasTune, lanesIn });
})(typeof window !== 'undefined' ? window : globalThis);
