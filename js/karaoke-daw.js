// Abrir un karaoke en el DAW: nace una canción nueva con cada instrumento en su canal, su tono y su tempo.
// El audio no se parte ni se copia por secciones: cada canal es un solo archivo y las secciones usan su pedazo (take.audio).
(function (root) {
  'use strict';
  const HOP = 128, RATE = 11025, FPS = RATE / HOP;

  // ── El pulso ──
  // Golpes por cuadro: cuánto crece la energía. low: solo lo grave (el bombo y el bajo dicen dónde empieza el compás).
  function onsets(x, low) {
    const n = Math.floor(x.length / HOP), o = new Float32Array(n); let was = 0, lp = 0, lp2 = 0; const k = 1 - Math.exp(-2 * Math.PI * 130 / RATE);
    for (let i = 0; i < n; i++) { let s = 0; for (let j = i * HOP; j < (i + 1) * HOP; j++) { let v = x[j]; if (low) { lp += k * (v - lp); lp2 += k * (lp - lp2); v = lp2; } s += v * v; } const e = Math.log(1e-5 + Math.sqrt(s / HOP)); o[i] = i ? Math.max(0, e - was) : 0; was = e; }
    return o;
  }
  // Qué tan de acuerdo están los golpes con un pulso, y en qué momento cae.
  function agree(o, bpm) { const w = 2 * Math.PI * bpm / 60 / FPS; let re = 0, im = 0, all = 1e-9; for (let i = 0; i < o.length; i++) if (o[i]) { re += o[i] * Math.cos(w * i); im += o[i] * Math.sin(w * i); all += o[i]; } return { force: Math.hypot(re, im) / all, at: ((Math.atan2(im, re) / (2 * Math.PI) + 1) % 1) * 60 / bpm }; }
  // sure: ese tempo es exacto (lo puso la consola de DJ) y solo falta dónde cae el «uno».
  // hint: el tempo que trae el nombre del archivo (entero). Devuelve el tempo fino y el segundo del primer «uno».
  function pulse(all, low, hint, sure) {
    let mid = hint; const fold = (b) => { while (b < 60) b *= 2; while (b > 160) b /= 2; return b; };
    if (!mid) { // sin pista: lo que más se repite, con preferencia por lo que se camina cómodo
      const mean = all.reduce((a, b) => a + b, 0) / all.length; let best = 0; const max = Math.min(all.length, Math.round(FPS * 150)), from = Math.max(0, Math.floor((all.length - max) / 2));
      for (let bpm = 60; bpm <= 160; bpm += .5) { let s = 0; for (const [m, g] of [[1, 1], [2, .6], [4, .5]]) { const lag = 60 / bpm * m * FPS, a = Math.floor(lag), f = lag - a; let c = 0; for (let i = from; i < from + max - a - 1; i++) c += (all[i] - mean) * ((all[i + a] - mean) * (1 - f) + (all[i + a + 1] - mean) * f); s += g * c; } s *= Math.exp(-.5 * (Math.log2(bpm / 105) / .7) ** 2); if (s > best) { best = s; mid = bpm; } }
      if (!mid) return null;
    }
    mid = fold(mid); let top = { force: 0, bpm: mid, at: 0 }; const look = (a, b, d) => { for (let bpm = a; bpm <= b; bpm += d) { const g = agree(all, bpm); if (g.force > top.force) top = { ...g, bpm }; } };
    if (sure) top = { ...agree(all, mid), bpm: mid }; else { look(mid - 1.2, mid + 1.2, .04); look(top.bpm - .04, top.bpm + .04, .005); if (top.force < .06) top = { ...agree(all, mid), bpm: mid }; }
    // De a tres (6/8, 3/4): el DAW cuenta de a cuatro. Con otro tempo, cada compás suyo dura justo lo que dura uno de la canción.
    const accent = (d) => agree(all, top.bpm / d).force + agree(low, top.bpm / d).force, three = accent(3) + accent(1.5), four = accent(2) + accent(4), waltz = !sure && three > four * 1.25;
    const raw = top.bpm; if (waltz) { const bpm = top.bpm * (top.bpm * 2 / 3 >= 60 ? 2 / 3 : 4 / 3); top = { ...agree(all, bpm), bpm }; }
    const beat = 60 / top.bpm, sums = [0, 0, 0, 0]; for (let t = top.at, k = 0; t * FPS < low.length; t += beat, k++) { const c = Math.round(t * FPS); let v = 0; for (let j = c - 4; j <= c + 5; j++) v = Math.max(v, low[j] || 0); sums[k % 4] += v; }
    return { bpm: Math.round(top.bpm * 1000) / 1000, one: top.at + sums.indexOf(Math.max(...sums)) * beat, force: top.force, waltz, raw };
  }

  // ── Las partes ──
  // lines: [{ words: [{ t, a, b }] }]. Corta cada 8 a 16 compases, donde nadie esté cantando, y le deja a cada parte su letra.
  function parts(lines, bars, bar, lead) {
    const sung = lines.map((l) => ({ text: l.words.map((w) => w.t).join(' '), a: (lead + l.words[0].a) / bar, b: (lead + l.words[l.words.length - 1].b) / bar })).sort((x, y) => x.a - y.a), cuts = [0];
    const first = sung.length ? Math.floor(sung[0].a + .1) : 0, end = sung.length ? Math.min(bars, Math.ceil(sung[sung.length - 1].b)) : 0;
    const busy = (c) => sung.some((l) => l.a < c - .1 && l.b > c + .25) ? 1 : 0, room = (c) => Math.min(4, ...sung.map((l) => Math.max(0, l.a - c, c - l.b)));
    const fill = (to) => { for (let at = cuts[cuts.length - 1]; to - at > 16; at = cuts[cuts.length - 1]) { let best = at + 16, top = -9; for (let c = at + 8; c <= Math.min(at + 16, to - 4); c++) { const v = room(c) - busy(c) * 3 + (c - at) / 16 + ((c - at) % 4 ? 0 : .8); if (v > top) { top = v; best = c; } } cuts.push(best); } if (to > cuts[cuts.length - 1]) cuts.push(to); };
    if (first >= 2) fill(first); if (end) fill(bars - end >= 2 ? end : bars); fill(bars);
    const seen = {}, out = []; for (let i = 0; i + 1 < cuts.length; i++) {
      const from = cuts[i], to = cuts[i + 1], text = sung.filter((l) => l.a >= from - .1 && l.a < to - .1).map((l) => l.text), kind = text.length || !sung.length ? 'parte' : to <= first ? 'intro' : from >= end ? 'final' : 'instrumental', n = seen[kind] = (seen[kind] || 0) + 1;
      out.push({ section: kind + (kind === 'parte' || n > 1 ? n : ''), label: { parte: 'Parte ', intro: 'Intro', final: 'Final', instrumental: 'Instrumental' }[kind] + (kind === 'parte' ? n : n > 1 ? ' ' + n : ''), bars: to - from, from, text: text.join('\n') });
    }
    return out;
  }
  // A qué canal del DAW va cada uno. Los que se repiten (dos guitarras) van en canales distintos, con su nombre.
  const LANE = { voz: 'voz', coros: 'voz', lider: 'guitarra', ritmica: 'guitarra', acustica: 'guitarra', electrica: 'guitarra', guitarra: 'guitarra', bajo: 'bajo', bateria: 'bateria', piano: 'piano', teclas: 'tecladomidi', metales: 'saxo', vientos: 'saxo', chelo: 'violin', violin: 'violin', cuerdas: 'violin' };
  const NAME = { voz: 'Voz', coros: 'Coros', lider: 'Guitarra líder', ritmica: 'Guitarra rítmica', acustica: 'Guitarra acústica', electrica: 'Guitarra eléctrica', guitarra: 'Guitarra', bajo: 'Bajo', bateria: 'Batería', piano: 'Piano', teclas: 'Teclas', metales: 'Metales', vientos: 'Vientos', chelo: 'Chelo', violin: 'Violín', cuerdas: 'Cuerdas', musica: 'La música', otros: 'Lo demás', mezcla: 'La canción' };
  function lanes(roles) { const seen = {}, same = {}; return roles.map((r) => { const base = LANE[r] || 'otro', n = seen[base] = (seen[base] || 0) + 1, k = same[r] = (same[r] || 0) + 1; return { id: base + (n > 1 ? n : ''), name: (NAME[r] || NAME.otros) + (k > 1 ? ' ' + k : '') }; }); }
  // Lo que se oye para sacar los acordes: la voz y la batería solo confunden.
  const PITCH = { bajo: 'bajo', mezcla: 'todo', ...Object.fromEntries(['lider', 'ritmica', 'acustica', 'electrica', 'guitarra', 'piano', 'teclas', 'metales', 'vientos', 'chelo', 'violin', 'cuerdas', 'musica', 'otros'].map((r) => [r, 'armonia'])) };
  // Los pedazos de cada canal, sección por sección. loud(a, b): si ahí suena algo; lo callado queda vacío.
  function takes(list, stem, lane, audio, dur, bar, lead, loud, now) {
    const own = list.map((p) => { const a = Math.max(0, p.from * bar - lead), b = Math.min(dur, (p.from + p.bars) * bar - lead); return b - a > .05 && loud(a, b) ? { p, a, b } : null; }).filter(Boolean), group = audio + '_g';
    return own.map(({ p, a, b }, i) => { const id = audio + '_' + p.section + '_' + now.toString(36), pos = Math.max(0, lead / bar - p.from); return [p.section, { id, section: p.section, startSec: (p.from + pos) * bar, bar: pos, instrument: lane.id, instrumentLabel: lane.name, label: lane.name + ' · ' + p.label, fileName: null, savedToDisk: false, savedLocal: true, savedToCloud: false, createdAt: now, durationSec: dur, audio, groupId: group, groupIndex: i, groupTotal: own.length, clips: [{ id: id + '_c', startSec: a, endSec: b, deleted: false, bar: pos }] }]; });
  }

  // ── Leer lo guardado del karaoke ── (la misma base de datos de karaoke/src/sesion.js)
  let db = null;
  const base = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('s936_karaoke', 1); r.onupgradeneeded = () => { r.result.createObjectStore('songs', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
  const run = async (stores, mode, f) => { const t = (await base()).transaction(stores, mode), q = f(t); return new Promise((ok, no) => { t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
  const songs = async () => (await run(['songs'], 'readonly', (t) => t.objectStore('songs').getAll())).sort((a, b) => b.used - a.used);
  const song = (id) => run(['songs'], 'readonly', (t) => t.objectStore('songs').get(id));
  const change = async (id, x) => { const s = await song(id); if (s) await run(['songs'], 'readwrite', (t) => { t.objectStore('songs').put({ ...s, ...x }); }); };
  const drop = (id) => run(['songs', 'audio'], 'readwrite', (t) => { t.objectStore('songs').delete(id); t.objectStore('audio').delete(IDBKeyRange.bound(id + '/', id + '/\uffff')); });

  const decode = async (blob, rate) => new OfflineAudioContext(2, 1, rate).decodeAudioData(await blob.arrayBuffer());
  const mono = (b) => { const a = b.getChannelData(0), z = b.numberOfChannels > 1 ? b.getChannelData(1) : null; return z ? a.map((v, i) => (v + z[i]) / 2) : a.slice(); };
  const energy = (x) => { let s = 0; for (let i = 0; i < x.length; i += 3) s += x[i] * x[i]; return s; };
  // Con la canción completa y algunos canales, lo que falta es la resta. Null si no se puede: los archivos no cuadran.
  async function rest(whole, some) {
    const m = await decode(whole, 44100), out = new AudioBuffer({ numberOfChannels: 2, length: m.length, sampleRate: 44100 }), l = [0, 1].map((c) => out.getChannelData(c)); l.forEach((o, c) => o.set(m.getChannelData(Math.min(c, m.numberOfChannels - 1)))); const all = energy(l[0]);
    for (const blob of some) { const b = await decode(blob, 44100); if (Math.abs(b.length - m.length) > 4410) return null; l.forEach((o, c) => { const x = b.getChannelData(Math.min(c, b.numberOfChannels - 1)); for (let i = Math.min(x.length, o.length) - 1; i >= 0; i--) o[i] -= x[i]; }); }
    return energy(l[0]) < all ? root.Studio936TrackRecorder.wav(out) : null;
  }

  // Arma la canción. tell(texto, 0 a 1). No abre nada ni toca lo que se está componiendo.
  // whole: un audio suelto { title, author, blob, bpm, key } (un MP3 o la mezcla de la consola): entra completo, en un solo canal.
  // Del Looper llega con sus pistas y sus partes ya hechas: { title, bpm, stems: [{ role, name, volume, blob }], cut }.
  async function build(id, tell, whole1) {
    const s = whole1 ? { title: whole1.title, artist: whole1.author, bpm: whole1.bpm, key: whole1.key, lines: [], stems: whole1.stems || [{ role: 'mezcla' }] } : await song(id); if (!s) throw { says: 'Ese karaoke ya no está en este equipo.' };
    const blobs = whole1 ? (whole1.stems || [whole1]).map((x) => x.blob) : await Promise.all(s.stems.map((_, i) => run(['audio'], 'readonly', (t) => t.objectStore('audio').get(id + '/' + i)).then((b) => b || (tell('Trayendo de tu nube', .02), root.Studio936Respaldo?.file('karaoke', id, String(i)))))); if (blobs.some((b) => !b)) throw { says: NOT };
    let list = s.stems.map((x, i) => ({ role: x.role, name: x.name, volume: x.volume, blob: blobs[i], key: (whole1?.stems ? 'looper_' : whole1 ? 'audio_' : 'karaoke_') + id + '_' + i })); const whole = list.find((x) => x.role === 'mezcla');
    if (whole && list.length > 1) { list = list.filter((x) => x !== whole); tell('Sacando lo demás', .05); const r = await rest(whole.blob, list.map((x) => x.blob)); if (r) list.push({ role: list.length > 1 ? 'otros' : 'musica', blob: r, key: whole.key + '_resta' }); }
    let all = null, low = null, dur = 0; const first = list.some((x) => x.role === 'bateria') ? ['bateria'] : null, deep = first ? ['bateria', 'bajo'] : null, add = (to, x) => { if (!to) return x.slice(); const [big, sm] = to.length >= x.length ? [to, x] : [x.slice(), to]; for (let i = 0; i < sm.length; i++) big[i] += sm[i]; return big; };
    const sound = [], sings = list.findIndex((x) => x.role === 'voz'); for (const [i, x] of list.entries()) { tell('Oyendo ' + NAME[x.role].toLowerCase(), .1 + .6 * i / list.length); const b = await decode(x.blob, RATE), m = mono(b); dur = Math.max(dur, b.duration); x.dur = b.duration; x.loud = []; if (PITCH[x.role]) sound.push({ x: m, kind: PITCH[x.role] }); for (let k = 0; k < m.length; k += RATE / 5) { let p = 0; for (let j = Math.floor(k); j < Math.min(m.length, k + RATE / 5); j++) p = Math.max(p, Math.abs(m[j])); x.loud.push(p); } if (!first || first.includes(x.role)) all = add(all, m); if (!deep || deep.includes(x.role)) low = add(low, m); await new Promise((r) => setTimeout(r)); }
    tell('Cuadrando los compases', .75); const p = whole1?.cut ? { bpm: whole1.bpm, one: 0 } : pulse(onsets(all), onsets(low, true), s.bpm, whole1?.sure) || { bpm: 95, one: 0 }, bar = 240 / p.bpm, one = p.one % bar, lead = one < .02 ? 0 : bar - one, now = Date.now();
    const cut = whole1?.cut || parts(s.lines || [], Math.ceil((lead + dur) / bar - .02), bar, lead), own = lanes(list.map((x) => x.role)).map((o, i) => (list[i].name ? { ...o, name: list[i].name } : o)), store = {}, mix = {};
    list.forEach((x, i) => { if (x.volume != null || own[i].name !== NAME[LANE[x.role]]) mix[own[i].id] = { muted: false, solo: false, pan: 0, volume: x.volume ?? .8, name: own[i].name }; takes(cut, x, own[i], x.key, x.dur, bar, lead, (a, b) => x.loud.slice(Math.floor(a * 5), Math.ceil(b * 5)).some((v) => v > .004), now).forEach(([k, t]) => (store[k] = store[k] || []).push(t)); });
    for (const [i, x] of list.entries()) { tell('Poniendo cada canal en su lugar', .92 + .08 * i / list.length); if (!await root.Studio936TrackRecorder.keepAudio(x.key, x.blob)) throw { says: 'No hay espacio en este equipo para llevarla al DAW.' }; }
    // Los acordes, y la melodía con su letra. Si algo no se puede oír, la canción se abre igual.
    let chords = null, sung = null, key = s.key; try {
      const O = root.Studio936Oido, words = (s.lines || []).flatMap((l) => l.words), harmony = sound.some((x) => x.kind !== 'bajo') ? sound : [], total = cut[cut.length - 1].from + cut[cut.length - 1].bars; tell('Sacando los acordes', .8);
      const voice = sings < 0 ? null : mono(await decode(list[sings].blob, 16000)), r = await O.hear({ parts: harmony, voice, words, lang: s.lang || O.tongue(words), grid: { lead, bar, bars: total }, key: s.key ? { pc: ((s.key.pc % 12) + 12) % 12, minor: !!s.key.minor } : null, waltz: p.waltz || null }, () => tell('Escribiendo la melodía', .86));
      if (r.half) { chords = O.lay(r.half, cut, { beats: {}, rhythm: {}, voicings: {}, heard: {} }); if (!key && r.key) key = r.key; } if (r.notes.length) sung = O.staff(r.notes, cut.map((c) => ({ key: c.section, from: c.from, bars: c.bars })));
    } catch (e) { console.warn('[Oído]', e); }
    if (chords?.put) mix.chart = { muted: true, solo: false, pan: 0, volume: .8 }; // lo sugerido no suena encima de la grabación hasta que se quiera
    const usual = ['intro', 'verse', 'verse1', 'verse2', 'verse3', 'prechorus', 'chorus', 'interlude', 'solo', 'bridge', 'outro'], blank = Object.fromEntries(usual.map((k) => [k, ''])), names = cut.map((c) => c.section), line = cut.map(({ section, label, bars }) => ({ section, label, bars }));
    const project = { isNewSong: true, title: s.title, author: s.artist || '', bpm: p.bpm, style: 'pop', instrument: 'piano', grooveVol: 7, viewMode: 'piano', sections: Object.fromEntries([...usual, ...names].map((k) => [k, []])), lyrics: { ...blank, ...Object.fromEntries(cut.map((c) => [c.section, c.text])) }, sectionSolos: {}, arrangement: line.map((x) => ({ id: 'a_' + x.section, ...x })),
      ...(key ? { clave: { root: ((key.pc % 12) + 12) % 12, minor: !!key.minor } } : {}), ...(chords?.put ? { chart: { version: 1, beats: chords.beats, rhythm: chords.rhythm, voicings: {}, heard: chords.heard } } : {}), ...(sung ? { voz: { version: 1, notes: sung } } : {}), estructura: { meta: { title: s.title, style: 'pop', bpm: p.bpm }, parts: line, clones: {}, notes: {} }, canales: { version: 1, takes: store, lanes: names.length ? { [names[0]]: own.map((o) => o.id) } : {}, mix: { '*': mix } } };
    tell('Lista', 1); return { project, title: s.title, author: s.artist || '', canales: list.length, waltz: !!p.waltz, bpm: p.bpm, acordes: chords?.put || 0, melodia: !!sung, letra: !!(s.lines || []).length };
  }
  // El sonido de la canción completa: la grabación original si está; si solo se trajeron canales, todos juntos.
  const NOT = 'El audio de este karaoke no está en este equipo. Si lo tienes en tu nube, entra con tu cuenta y revisa el internet.';
  async function whole(id, keys, tell) {
    const s = await song(id), at = s ? s.stems.findIndex((x) => x.role === 'mezcla') : -1, blob = at < 0 ? null : await run(['audio'], 'readonly', (t) => t.objectStore('audio').get(id + '/' + at)) || await root.Studio936Respaldo?.file('karaoke', id, String(at)); if (blob) return { blob, dur: s.dur };
    const { flac } = await import('./separar-flac.js'); let sum = null;
    for (const [i, k] of keys.entries()) { tell(.8 * i / keys.length); const one = await root.Studio936TrackRecorder.localAudio(k) || await root.Studio936Respaldo?.file('canal', k); if (!one) return null; const b = await decode(one, 44100), n = b.length; if (!sum || n > sum[0].length) sum = [0, 1].map((c) => { const o = new Float32Array(n); if (sum) o.set(sum[c]); return o; }); for (const c of [0, 1]) { const x = b.getChannelData(Math.min(c, b.numberOfChannels - 1)), o = sum[c]; for (let j = 0; j < n; j++) o[j] += x[j]; } }
    let top = 1; for (const o of sum) for (const v of o) top = Math.max(top, Math.abs(v)); const n = sum[0].length, f = flac(44100, n), step = 441000;
    for (let a = 0; a < n; a += step) { f.add(...sum.map((o) => Int16Array.from(o.subarray(a, a + step), (v) => Math.round(v / top * 32767)))); tell(.8 + .2 * a / n); await new Promise((r) => setTimeout(r)); } return { blob: f.end(), dur: n / 44100 };
  }
  let busy = false;
  // El camino completo, desde la Librería o desde el karaoke: pregunta por lo que está abierto, la arma y la abre.
  async function open(id, tell, whole1) {
    if (busy) return false; busy = true; try { const L = root.Studio936Library, have = L.bornFrom(whole1 ? 'audio' : 'karaoke', id);
    if (have && L.isOpenSong(have.id)) { root.Studio936KaraokeMp3?.close(); root.Studio936Practica?.close(); await L.openComposition(have.id); return { title: have.title, again: true }; } // es la que está abierta: solo se va a ella, sin preguntar ni volver a cargarla
    if (have) { if (!await L.beforeNewSong(have.title)) return false; root.Studio936KaraokeMp3?.close(); root.Studio936Practica?.close(); if (!await L.openComposition(have.id, true)) throw { says: 'No la pude abrir. Ábrela desde Composiciones.' }; return { title: have.title, again: true }; } // ya se había llevado: se abre esa, con lo que se le haya hecho
    if (!await L.beforeNewSong((whole1 || await song(id))?.title || 'El karaoke')) return false; const b = await build(id, tell || (() => {}), whole1), made = await L.addFromFile({ title: b.title, author: b.author, project: b.project }); root.Studio936KaraokeMp3?.close(); root.Studio936Practica?.close(); if (!await L.openComposition(made.id, true)) throw { says: 'Quedó guardada en Composiciones, pero no se pudo abrir. Ábrela desde ahí.' }; return { ...b, title: made.title }; } finally { busy = false; }
  }
  root.Studio936KaraokeDaw = { open, build, whole, songs, song, change, drop, pulse, onsets, parts, lanes, takes, names: NAME };
})(typeof window !== 'undefined' ? window : globalThis);
