// La «Clave» de arriba: cambia el tono de TODA la canción de una vez. Acordes (los de la canción y los del Chart),
// mapas con sus inversiones, melodía, solos y líneas de bajo. El audio grabado no se toca: se avisa y se puede deshacer.
(function (root) {
  'use strict';
  const mod = (n) => ((n % 12) + 12) % 12, isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), copy = (x) => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  // Con qué signo se escribe cada tonalidad: el que menos alteraciones lleva.
  const flats = (key) => [5, 10, 3, 8, 1].includes(mod(key.root + (key.minor ? 3 : 0)));
  const keyName = (key) => (flats(key) ? FLAT : SHARP)[mod(key.root)] + (key.minor ? 'm' : '');
  const sign = (a) => /[#♯]/.test(a || '') ? 1 : /[b♭]/.test(a || '') ? -1 : 0, names = (flat) => flat ? FLAT : SHARP;
  const shiftName = (name, semi, flat) => String(name || '').replace(/^([A-Ga-g])([#b♯♭]?)|\/([A-Ga-g])([#b♯♭]?)$/g, (m, a, x, b, y) => (b ? '/' : '') + names(flat)[mod(PC[(a || b).toUpperCase()] + sign(x || y) + semi)]);
  // Notas escritas: «C3 E3 G3» o «A4:1 R:2». La octava también cambia cuando toca (B3 + 1 = C4).
  const shiftNotes = (text, semi, flat) => String(text || '').replace(/(^|[\s,;])([A-Ga-g])([#b♯♭]?)(-?\d+)?(?=$|[\s,;:])/g, (m, pre, n, x, oct) => { const v = PC[n.toUpperCase()] + sign(x) + semi; return pre + names(flat)[mod(v)] + (oct === undefined ? '' : Number(oct) + Math.floor(v / 12)); });
  const same = (a, b) => shiftName(a, 0).toUpperCase() === shiftName(b, 0).toUpperCase();

  // Un mapa corrido por el diapasón, igual de posición. Si no cabe, una octava más allá. Con cuerdas al aire no se puede correr: null.
  function shiftFrets(frets, semi, inst) {
    const mute = (f) => f === null || f === undefined || f === '' || String(f).toUpperCase() === 'X', on = frets.filter((f) => !mute(f)).map(Number);
    if (!on.length) return frets.slice(); if (inst !== 'bass' && semi && on.some((f) => f === 0)) return null;
    const lo = inst === 'bass' ? 0 : 1, top = Math.max(14, ...on), by = [semi, semi + 12, semi - 12].find((d) => on.every((f) => f + d >= lo && f + d <= top));
    return semi === 0 ? frets.slice() : by === undefined ? null : frets.map((f) => mute(f) ? f : Number(f) + by);
  }
  function shiftVoicing(v, semi, inst, flat) {
    if (!isObj(v)) return null; const out = copy(v);
    if (Array.isArray(v.frets)) { if (Number(v.capo) || v.barre) return semi ? null : out; out.frets = shiftFrets(v.frets, semi, inst); if (!out.frets) return null; delete out.midis; delete out.exactMidis; delete out.exactStrings; delete out.strings; if (semi === 0) return copy(v); }
    else if (Array.isArray(v.midis)) out.midis = v.midis.map((m) => Number(m) + semi);
    ['leftHand', 'rightHand'].forEach((h) => { if (isObj(out[h])) ['notes', 'pattern'].forEach((k) => { if (Array.isArray(out[h][k])) out[h][k] = out[h][k].map((n) => shiftNotes(n, semi, flat)); }); });
    ['bass', 'notes'].forEach((k) => { if (typeof out[k] === 'string') out[k] = shiftNotes(out[k], semi, flat); });
    if (Number.isFinite(out.rootPitchClass)) out.rootPitchClass = mod(out.rootPitchClass + semi); return out;
  }

  // Mueve todo lo que tiene notas. d: { project, draft, beats, voicings, notes }. Devuelve otra copia y no toca la que recibe.
  // Los mapas que no caben en el tono nuevo se guardan aparte (mapasAparte) y vuelven solos cuando la canción pasa a un tono donde sí caben.
  function move(data, semi, flat) {
    const d = copy(data), p = d.project || (d.project = {}), aside = [], back = [];
    const away = (e) => { aside.push(e); };
    const place = (at, v, inst, name, put, drop) => { const n = shiftVoicing(v, semi, inst, flat); if (n) put(n); else { drop(); away({ ...at, inst, name: shiftName(name, semi, flat), v: copy(v), t: semi }); } };
    const chords = (list, at) => (Array.isArray(list) ? list : []).forEach((c, i) => {
      if (!isObj(c)) return; const was = c.name; if (c.name) c.name = shiftName(c.name, semi, flat); ['bass', 'notes'].forEach((k) => { if (typeof c[k] === 'string') c[k] = shiftNotes(c[k], semi, flat); });
      if (isObj(c.voicings)) Object.keys(c.voicings).forEach((inst) => place({ in: at.in, s: at.s, k: i }, c.voicings[inst], inst, was, (n) => { c.voicings[inst] = n; }, () => { delete c.voicings[inst]; }));
    });
    const solos = (all) => Object.values(isObj(all) ? all : {}).forEach((s) => { if (!isObj(s)) return; if (s.key) s.key = shiftName(s.key, semi, flat); if (s.phrase) s.phrase = shiftNotes(s.phrase, semi, flat); });
    Object.entries(p.sections || {}).forEach(([s, list]) => chords(list, { in: 'song', s }));
    Object.entries((d.draft && d.draft.clones) || {}).forEach(([s, c]) => chords(c && c.items, { in: 'draft', s }));
    solos(p.sectionSolos); if (d.draft) solos(d.draft.importedSolos); if (p.soloKey) p.soloKey = shiftName(p.soloKey, semi, flat); if (p.soloPhrase) p.soloPhrase = shiftNotes(p.soloPhrase, semi, flat);
    const lib = p.voicingLibrary || {}; Object.keys(lib).forEach((inst) => { const next = {}; Object.entries(lib[inst] || {}).forEach(([key, v]) => { const name = key.replace(/^([A-G])B/, '$1b').replace(/(\/[A-G])B$/, '$1b'); place({ in: 'lib' }, v, inst, name, (n) => { next[shiftName(name, semi, flat).toUpperCase()] = n; }, () => {}); }); lib[inst] = next; });
    [['bassLines', [28, 33, 38, 43]], ['leadLines', [40, 45, 50, 55, 59, 64]]].forEach(([k, open]) => Object.values(p[k] || {}).forEach((line) => {
      if (!isObj(line)) return; if (line.root) line.root = shiftName(line.root, semi, flat);
      (line.events || []).forEach((e) => { if (!isObj(e) || e.rest) return; if (e.note) e.note = shiftNotes(e.note, semi, flat); if (Number.isFinite(e.midi) && e.midi !== null) e.midi += semi;
        if (Number.isFinite(e.fret) && e.fret !== null) { let f = e.fret + semi, i = e.stringIndex; while (f < 0 && i > 0) { f += open[i] - open[i - 1]; i--; } while (f > 15 && Number.isFinite(i) && i < open.length - 1) { f -= open[i + 1] - open[i]; i++; } if (f < 0) { f += 12; if (e.midi != null) e.midi += 12; if (e.note) e.note = shiftNotes(e.note, 12, flat); } e.fret = f; if (i !== e.stringIndex) { e.stringIndex = i; if (e.stringNumber) e.stringNumber = open.length - i; } } });
    }));
    const beats = d.beats || (d.beats = {}), was = copy(beats); Object.values(beats).forEach((s) => { if (isObj(s)) Object.keys(s).forEach((k) => { if (typeof s[k] === 'string') s[k] = shiftName(s[k], semi, flat); }); });
    Object.values(d.heard || {}).forEach((s) => Object.values(isObj(s) ? s : {}).forEach((h) => { h.n = shiftName(h.n, semi, flat); h.o = (h.o || []).map((x) => shiftName(x, semi, flat)); })); // los que se oyeron en los canales
    const base = (src, s, bar) => { let at = 0; const c = ((src.draft && src.draft.clones && src.draft.clones[s] && src.draft.clones[s].items) || (src.project && src.project.sections && src.project.sections[s]) || []).find((x) => (at += Math.max(1, Number(x.bars) || 1)) > bar); return (c && c.name) || ''; };
    const nameAt = (src, b, s, k) => { const [bar, beat] = k.split('_').map(Number); for (let t = beat; t >= 0; t--) if (b[s] && b[s][bar + '_' + t]) return b[s][bar + '_' + t]; return base(src, s, bar); };
    const maps = d.voicings || (d.voicings = {}); Object.keys(maps).forEach((s) => Object.keys(maps[s] || {}).forEach((k) => { const slot = maps[s][k]; Object.keys(slot || {}).forEach((inst) => place({ in: 'beat', s, k }, slot[inst], inst, nameAt(data, was, s, k), (n) => { slot[inst] = n; }, () => { delete slot[inst]; })); if (!Object.keys(slot || {}).length) delete maps[s][k]; }));
    Object.values(d.notes || {}).forEach((s) => (s && Array.isArray(s.notes) ? s.notes : []).forEach((n) => { if (Number.isFinite(n.midi)) n.midi += semi; }));
    // Los apartados de antes: vuelven si ahora caben, su acorde sigue ahí y nadie puso otro mapa en su lugar.
    (Array.isArray(data.project && data.project.mapasAparte) ? data.project.mapasAparte : []).forEach((e) => {
      const name = shiftName(e.name, semi, flat), t = e.t + semi, fit = t % 12 === 0 ? copy(e.v) : shiftVoicing(e.v, t, e.inst, flat); let slot = null, now = '';
      if (e.in === 'beat') { now = nameAt(d, beats, e.s, e.k); if (now) slot = (maps[e.s] || {})[e.k] || {}; }
      else if (e.in === 'lib') { now = name; slot = lib[e.inst] && { [e.inst]: lib[e.inst][name.toUpperCase()] }; }
      else { const c = ((e.in === 'draft' ? d.draft && d.draft.clones && d.draft.clones[e.s] && d.draft.clones[e.s].items : (p.sections || {})[e.s]) || [])[e.k]; if (c) { now = c.name; slot = c.voicings || {}; } }
      if (!slot || slot[e.inst] || !same(now, name)) return; if (!fit) { away({ ...e, name, t }); return; } back.push(e);
      if (e.in === 'beat') { maps[e.s] = maps[e.s] || {}; (maps[e.s][e.k] = maps[e.s][e.k] || {})[e.inst] = fit; } else if (e.in === 'lib') lib[e.inst][name.toUpperCase()] = fit; else { const c = (e.in === 'draft' ? d.draft.clones[e.s].items : p.sections[e.s])[e.k]; (c.voicings = c.voicings || {})[e.inst] = fit; }
    });
    if (aside.length) p.mapasAparte = aside; else delete p.mapasAparte;
    return d;
  }
  // De una tonalidad a otra por el camino corto: como mucho 6 medios tonos arriba o 5 abajo.
  const steps = (from, to) => { const n = mod(to - from); return n > 6 ? n - 12 : n; };

  const API = { move, shiftName, shiftNotes, shiftVoicing, keyName, flats, steps };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // ── En la aplicación ──
  const STORES = { beats: 's936_chart_beats_v1', voicings: 's936_chart_voicings_v1', notes: 's936_section_pentagram_v1', heard: 's936_chart_heard_v1' }, STRUCTURE = 's936_suitepro_structure_v4', TAKES = 's936_section_tracks_v1', SEEN = 's936_acordes_revisados_v1';
  const PARTS = ['sections', 'sectionSolos', 'soloKey', 'soloPhrase', 'voicingLibrary', 'bassLines', 'leadLines', 'mapasAparte', 'clave'];
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } }, el = (id) => document.getElementById(id);
  const bridge = () => root.Studio936AppBridge, english = () => document.documentElement.lang === 'en';
  let notice = null, timer = 0;
  const pickParts = (p) => { const o = {}; PARTS.forEach((k) => { if (p[k] !== undefined) o[k] = copy(p[k]); }); return o; };
  const gather = (p) => ({ project: pickParts(p), draft: copy(read(STRUCTURE).draft) || null, beats: read(STORES.beats), voicings: read(STORES.voicings), notes: read(STORES.notes), heard: read(STORES.heard) });
  function put(d) {
    Object.entries(STORES).forEach(([k, key]) => localStorage.setItem(key, JSON.stringify(d[k] || {}))); const st = read(STRUCTURE); if (d.draft) { st.draft = d.draft; localStorage.setItem(STRUCTURE, JSON.stringify(st)); }
    bridge().changeSong((p) => { PARTS.forEach((k) => { if (d.project[k] === undefined) delete p[k]; else p[k] = copy(d.project[k]); }); });
    root.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })); root.dispatchEvent(new CustomEvent('studio936:guide-changed', { detail: {} }));
  }
  // La clave de la canción: la que se eligió aquí o, si no, la que se oye en sus acordes y su melodía.
  function current(p) {
    if (isObj(p.clave) && Number.isFinite(p.clave.root)) return p.clave; const d = gather(p), A = root.Studio936Acordes, bars = [];
    const secs = d.draft && Object.keys(d.draft.clones || {}).length ? Object.fromEntries(Object.entries(d.draft.clones).map(([s, c]) => [s, c.items])) : d.project.sections || {};
    const keys = d.draft && Array.isArray(d.draft.parts) ? [...new Set(d.draft.parts.map((x) => x.section))] : Object.keys(secs);
    keys.forEach((s) => { const line = [], mel = ((d.notes[s] || {}).notes) || []; (secs[s] || []).forEach((c) => { for (let i = 0; i < Math.max(1, Number(c.bars) || 1); i++) line.push(c.name); }); const b = d.beats[s] || {}; Object.keys(b).forEach((k) => { const [bar, beat] = k.split('_').map(Number); if (beat === 0 && b[k]) line[bar] = b[k]; });
      const top = Math.max(line.length, ...mel.map((n) => n.bar + 1)); for (let i = 0; i < top; i++) bars.push({ chord: line[i] || '', notes: mel.filter((n) => n.bar === i) }); });
    const k = A && A.findKey ? A.findKey(bars) : null; return k ? { root: k.root, minor: !!k.minor } : { root: 0, minor: false };
  }
  let shown = null;
  function paint() {
    const sel = el('s936KeySelect'); if (!sel || !bridge() || !bridge().changeSong) return; bridge().changeSong((p) => { shown = current(p); }, true);
    const word = english() ? 'Key' : 'Clave'; [...sel.options].forEach((o, i) => { const t = word + ': ' + keyName({ root: i, minor: shown.minor }); if (o.textContent !== t) o.textContent = t; }); sel.selectedIndex = mod(shown.root);
  }
  const takes = () => { const set = new Set(); Object.values(read(TAKES)).forEach((l) => (Array.isArray(l) ? l : []).forEach((t) => { const id = String(t.instrument || ''); if (!/^bateria/.test(id)) set.add(t.instrumentLabel || (/^voz/.test(id) ? 'Voz' : id) || 'Canal'); })); return [...set]; };
  function close() { clearTimeout(timer); if (notice) notice.remove(); notice = null; }
  function say(text, warn, undo) {
    close(); if (!el('s936to-css')) { const c = document.createElement('style'); c.id = 's936to-css'; c.textContent = `.s936to{position:fixed;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99996;display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;width:max-content;max-width:min(760px,calc(100vw - 32px));box-sizing:border-box;padding:14px 18px;border-radius:14px;background:#10181a;border:1px solid rgba(0,255,204,.4);box-shadow:0 14px 40px rgba(0,0,0,.55);color:#e8f4f2;font:500 15px/1.45 inherit;font-family:inherit}.s936to>div{display:flex;flex-direction:column;gap:3px;flex:1 1 300px}.s936to b{font-size:16px}.s936to .is-warn{color:#ffd98a}.s936to nav{display:flex;gap:8px;margin-left:auto}.s936to button{font:inherit;font-size:15px;min-height:44px;padding:0 16px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:#172124;color:#e8f4f2;cursor:pointer}.s936to button:first-child{border-color:#00ffcc;color:#00ffcc}`; document.head.append(c); }
    notice = document.createElement('div'); notice.className = 's936to'; notice.setAttribute('role', 'status'); const box = document.createElement('div'), nav = document.createElement('nav'); const line = (tag, t, cls) => { const n = document.createElement(tag); n.textContent = t; if (cls) n.className = cls; box.append(n); };
    line('b', text[0]); if (text[1]) line('span', text[1]); if (warn) line('span', warn, 'is-warn'); const btn = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; nav.append(b); };
    if (undo) btn(english() ? 'Undo' : 'Deshacer', undo); btn(english() ? 'OK' : 'Entendido', close); notice.append(box, nav); document.body.append(notice); if (!warn) timer = setTimeout(close, 12000);
  }
  const quiet = () => { try { root.Studio936SuiteProChart?.stopChartRhythmConsole?.({}); } catch (_) {} try { if (bridge().isMainPlaying()) bridge().stopPlayback(); } catch (_) {} };
  function change(to) {
    let from = null, before = null; quiet(); bridge().changeSong((p) => { from = current(p); before = gather(p); }, true);
    const semi = steps(from.root, to), key = { root: mod(to), minor: from.minor }; if (!semi) { paint(); return; }
    const after = move(before, semi, flats(key)); after.project.clave = key;
    try { put(after); } catch (e) { try { put(before); } catch (_) {} paint(); say([english() ? 'The key was not changed.' : 'No se cambió la clave.', english() ? 'There is no space left in this browser.' : 'No hay espacio en este navegador. Tu canción quedó como estaba.']); return; }
    try { const seen = JSON.parse(localStorage.getItem(SEEN) || '[]'); if (Array.isArray(seen) && seen.length) localStorage.setItem(SEEN, JSON.stringify([...new Set([...seen, ...seen.map((s) => { const [c, n] = String(s).split('|'); return shiftName(c, semi, flats(key)) + '|' + (n || '').replace(/:(-?\d+):/g, (m, x) => ':' + (Number(x) + semi) + ':'); })])])); } catch (_) {}
    const now = () => { let s = ''; bridge().changeSong((p) => { s = JSON.stringify(gather(p)); }, true); return s; }, print = now(), rec = takes(), a = keyName(from), b = keyName(key), much = Math.abs(semi), en = english();
    const away = (after.project.mapasAparte || []).filter((e) => e.in === 'beat').length; paint();
    say([en ? `Song moved from ${a} to ${b}` : `Tu canción pasó de ${a} a ${b}`, (en ? `${much} semitone${much > 1 ? 's' : ''} ${semi > 0 ? 'up' : 'down'}: chords, maps and melody.` : `${much} ${much > 1 ? 'medios tonos' : 'medio tono'} ${semi > 0 ? 'arriba' : 'abajo'}: acordes, mapas y melodía.`) + (away ? (en ? ` ${away} map(s) with open strings use the standard shape here; yours return when they fit.` : ` ${away === 1 ? 'Un mapa con cuerdas al aire usa' : away + ' mapas con cuerdas al aire usan'} aquí la posición normal; el tuyo vuelve al regresar.`) : '')],
      rec.length ? (en ? `Recorded audio stays in ${a}: ${rec.join(', ')}.` : `Lo grabado sigue en ${a}: ${rec.join(', ')}. Vuelve a grabarlo en ${b} o deshaz el cambio.`) : '',
      () => { quiet(); if (now() === print) { put(before); paint(); close(); } else { close(); change(from.root); } });
  }
  function start() { const sel = el('s936KeySelect'); if (!sel) return; sel.addEventListener('change', () => change(sel.selectedIndex)); ['studio936:section-chords-updated', 'studio936:chart-mounted', 'studio936:guide-changed', 'studio936:chart-drawn'].forEach((n) => root.addEventListener(n, () => { clearTimeout(paint.t); paint.t = setTimeout(paint, 60); })); new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); paint(); }
  const now = () => { let k = null; bridge()?.changeSong?.((p) => { k = current(p); }, true); return k; };
  root.Studio936Tono = { ...API, now, change, paint, say, close }; if (document.readyState === 'complete') setTimeout(start, 0); else root.addEventListener('load', () => setTimeout(start, 0));
})(typeof window !== 'undefined' ? window : globalThis);
