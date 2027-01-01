// Studio 936 — Mi nube: los karaokes, los audios, los álbumes, las portadas y el trabajo del Estudio se guardan también con la cuenta.
// Las canciones y las grabaciones de sus canales suben aparte (js/nube.js y js/suite-pro-library.js). La pantalla está en libreria/src/MiNube.jsx.
//
// Reglas:
// - Nada se pisa. De cada cosa se recuerda cómo quedó la última vez que aquí y allá eran iguales («libro»). Si cambió en un solo lado,
//   pasa al otro; si cambió en los dos, se junta campo por campo, y si es el mismo trabajo, quedan las dos.
// - Nada se borra por sorpresa. Que algo falte en este equipo no lo borra de la nube: vuelve. Solo se borra lo que la persona quitó, y queda 30 días en la papelera.
//   Lo que se quitó en otro equipo se conserva aquí.
// - Los archivos van en pedazos de 8 MB que se llaman por su huella: si se corta el internet, sigue donde iba, y lo repetido no sube dos veces.
// - Lo pesado no baja solo: llega la ficha, y el audio se trae la primera vez que se usa.
(() => {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis, API = 'https://studio936-escenario-api.ripuz.workers.dev/api/nube', PIECE = 8 * 1024 * 1024, HEAVY = 3e6, HUGE = 200e6, SUFFIX = ' (versión de este equipo)';

  // ── Las cuentas ── Sin pantalla ni internet, para poderlas probar (pruebas/respaldo.prueba.js).
  const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((n) => [n, v[n]])) : v)) ?? '';
  const same = (a, b) => canon(a) === canon(b);
  // mine: { changed } o null si no está en este equipo. rec: lo que se recuerda, o null. cloud: { rev, gone } o null. marked: la persona la quitó aquí.
  function decide({ mine, rec, cloud, marked }) {
    const known = !!(rec && rec.rev);
    if (marked && !mine) return !cloud || cloud.gone ? 'olvida' : known && rec.rev === cloud.rev ? 'borra' : 'trae'; // si otro equipo la cambió después, gana el trabajo
    if (!mine) return !cloud ? 'olvida' : cloud.gone ? 'nada' : 'trae';
    if (!cloud || cloud.gone) return known && !mine.changed ? 'fuera' : 'sube';
    if (!known) return 'junta';
    return rec.rev === cloud.rev ? (mine.changed ? 'sube' : 'igual') : mine.changed ? 'junta' : 'trae';
  }
  // Junta dos versiones, campo por campo, con la última en que eran iguales. twice: los campos que son trabajo; si cambiaron distinto en los dos lados, quedan las dos.
  function merge(base, mine, theirs, twice = []) {
    const out = { ...theirs }; let two = false;
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      if (same(mine[k], theirs[k]) || (base && same(mine[k], base[k]))) continue;
      if ((!base || !same(theirs[k], base[k])) && twice.includes(k)) two = true;
      if (mine[k] === undefined) delete out[k]; else out[k] = mine[k];
    }
    return { doc: out, two };
  }
  const pick = (o, out) => Object.fromEntries(Object.entries(o).filter(([k, v]) => !out.includes(k) && v !== undefined));
  if (typeof module !== 'undefined' && module.exports) { module.exports = { decide, merge, same }; return; }

  // ── Las bases de datos del estudio ── Las mismas que usan el karaoke, la Librería, los canales y el Estudio.
  const KEYED = (...l) => (d) => l.forEach(([n, o]) => d.createObjectStore(n, o)), opened = {}, DBS = {
    libro: ['s936_nube', KEYED(['libro'], ['quitadas'])], karaoke: ['s936_karaoke', KEYED(['songs', { keyPath: 'id' }], ['audio'])], media: ['s936_library_media', KEYED(['audio'], ['faces'], ['waves'])],
    caja: ['s936_caja', KEYED(['sonidos', { keyPath: 'id' }], ['cajas', { keyPath: 'id' }])], pistas: ['studio936_pistas_audio', KEYED(['audio'])], estudio: ['s936_estudio', KEYED(['canciones', { keyPath: 'id' }], ['audio', { keyPath: 'k' }])] };
  const base = (n) => opened[n] || (opened[n] = new Promise((ok, no) => { const r = indexedDB.open(DBS[n][0], 1); r.onupgradeneeded = () => DBS[n][1](r.result); r.onsuccess = () => { r.result.onclose = () => { delete opened[n]; }; ok(r.result); }; r.onerror = () => { delete opened[n]; no(r.error); }; }));
  async function db(n, store, mode, f) { const d = await base(n); return new Promise((ok, no) => { const t = d.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || new Error('guardar')); }); }
  const get = (n, s, k) => db(n, s, 'readonly', (o) => o.get(k)), all = (n, s) => db(n, s, 'readonly', (o) => o.getAll()), keys = (n, s) => db(n, s, 'readonly', (o) => o.getAllKeys()), put = (n, s, v, k) => db(n, s, 'readwrite', (o) => (k === undefined ? o.put(v) : o.put(v, k))), cut = (n, s, k) => db(n, s, 'readwrite', (o) => o.delete(k));

  const L = () => root.Studio936Library, B = () => L().respaldo, T = () => root.Studio936TrackRecorder, newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const asBlob = (x) => (x && !(x instanceof Blob) && x.bytes ? new Blob([x.bytes], { type: x.type }) : x || null);

  // ── Qué se guarda ── De cada clase: list() lo que hay en este equipo: { id, title, doc, soft, files: [{ n, stamp }] }.
  // doc: lo que cuenta como cambio. soft: viaja, pero no cuenta (cuándo se usó, en qué paso iba). files: solo los que están aquí; stamp cambia si cambia el archivo.
  // fill(id, doc, soft): pone en este equipo lo que llegó. blob(id, n), set(id, n, blob), free(id): el archivo.
  const listOf = (kind, own = []) => ({
    list: async () => B().store()[kind + 's' in B().store() ? kind + 's' : kind].filter((x) => !x.made).map((x) => ({ id: x.id, title: x.title || x.name || '', doc: pick(x, ['id', ...own]), soft: {}, files: [] })),
    async fill(id, doc) { const s = B().store(), l = s[kind + 's' in s ? kind + 's' : kind], was = l.find((x) => x.id === id); if (!was) l.push({ ...doc, id }); else { Object.keys(was).forEach((k) => { if (k !== 'id' && !own.includes(k) && !(k in doc)) delete was[k]; }); Object.assign(was, doc); } B().save(); }, newId: () => newId(kind[0])
  });
  const audios = listOf('audio', ['diskFileName', 'fileAt', 'disk']), takesIn = (p) => Object.values((p && p.canales && p.canales.takes) || {}).flat().flatMap((t) => (t ? [t, t.original] : [])).filter(Boolean);
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } }, pedals = () => read('s936_pedales_mios_v1', {}), pedalId = (board, m) => m.id || board + '.' + root.Studio936Nube.hash(m.name);
  const loopSongs = () => { const l = read('s936_looper_cancion_v1', {}).list; return Array.isArray(l) ? l : []; }, loops = () => new Map([['', read('s936_looper_v1', null)], ...loopSongs().map((x) => [x.slot, x.d])].filter(([, d]) => Array.isArray(d?.tracks))), loopId = (slot) => (/\|otro:([\w-]+)$/.test(slot) ? RegExp.$1 : slot ? 'p.' + root.Studio936Nube.hash(slot) : 'libre'), layersOf = (d) => d.tracks.flatMap((t) => (t.layers || []).flatMap((l) => [l.id, l.raw])).filter(Boolean);
  const KINDS = {
    album: listOf('album'), youtube: listOf('youtube'), radio: listOf('radio'),
    portada: {
      eager: true, newId: () => newId('p'), async list() { const k = await keys('media', 'faces'), v = await all('media', 'faces'); return k.map((id, i) => ({ id: String(id), title: '', doc: {}, soft: {}, files: [{ n: '0', stamp: v[i].size + v[i].type }] })); },
      async fill() {}, bare: true, blob: (id) => get('media', 'faces', id), async set(id, n, blob) { await B().putFace(id, blob); return blob.size + blob.type; }
    },
    audio: {
      ...audios, heavy: true, async list() { const have = new Set((await keys('media', 'audio')).map(String)), s = B().store(); return (await audios.list()).map((x) => ({ ...x, files: ((a) => (a?.disk ? [{ n: '0', stamp: 'disco' + a.disk.size }] : have.has(x.id) ? [{ n: '0', stamp: String(a?.fileAt || 0) }] : []))(s.audios.find((a) => a.id === x.id)) })); },
      // disk: una sesión larga que vive en una carpeta del computador (la aplicación). Se lee por pedazos, sin cargarla toda.
      blob: async (id) => { const a = B().store().audios.find((x) => x.id === id); return a?.disk ? root.Studio936Disco?.blob(a.disk) || null : get('media', 'audio', id); }, async set(id, n, blob) { await put('media', 'audio', blob, id); B().gotAudio(id); return String(B().store().audios.find((a) => a.id === id)?.fileAt || 0); }, async free(id) { await cut('media', 'audio', id); B().lostAudio(id); }
    },
    karaoke: {
      heavy: true, twice: ['lines', 'sheet', 'stems'], newId: () => crypto.randomUUID(), busy: (id) => root.Studio936KaraokeMp3?.current?.() === id,
      async list() { const have = new Set((await keys('karaoke', 'audio')).map(String)); return (await all('karaoke', 'songs')).map((s) => ({ id: s.id, title: s.title || '', doc: pick(s, ['id', 'used']), soft: { used: s.used }, files: s.stems.map((_, i) => String(i)).filter((n) => have.has(s.id + '/' + n)).map((n) => ({ n, stamp: '1' })) })); },
      async fill(id, doc, soft) { const was = await get('karaoke', 'songs', id); await put('karaoke', 'songs', { ...doc, id, used: Math.max(was?.used || 0, soft.used || 0) }); L().karaokesChanged(true); },
      blob: (id, n) => get('karaoke', 'audio', id + '/' + n), async set(id, n, blob) { await put('karaoke', 'audio', blob, id + '/' + n); return '1'; }, async free(id) { await db('karaoke', 'audio', 'readwrite', (o) => o.delete(IDBKeyRange.bound(id + '/', id + '/\uffff'))); }
    },
    // El audio que la canción solo nombra: los canales que nacieron de un karaoke, de un audio o del Looper, las capas de la práctica y las vueltas del Looper.
    // Y la original completa de una toma que no cupo entera en las grabaciones (más de 24 MB, ver exact en js/grabar.js).
    canal: {
      heavy: true, bare: true, newId: () => newId('n'), async list() { const have = new Set((await keys('pistas', 'audio')).map(String)), use = new Set(); [...L().getCompositions().map((c) => c.project), ...await recipes()].forEach((p) => (takesIn(p).forEach((t) => t.audio && use.add(t.audio)), (p?.capas || []).forEach((l) => l?.id && use.add(l.id)), (root.Studio936Loops?.audiosDe(p) || []).forEach((k) => use.add(k)))); (root.Studio936Loops?.libreria.lista() || []).forEach((l) => use.add(l.audio)); [...loops()].forEach(([, d]) => layersOf(d).forEach((k) => use.add(k))); for (const t of L().getCompositions().flatMap((c) => takesIn(c.project))) if (!t.audio && !t.exact && (t.durationSec || 0) > 75 && have.has(t.id) && !use.has(t.id) && ((await get('pistas', 'audio', t.id))?.size || 0) > 24e6) use.add(t.id); return [...use].filter((k) => have.has(k)).map((id) => ({ id, title: '', doc: {}, soft: {}, files: [{ n: '0', stamp: '1' }] })); },
      async fill() {}, blob: async (id) => asBlob(await get('pistas', 'audio', id)), async set(id, n, blob) { if (!await T().keepAudio(id, blob)) throw new Error('guardar'); return '1'; }
    },
    // Los sonidos de pedales que la persona guardó con su nombre (js/pedales.js).
    pedal: {
      twice: ['pedals'], newId: () => newId('m'), async list() { return Object.entries(pedals()).flatMap(([board, l]) => (Array.isArray(l) ? l : []).filter((m) => m && typeof m.name === 'string').map((m) => ({ id: pedalId(board, m), title: m.name, doc: { title: m.name, board, pedals: m.pedals }, soft: {}, files: [] }))); },
      async fill(id, { title, board, pedals: p }) { const o = pedals(), l = (Array.isArray(o[board]) ? o[board] : []).filter((m) => m && m.name && pedalId(board, m) !== id); let name = title; for (let n = 2; l.some((m) => m.name === name); n++) name = title + ' ' + n; o[board] = [...l, { id, name, pedals: p }]; localStorage.setItem('s936_pedales_mios_v1', JSON.stringify(o)); }
    },
    // Los sonidos que la persona hizo en el Sintetizador y guardó para todas sus canciones (js/sintetizador.js).
    sinte: {
      newId: () => root.Studio936Sintetizador.nuevoId(), async list() { return root.Studio936Sintetizador.libreria.lista().map(({ id, ...doc }) => ({ id, title: doc.nombre, doc, soft: {}, files: [] })); },
      async fill(id, doc) { root.Studio936Sintetizador.libreria.guarda({ ...doc, id }); }
    },
    // Los loops que la persona trajo (js/loops.js): aquí va cómo se cortan; su audio sube como «canal».
    loop: {
      newId: () => newId('loop'), async list() { return root.Studio936Loops.libreria.lista().map(({ id, partes, vol, ...doc }) => ({ id, title: doc.nombre, doc, soft: {}, files: [] })); },
      async fill(id, doc) { root.Studio936Loops.libreria.guarda(doc); }
    },
    // La Caja de ritmos: los sonidos grabados o traídos por la persona y las cajas armadas con ellos (la Caja de ritmos).
    sonido: {
      eager: true, newId: () => newId('s'), async list() { return (await all('caja', 'sonidos')).map((x) => ({ id: x.id, title: x.name, doc: { title: x.name, rate: x.rate }, soft: { at: x.at }, files: x.x?.length ? [{ n: '0', stamp: String(x.x.length) }] : [] })); },
      async fill(id, doc, soft) { const was = await get('caja', 'sonidos', id); await put('caja', 'sonidos', { at: soft.at || Date.now(), x: new Float32Array(0), ...was, id, name: doc.title, rate: doc.rate }); root.Studio936CajaPropia?.(); },
      async blob(id) { const r = await get('caja', 'sonidos', id); return r?.x?.length ? new Blob([r.x], { type: 'application/octet-stream' }) : null; }, async set(id, n, blob) { const r = await get('caja', 'sonidos', id), x = new Float32Array(await blob.arrayBuffer()); await put('caja', 'sonidos', { ...r, x }); root.Studio936CajaPropia?.(); return String(x.length); }
    },
    caja: {
      twice: ['pads', 'box'], newId: () => newId('k'), async list() { return (await all('caja', 'cajas')).map((x) => ({ id: x.id, title: x.name, doc: { title: x.name, box: x.box, pads: x.pads }, soft: { at: x.at }, files: [] })); },
      async fill(id, doc, soft) { await put('caja', 'cajas', { id, name: doc.title, at: soft.at || Date.now(), box: doc.box, pads: doc.pads }); root.Studio936CajaPropia?.(); }
    },
    // El Looper: el de la Librería y el de cada parte de una canción. Aquí va cómo está armado; el audio de sus vueltas sube como «canal».
    looper: {
      busy: () => !!root.Studio936LooperAl?.busy(), newId: () => newId('l'), async list() { return [...loops()].filter(([, d]) => layersOf(d).length).map(([slot, d]) => ({ id: loopId(slot), title: slot ? 'Looper de una canción' : 'Looper', doc: { slot, d: { ...d, sel: undefined } }, soft: {}, files: [] })); },
      // Si los dos equipos lo cambiaron, se juntan las pistas: lo de allá, y de aquí lo que allá no está.
      join: (mine, theirs) => { const a = mine.d, b = theirs.d, has = new Set(layersOf(b)), more = a.tracks.filter((t) => t.layers.some((l) => !has.has(l.id))); if (!more.length) return theirs; const fit = Math.abs((a.L / a.rate) - (b.L / b.rate)) < .01; if (!fit || b.tracks.filter((t) => t.layers.length).length + more.length > 8) return null; const ids = new Set(b.tracks.map((t) => t.id)); return { ...theirs, d: { ...b, tracks: [...b.tracks.filter((t) => t.layers.length), ...more.map((t) => (ids.has(t.id) ? { ...t, id: t.id + 'b' } : t))] } }; },
      async fill(id, { slot, d }) { if (id !== loopId(slot)) slot = slot + '|otro:' + id; if (!slot) localStorage.setItem('s936_looper_v1', JSON.stringify(d)); else { const l = loopSongs().filter((x) => x.slot !== slot); localStorage.setItem('s936_looper_cancion_v1', JSON.stringify({ list: [{ slot, d }, ...l] })); } root.Studio936LooperAl?.fresh(); }
    },
    // Del Estudio sube el trabajo (mezcla, cortes, notas, arreglos, vistos buenos) y la receta: cómo era la canción al pasarla. El sonido de los canales se vuelve a armar con eso.
    estudio: {
      twice: ['st', 'ver'], newId: () => newId('r'), busy(id) { const P = root.Studio936ProduccionApp; if (P?.motor.reel?.id !== id) return false; if (document.querySelector('#s936Produccion .pd')) return true; P.E.release(); return false; },
      async list() {
        const have = new Set((await keys('estudio', 'audio')).map(String)), songs = L().getCompositions(), hold = {}, out = [];
        for (const m of await all('estudio', 'canciones')) {
          const { step, ...st } = m.st || {}, ver = m.ver || 'v' + m.rev, own = songs.find((c) => c.id === m.song), files = [], marks = { ...m.marks }; let p = await recipeOf(m, have); const head = have.has(m.id + '|' + m.rev + '|') && (await get('estudio', 'audio', m.id + '|' + m.rev + '|'))?.head, guests = head ? head.tracks.filter((t) => t.guest).map((t) => [t.id, t.plays || null]) : m.guests || [];
          if (!p && own && L().printOf(own.project) === m.print) { p = own.project; await put('estudio', 'audio', { k: m.id + '|' + m.rev + '|proyecto', text: JSON.stringify(p) }).catch(() => {}); } // las que se pasaron antes de que existiera Mi nube
          if (p) {
            const mine = new Map(takesIn(own && own.project).map((t) => [t.id, t])); files.push({ n: 'proyecto', stamp: ver }); hold[m.id] = takesIn(p).flatMap((t) => [t.id, ...(t.audio ? [t.audio] : [])]);
            for (const t of takesIn(p)) { const c = mine.get(t.id) || {}, at = c.cloudFileUrl ? c : t.cloudFileUrl ? t : null; if (at) marks[t.id] = [at.cloudTrackId, at.cloudFileUrl]; else if (!t.audio && !marks[t.id] && !mine.has(t.id) && await T().localAudio(t.id)) files.push({ n: 'toma:' + t.id, stamp: '1' }); } // una grabación que no está en ninguna canción guardada sube con la copia
          }
          out.push({ id: m.id, title: m.title, doc: { ...pick(m, ['id', 'rev', 'at', 'seen', 'fresh', 'again', 'todo', 'loose', 'far', 'st']), ver, marks, guests, st }, soft: { at: m.at, seen: m.seen, todo: m.todo, step }, files });
        }
        try { localStorage.setItem('s936_estudio_tomas', JSON.stringify(hold)); } catch (_) {} return out;
      },
      async fill(id, doc, soft) { const was = await get('estudio', 'canciones', id); await put('estudio', 'canciones', { ...doc, id, rev: was?.rev || '', at: Math.max(was?.at || 0, soft.at || 0), seen: Math.max(was?.seen || 0, soft.seen || 0) || undefined, todo: soft.todo || [], fresh: false, st: doc.st && Object.keys(doc.st).length ? { ...doc.st, ...(soft.step ? { step: soft.step } : {}) } : null, far: !was || was.far || (was.ver || 'v' + was.rev) !== doc.ver }); root.Studio936ProduccionApp?.E.relist?.(); },
      async blob(id, n) { if (n !== 'proyecto') return T().localAudio(n.slice(5)); const m = await get('estudio', 'canciones', id), r = m && await get('estudio', 'audio', id + '|' + m.rev + '|proyecto'); return r ? new Blob([r.text], { type: 'application/json' }) : null; },
      async set(id, n, blob) { if (n !== 'proyecto') { await T().keepAudio(n.slice(5), blob); return '1'; } const m = await get('estudio', 'canciones', id); if (m.rev) return m.ver; await put('estudio', 'audio', { k: id + '||proyecto', text: await blob.text() }); return m.ver; }
    }
  };
  const ORDER = ['album', 'portada', 'youtube', 'radio', 'pedal', 'sinte', 'loop', 'sonido', 'caja', 'looper', 'estudio', 'audio', 'karaoke', 'canal'];
  async function recipeOf(m, have) { const k = m.id + '|' + m.rev + '|proyecto'; if (have && !have.has(k)) return null; const r = await get('estudio', 'audio', k); try { return r ? JSON.parse(r.text) : null; } catch (_) { return null; } }
  async function recipes() { const have = new Set((await keys('estudio', 'audio')).map(String)), out = []; for (const m of await all('estudio', 'canciones')) { const p = await recipeOf(m, have); if (p) out.push(p); } return out; }

  // ── Hablar con el servidor ──
  async function call(way, path = '', body, raw) {
    let r; try { r = await fetch(API + path, { method: way, credentials: 'include', signal: AbortSignal.timeout(raw ? 240000 : 45000), ...(body === undefined ? {} : { headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json' }, body: raw ? body : JSON.stringify(body) }) }); } catch (_) { throw { code: 'red' }; }
    if (raw === 'trae' && r.ok) return r.arrayBuffer(); const d = await r.json().catch(() => ({})); if (!r.ok) throw { ...d, code: r.status === 404 && d.error !== 'no_esta' ? 'sin_servidor' : d.error || 'interno', status: r.status }; return d;
  }
  const hex = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');
  async function slices(blob) { const parts = []; for (let a = 0; a < blob.size; a += PIECE) parts.push(await hex(await blob.slice(a, a + PIECE).arrayBuffer())); return { size: blob.size, type: blob.type || '', parts }; }

  // ── En qué va ── Lo que mira la pantalla.
  // phase: '' | mira | sube | trae. why: por qué no avanza (red, datos, lleno, sin_servidor, interno). marks: el estado de cada cosa, 'kind|id' → nube, aqui, sube, fuera, otra, lleno, falla.
  const S = { phase: '', what: '', part: 0, why: '', space: null, things: [], days: 30, marks: {}, far: {}, busy: false, at: 0, items: {}, bring: null, down: {}, left: 0, leftSize: 0 };
  let timer = 0, again = false, tries = 0, pushNow = false, drawn = 0; const key = (kind, id) => kind + '|' + id, tell = (x, now) => { Object.assign(S, x); if (now || performance.now() - drawn > 120) { drawn = performance.now(); L()?.motor.bump(); } };
  const who = () => L()?.getCurrentUser() || null, sure = (me) => { if (who()?.id !== me) throw { code: 'otra_cuenta' }; };
  const byData = () => { const c = navigator.connection; return !!c && (c.saveData === true || c.type === 'cellular'); }, setting = { get data() { return localStorage.getItem('s936_nube_datos') === '1'; }, set data(v) { localStorage.setItem('s936_nube_datos', v ? '1' : '0'); } };
  const page = (me, kind, id) => me + '|' + kind + '|' + id;
  // ── Lo grande lo decide la persona ── Por equipo: 'kind|id' → 1, solo aquí; 0, también en la nube. Lo que pesa más de 200 MB y nadie ha escogido espera («elige»); una sesión en disco, sin escoger, se queda aquí.
  const CHOICE = 's936_nube_solo_aqui', BIG = ['audio', 'karaoke'], picked = () => read(CHOICE, {}), onDisk = (kind, id) => kind === 'audio' && !!B().store().audios.find((a) => a.id === id)?.disk;
  const choice = (kind, id) => { const v = picked()[key(kind, id)]; return v === 1 || (v === undefined && onDisk(kind, id)) ? 'aqui' : 'nube'; };
  async function choose(kind, id, what) {
    const all = picked(); all[key(kind, id)] = what === 'aqui' ? 1 : 0; localStorage.setItem(CHOICE, JSON.stringify(all)); S.marks[key(kind, id)] = what === 'aqui' ? 'solo' : 'aqui'; tell({}, true); if (!who()) return; if (S.busy) again = true; else await now(true);
  }
  const printOf = (x) => root.Studio936Nube.hash(canon(x.doc)), moved = (x, rec) => x.files.some((f) => rec?.files?.[f.n]?.stamp !== f.stamp), changed = (x, rec) => !rec || rec.print !== printOf(x) || moved(x, rec);

  // ── Un archivo que está en la nube y no en este equipo ── Se trae una sola vez, y queda. Null: no está, o no hay internet.
  const coming = new Map();
  function file(kind, id, n = '0') {
    const k = key(kind, id) + '|' + n; if (coming.has(k)) return coming.get(k); const p = bringFile(kind, id, n).catch((e) => { if (e?.code !== 'red') console.warn('[Mi nube]', kind, e); return null; }).finally(() => { coming.delete(k); delete S.down[key(kind, id)]; tell({}, true); }); coming.set(k, p); return p;
  }
  async function bringFile(kind, id, n) {
    const me = who()?.id; if (!me || navigator.onLine === false) return null; const at = page(me, kind, id), rec = await get('libro', 'libro', at), f = rec?.files?.[n]; if (!f) return null;
    const got = []; for (const [i, sha] of f.parts.entries()) { tell({ down: { ...S.down, [key(kind, id)]: i / f.parts.length } }); const b = await call('GET', '/pieza/' + sha, undefined, 'trae'); if (await hex(b) !== sha) throw { code: 'huella' }; got.push(b); }
    const blob = new Blob(got, { type: f.type }); let stamp; try { stamp = await KINDS[kind].set(id, n, blob); } catch (e) { console.warn('[Mi nube] no cupo', e); return blob; } // suena ahora, aunque no quepa
    const now = await get('libro', 'libro', at); if (now?.files?.[n]) { now.files[n].stamp = stamp; await put('libro', 'libro', now, at); } return blob;
  }
  // ¿Está en la nube y le falta algún archivo en este equipo?
  const isFar = (kind, id) => !!S.far[key(kind, id)], farSize = (kind, id) => S.far[key(kind, id)] || 0;

  // ── Una vuelta ── Mira la nube, trae lo nuevo y sube lo que falta.
  async function round() {
    const me = who()?.id; if (!me || navigator.onLine === false) return; if (T()?.isRecordingActive?.()) throw { code: 'graba' }; await B().ready; await L().compositionsReady();
    tell({ phase: 'mira', what: '', part: 0, why: '' }, true); const ix = await call('GET'); sure(me); const cloud = new Map(ix.things.map((t) => [key(t.kind, t.id), t])); tell({ space: ix.space, days: ix.days, things: ix.things });
    const book = new Map(), others = new Set(), pages = await keys('libro', 'libro'), recs = await all('libro', 'libro'), gone = new Set();
    pages.forEach((k, i) => { const [u, kind, ...id] = k.split('|'), n = key(kind, id.join('|')); if (u === me) book.set(n, recs[i]); else others.add(n); });
    for (const k of await keys('libro', 'quitadas')) { const [u, ...n] = k.split('|'); if (u === me || !u) gone.add(n.join('|')); }
    const save = async (n, rec) => { sure(me); book.set(n, rec); await put('libro', 'libro', rec, me + '|' + n); }, forget = async (n) => { book.delete(n); await cut('libro', 'libro', me + '|' + n); for (const u of [me, '']) await cut('libro', 'quitadas', u + '|' + n); };
    const marks = {}, far = {}, items = {}, push = [], pull = [], erase = [];

    const off = [], sizes = new Map();
    for (const kind of ORDER) {
      const K = KINDS[kind]; let mine; try { mine = new Map((await K.list()).map((x) => [x.id, x])); if (BIG.includes(kind)) for (const x of mine.values()) if (!book.get(key(kind, x.id))?.rev || picked()[key(kind, x.id)] !== undefined || onDisk(kind, x.id)) { let n = 0; for (const f of x.files) n += (await K.blob(x.id, f.n).catch(() => null))?.size || 0; sizes.set(key(kind, x.id), n || (kind === 'audio' && B().store().audios.find((a) => a.id === x.id)?.disk?.size) || 0); } } catch (e) { console.warn('[Mi nube]', kind, e); continue; } // si este equipo no deja leer algo, no se toca lo de la nube
      const byCid = new Map([...book].filter(([n]) => n.startsWith(kind + '|')).map(([n, r]) => [r.cid, n.slice(kind.length + 1)])), seen = new Set();
      const one = (id, x, t) => {
        const n = key(kind, id), rec = book.get(n) || null; seen.add(t ? t.id : rec?.cid || id); if (!x && K.bare && rec?.rev && !gone.has(n)) x = { id, title: '', doc: {}, soft: {}, files: [] }; // su ficha es solo el archivo: que no esté aquí no es que falte
        if (x && others.has(n) && !book.has(n)) { marks[n] = 'otra'; return; }
        if (x && BIG.includes(kind)) {
          const v = picked()[n], size = sizes.get(n) ?? 0, ask = v === undefined && !rec?.rev && !onDisk(kind, id) && size >= HUGE, only = !ask && choice(kind, id) === 'aqui';
          if (ask || only) { items[n] = { kind, id, title: x.title, size }; marks[n] = ask ? 'elige' : 'solo'; if (only && t && !t.gone && rec?.rev === t.rev && x.files.length) off.push({ kind, id, n, rec }); return; }
        }
        const what = decide({ mine: x && { changed: changed(x, rec) }, rec, cloud: t, marked: gone.has(n) }), j = { kind, K, id, n, x, rec, t, what }; if (K.heavy || kind === 'estudio') if (kind !== 'canal' && (x || what === 'trae')) items[n] = { kind, id, title: x?.title || t?.title || '', size: (t && !t.gone && t.size) || 0 }; if (x) marks[n] = what === 'fuera' ? 'fuera' : what === 'igual' ? safe(K, rec) : 'aqui';
        if (what === 'sube') push.push(j); else if (what === 'trae' || what === 'junta') pull.push(j); else if (what === 'borra') erase.push(j); else if (what === 'olvida') erase.push(j);
        else if (what === 'fuera' && rec && !rec.off) rec.off = true; if (x && rec) weigh(j, rec, far);
      };
      for (const t of ix.things) if (t.kind === kind) { const id = byCid.get(t.id) || t.id; one(id, mine.get(id), t); mine.delete(id); }
      for (const x of mine.values()) one(x.id, x, cloud.get(key(kind, book.get(key(kind, x.id))?.cid || x.id)) || null);
      for (const [n, rec] of [...book]) if (n.startsWith(kind + '|') && !seen.has(rec.cid)) erase.push({ n, what: 'olvida' });
    }
    tell({ marks: { ...marks }, far, items }, true); const looked = Object.keys(marks).length; for (const n of gone) if (!erase.some((j) => j.n === n) && !pull.some((j) => j.n === n)) await forget(n);
    // «Solo en este computador» para algo que ya había subido: allá va a la papelera, y aquí sigue.
    for (const j of off) { try { await call('DELETE', '/cosa/' + j.kind + '/' + encodeURIComponent(j.rec.cid) + '?base=' + j.rec.rev); } catch (e) { if (e.code === 'cambio') { again = true; continue; } if (e.code !== 'no_esta') throw e; } await forget(j.n); }
    for (const j of erase) { if (j.what === 'borra') try { await call('DELETE', '/cosa/' + j.kind + '/' + encodeURIComponent(j.rec.cid) + '?base=' + j.rec.rev); } catch (e) { if (e.code === 'cambio') { again = true; continue; } if (e.code !== 'no_esta') throw e; } await forget(j.n); }

    // Lo que llega: de a varias fichas por pedido.
    for (let i = 0; i < pull.length;) {
      const pack = pull.slice(i, i + 40), { things } = await call('POST', '/pide', { cosas: pack.map((j) => [j.kind, j.t.id]) }), got = new Map(things.map((t) => [key(t.kind, t.id), t])); sure(me); let done = 0;
      for (const j of pack) { const t = got.get(key(j.kind, j.t.id)); if (!t) { if (!done) done++; break; } done++; tell({ phase: 'trae', what: t.title, part: (i + done) / pull.length }); if (t.gone || j.K.busy?.(j.id)) continue; try { await receive(j, t, { save, push, marks, far }); } catch (e) { if (e?.code) throw e; console.warn('[Mi nube] traer', j.n, e); marks[j.n] = 'falla'; } }
      i += done;
    }
    // Lo que sube: primero lo liviano, que es el trabajo; después los audios, de menor a mayor.
    for (const j of push) { j.size = 0; for (const f of j.x.files) if (j.rec?.files?.[f.n]?.stamp !== f.stamp) j.size += (await j.K.blob(j.id, f.n).catch(() => null))?.size || 0; } push.sort((a, b) => a.size - b.size);
    const total = push.reduce((s, j) => s + j.size, 0) || 1; let sent = 0, left = push.length, bad = ''; S.left = left; S.leftSize = total;
    for (const j of push) {
      if (j.size > HEAVY && byData() && !setting.data && !pushNow) { bad = bad || 'datos'; continue; } marks[j.n] = 'sube'; tell({ phase: 'sube', what: nameOf(j.kind, j.id, j.x.title), part: sent / total, marks: { ...marks }, left, leftSize: total - sent }, true);
      try { const rec = await send(j, save, (n) => tell({ part: Math.min(1, (sent + n) / total), leftSize: Math.max(0, total - sent - n) })); marks[j.n] = safe(j.K, rec); if (items[j.n]) items[j.n] = { ...items[j.n], title: j.x.title, size: Object.values(rec.files).reduce((s, f) => s + f.size, 0) }; else if (j.K.heavy && j.kind !== 'canal') items[j.n] = { kind: j.kind, id: j.id, title: j.x.title, size: j.size }; weigh(j, rec, far); left--; }
      catch (e) { if (e?.code === 'cambio') { again = true; marks[j.n] = 'aqui'; } else if (e?.code === 'sin_espacio' || e?.code === 'lleno') { marks[j.n] = 'lleno'; bad = 'lleno'; if (e.space) S.space = e.space; } else if (e?.code && !['muy_grande', 'pedido', 'faltan', 'huella'].includes(e.code)) throw e; else { console.warn('[Mi nube] subir', j.n, e); marks[j.n] = 'falla'; bad = bad || 'interno'; } }
      sent += j.size;
    }
    if (push.length || erase.length || off.length) { const end = await call('GET'); tell({ space: end.space, things: end.things }); } tell({ marks, far, left, leftSize: left ? total - sent : 0, at: Date.now(), looked: Math.max(looked, Object.keys(marks).length), sent: push.length - left, why: bad });
  }
  // Cuánto pesa lo que está en la nube y no aquí.
  function weigh(j, rec, far) { if (!j.K.heavy) return; const have = new Set(j.x.files.map((f) => f.n)), n = Object.entries(rec.files || {}).filter(([k]) => !have.has(k)).reduce((s, [, f]) => s + f.size, 0); if (n) far[j.n] = n; else delete far[j.n]; }
  const nameOf = (kind, id, title) => title || (kind === 'portada' ? 'Portadas' : kind === 'canal' ? 'Grabaciones de tus canciones' : '');
  // Un audio que no tiene archivo ni aquí ni en la nube no está a salvo: se dice. Pasa en una ventana privada de Safari, que no guarda archivos.
  const safe = (K, rec) => (K.heavy && !Object.keys(rec?.files || {}).length ? 'vacio' : 'nube');
  const filesOf = (t, old, x) => Object.fromEntries(t.files.map((f) => { const here = x?.files.find((y) => y.n === f.n), was = old?.files?.[f.n]; return [f.n, { size: f.size, type: f.type, parts: f.parts, ...(here && was && was.stamp === here.stamp && same(was.parts, f.parts) ? { stamp: here.stamp } : {}) }]; }));

  // Lo que llegó de la nube queda en este equipo. Si aquí también había cambios, se juntan.
  async function receive(j, t, { save, push, marks, far }) {
    const { K, kind, x, rec } = j, theirs = t.data.doc || {}, soft = t.data.soft || {}, files = filesOf(t, rec, x), base = { cid: t.id, rev: t.rev, doc: theirs, files }, read = async (id) => (await K.list()).find((y) => y.id === id) || { id, title: '', doc: {}, soft: {}, files: [] };
    let doc = theirs, mine = false;
    if (j.what === 'junta') {
      // ¿El archivo de aquí es el mismo de allá? Se sabe por su huella.
      for (const f of x.files) if (files[f.n] && files[f.n].stamp !== f.stamp) { const h = await slices(await K.blob(j.id, f.n)); if (same(h.parts, files[f.n].parts)) files[f.n].stamp = f.stamp; else if (rec?.files?.[f.n]?.stamp === f.stamp) files[f.n].old = true; else { mine = true; files[f.n].stamp = '≠'; } } else if (!files[f.n]) mine = true;
      const both = K.join && !same(x.doc, theirs) && (!rec?.rev || !same(theirs, rec.doc)) ? K.join(x.doc, theirs) : undefined, m = both ? { doc: both, two: false } : both === null ? { two: true } : merge(rec?.rev ? rec.doc : null, x.doc, theirs, K.twice);
      if (m.two) { // los dos equipos trabajaron lo mismo: la de aquí sigue como otra, y la de allá llega aparte
        const title = (x.doc.title || x.title) + SUFFIX; await K.fill(j.id, { ...x.doc, title }, x.soft); const me = await read(j.id), cid = K.newId(), mineRec = { cid, rev: 0, files: {}, cut: rec?.cut }; await save(j.n, mineRec); push.push({ ...j, x: me, rec: mineRec, t: null }); marks[j.n] = 'aqui';
        const id = K.newId(); await K.fill(id, theirs, soft); const it = await read(id), n = key(kind, id), r = { ...base, files: filesOf(t), print: printOf(it) }; await save(n, r); marks[n] = 'nube'; weigh({ K, x: it, n }, r, far); return;
      }
      doc = m.doc; mine = mine || !same(doc, theirs);
    }
    if (!x || !same(x.doc, doc)) await K.fill(j.id, doc, soft); let it = await read(j.id); const r = { ...base, print: mine ? '≠' : printOf(it) };
    // Un archivo que cambió en el otro equipo: se baja antes de soltar el de aquí.
    await save(j.n, r); for (const f of it.files) if (files[f.n] && (files[f.n].stamp === undefined || files[f.n].old)) await file(kind, j.id, f.n); if (K.eager || kind === 'estudio') for (const n of Object.keys(files)) if (!it.files.some((f) => f.n === n) && (K.eager || n === 'proyecto')) await file(kind, j.id, n);
    const last = await get('libro', 'libro', page(who()?.id, kind, j.id)) || r; it = await read(j.id); weigh({ K, x: it, n: j.n }, last, far); if (mine) { push.push({ ...j, x: it, rec: last }); marks[j.n] = 'aqui'; } else marks[j.n] = 'nube';
  }
  // Sube una cosa: primero los pedazos que falten, después la ficha. Lo ya medido se recuerda, por si se corta.
  async function send(j, save, tellPart) {
    const { K, kind, id, x } = j, rec = { cid: id, rev: 0, files: {}, ...j.rec }, files = { ...rec.files }, here = new Map(); let sent = 0;
    for (const f of x.files) { here.set(f.n, f.stamp); if (files[f.n]?.stamp === f.stamp) continue; const old = rec.cut?.[f.n]; if (old && old.stamp === f.stamp) { files[f.n] = old; continue; } const blob = await K.blob(id, f.n); if (!blob) { here.delete(f.n); continue; } files[f.n] = { ...await slices(blob), stamp: f.stamp }; rec.cut = { ...rec.cut, [f.n]: files[f.n] }; await save(j.n, { ...rec }); }
    const body = { base: j.t ? j.t.rev : rec.rev, title: x.title || '', data: { doc: x.doc, soft: x.soft }, files: Object.entries(files).map(([n, f]) => ({ n, type: f.type, size: f.size, parts: f.parts })) };
    for (let k = 0; ; k++) {
      const want = [...new Set(body.files.flatMap((f) => f.parts))], miss = new Set(); for (let i = 0; i < want.length; i += 500) (await call('POST', '/faltan', { piezas: want.slice(i, i + 500) })).faltan.forEach((s) => miss.add(s));
      // Si no va a caber, no se gasta internet subiéndola.
      let need = 0; const sum = new Set(); for (const f of body.files) f.parts.forEach((p, i) => { if (miss.has(p) && !sum.has(p)) { sum.add(p); need += Math.min(PIECE, f.size - i * PIECE); } }); if (S.space && need > S.space.top - S.space.used) throw { code: 'sin_espacio' };
      for (const f of body.files) { const parts = f.parts.map((s, i) => [s, i]).filter(([s]) => miss.has(s)); if (!parts.length) { if (here.has(f.n) && !k) sent += f.size; tellPart(sent); continue; } const blob = here.has(f.n) && await K.blob(id, f.n); if (!blob) throw { code: 'faltan' }; // está anotado, pero ya no está ni aquí ni allá
        // De a dos a la vez: llena la conexión sin ahogar lo demás.
        const go = async () => { while (parts.length) { const [s, i] = parts.shift(); if (T()?.isRecordingActive?.()) throw { code: 'graba' }; await call('PUT', '/pieza/' + s, await blob.slice(i * PIECE, (i + 1) * PIECE).arrayBuffer(), true); miss.delete(s); if (S.space) S.space.used += Math.min(PIECE, blob.size - i * PIECE); tellPart(sent += Math.min(PIECE, blob.size - i * PIECE)); } }; await Promise.all([go(), go()]); }
      try { const { rev } = await call('PUT', '/cosa/' + kind + '/' + encodeURIComponent(rec.cid), body), r = { cid: rec.cid, rev, print: printOf(x), doc: x.doc, files }; await save(j.n, r); return r; } catch (e) { if (e.code !== 'faltan' || k > 1) throw e; }
    }
  }

  // ── Cuándo ──
  async function now(hand) {
    clearTimeout(timer); if (hand) { pushNow = true; tries = 0; } if (S.busy) { again = true; return; } if (!who()) return; S.busy = true; again = false; let wait = 0;
    const go = async () => { try { await round(); tries = 0; } catch (e) { const code = e?.code || 'interno'; if (!e?.code) console.warn('[Mi nube]', e); if (code !== 'graba') tries++; if (code !== 'otra_cuenta') S.why = code === 'graba' ? '' : code; wait = code === 'graba' ? 20000 : code === 'sin_servidor' ? 6e5 : Math.min(6e5, 15000 * 2 ** Math.min(6, tries)); } };
    // Con el estudio abierto en dos pestañas, sube una sola.
    try { if (navigator.locks) await navigator.locks.request('s936-nube', { ifAvailable: true }, (l) => (l ? go() : void (wait = 60000))); else await go(); } finally { S.busy = false; pushNow = false; for (const k in S.marks) if (S.marks[k] === 'sube') S.marks[k] = 'aqui'; tell({ phase: '', what: '', part: 0 }, true); }
    if (again) soon(400); else if (wait) soon(wait, true);
  }
  // late: la espera después de una falla; un cambio nuevo no la adelanta.
  function soon(ms = 4000, late) { if (!late && tries) return; clearTimeout(timer); timer = setTimeout(() => now(), ms); }
  root.addEventListener('online', () => { tries = 0; soon(1500); });

  // La persona quitó algo aquí: se anota, para que se vaya también de la nube (a su papelera).
  async function gone(kind, id, calm) { const me = who()?.id || ''; try { const r = me && await get('libro', 'libro', page(me, kind, id)); if (r || !me) await put('libro', 'quitadas', Date.now(), page(r ? me : '', kind, id)); } catch (e) { console.warn('[Mi nube]', e); } if (me && !calm) soon(1500); }
  // Cambió el archivo, aunque parezca igual.
  async function touch(kind, id) { const me = who()?.id, at = page(me, kind, id); if (me) try { const r = await get('libro', 'libro', at); if (r) { Object.values(r.files || {}).forEach((f) => { f.stamp = '≠'; }); delete r.cut; await put('libro', 'libro', r, at); } } catch (_) {} soon(); }
  // Lo que se quitó en otro equipo y se quiere otra vez en la nube.
  async function pushAgain(kind, id) { await cut('libro', 'libro', page(who()?.id, kind, id)); now(true); }
  async function back(kind, cid) { for (const k of [kind, 'portada']) if (k === kind || S.things.some((t) => t.gone && t.kind === k && t.id === cid)) await call('POST', '/cosa/' + k + '/' + encodeURIComponent(cid) + '/vuelve'); const me = who()?.id; for (const k of await keys('libro', 'quitadas')) if (k.endsWith('|' + key(kind, cid)) || k.endsWith('|' + key('portada', cid))) await cut('libro', 'quitadas', k); if (me) await now(true); }
  async function empty(kind, cid) { const r = await call('DELETE', '/papelera' + (kind ? '/' + kind + '/' + encodeURIComponent(cid) : '')); S.things = S.things.filter((t) => !(t.gone && (!kind || (t.kind === kind && t.id === cid)))); tell({ space: r.space, why: S.why === 'lleno' ? '' : S.why }, true); soon(500); }
  // Todo lo que falta en este equipo, uno por uno.
  let halt = false; async function bringAll(only) { halt = false; const l = only ? [only] : Object.keys(S.far); for (const [i, n] of l.entries()) { if (halt) break; const [kind, ...r] = n.split('|'), id = r.join('|'), rec = await get('libro', 'libro', page(who()?.id, kind, id)), x = (await KINDS[kind].list()).find((y) => y.id === id), have = new Set((x?.files || []).map((f) => f.n)); S.bring = { i, n: l.length }; let all1 = true; for (const f of Object.keys(rec?.files || {})) if (!have.has(f) && !await file(kind, id, f)) all1 = false; if (all1) { delete S.far[n]; } else if (navigator.onLine === false) break; tell({}, true); } S.bring = null; tell({}, true); }
  const stopBring = () => { halt = true; };
  // Deja el audio solo en la nube, para ganar espacio en el equipo. Primero se confirma que allá está completo.
  async function free(kind, id) { const rec = await get('libro', 'libro', page(who()?.id, kind, id)), x = (await KINDS[kind].list()).find((y) => y.id === id), want = [...new Set(Object.values(rec?.files || {}).flatMap((f) => f.parts))]; if (!x || !rec?.rev || !want.length || changed(x, rec) || (await call('POST', '/faltan', { piezas: want })).faltan.length) return false; await KINDS[kind].free(id); S.far[key(kind, id)] = Object.values(rec.files).reduce((s, f) => s + f.size, 0); tell({}, true); return true; }
  // La canción como era al pasarla al Estudio, con sus grabaciones listas para sonar. Null: no quedó su receta.
  async function recipe(id) {
    const m = await get('estudio', 'canciones', id); let p = m && await recipeOf(m); if (m?.far) { const r = await get('libro', 'libro', page(who()?.id, 'estudio', id)), f = r?.files?.proyecto; if (f) { const got = []; for (const s of f.parts) { const b = await call('GET', '/pieza/' + s, undefined, 'trae'); if (await hex(b) !== s) throw { code: 'huella' }; got.push(b); } p = JSON.parse(await new Blob(got).text()); } for (const n of Object.keys(r?.files || {})) if (n.startsWith('toma:') && !await T().localAudio(n.slice(5))) await file('estudio', id, n); }
    if (p) takesIn(p).forEach((t) => { const k = m.marks?.[t.id]; if (k && !t.cloudFileUrl) Object.assign(t, { savedToCloud: true, cloudTrackId: k[0], cloudFileUrl: k[1] }); }); return p;
  }
  // La cuenta se borró: se olvida lo anotado de ella. Los archivos de este equipo no se tocan.
  async function forget(me) {
    clearTimeout(timer); Object.assign(S, { things: [], space: null, marks: {}, far: {}, why: '', at: 0 });
    for (const s of ['libro', 'quitadas']) for (const k of await keys('libro', s)) if (String(k).startsWith(me + '|')) await cut('libro', s, k);
    for (const m of await all('estudio', 'canciones')) if (m.marks && Object.keys(m.marks).length) await put('estudio', 'canciones', { ...m, marks: {} });
  }
  root.Studio936Respaldo = { forget, choice, choose, state: S, setting, now, soon, gone, touch, file, isFar, farSize, bringAll, stopBring, free, pushAgain, back, empty, recipe, takesIn, mark: (kind, id) => (who() ? S.marks[key(kind, id)] || '' : ''), decide, merge };
})();
