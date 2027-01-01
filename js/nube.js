// Studio 936 — La Librería y la nube: qué sube, qué baja y qué se conserva.
//
// Regla de oro: nunca se pierde una versión de una canción. De cada canción se recuerda
// la huella que quedó igual aquí y en la nube; con ella se sabe quién cambió desde entonces.
// Si cambiaron los dos lados, quedan las dos. Aquí no hay pantalla: la usa suite-pro-library.js.
(() => {
  'use strict';
  const BOOK = 's936_library_nube_v1';
  const TAKE_FIELDS = ['savedToCloud', 'cloudTrackId', 'cloudFileUrl', 'exact', 'cancionId'];

  function hash(text) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return text.length.toString(36) + '-' + (b >>> 0).toString(36) + (a >>> 0).toString(36);
  }
  // Todo lo que la nube guarda de una canción.
  const print = (x) => hash(JSON.stringify([x.title || '', x.author || '', x.genre || '', x.albumId || null, x.playlists || [], x.previewAudioId || null, x.project || {}, x.status || 'draft']));
  // Solo la música, sin las marcas de "esta grabación ya subió".
  const printSong = (project) => hash(JSON.stringify(project || {}, (k, v) => TAKE_FIELDS.includes(k) ? undefined : v));

  const takesOf = (x) => Object.values((x.project && x.project.canales && x.project.canales.takes) || {}).flat().filter(Boolean);
  // Las grabaciones que ya subieron desde otro equipo no se vuelven a subir ni se pierden.
  function mergeTakes(from, to) {
    const known = new Map();
    takesOf(from).forEach((t) => [t, t.original].forEach((a) => { if (a && a.id && a.cloudFileUrl) known.set(a.id, a); }));
    takesOf(to).forEach((t) => [t, t.original].forEach((a) => {
      const k = a && !a.cloudFileUrl && known.get(a.id);
      if (k) TAKE_FIELDS.forEach((f) => { if (k[f] !== undefined) a[f] = k[f]; });
    }));
  }

  // Compara la Librería con la nube. book = { base, gone, off }; others = canciones de otra cuenta.
  //   same: igual · push: sube · add: baja nueva · take: baja el cambio · both: quedan las dos
  //   delete: borrarla también en la nube · off: la borraron en otro equipo, aquí se conserva
  function plan(local, cloud, book, others) {
    const out = [], here = new Map(local.map((x) => [x.id, x])), there = new Set(cloud.map((x) => x.id));
    cloud.forEach((c) => {
      const mine = here.get(c.id), base = book.base[c.id];
      if (book.gone.includes(c.id) && !mine) return out.push({ do: 'delete', id: c.id });
      if (!mine) return out.push({ do: 'add', id: c.id, cloud: c });
      const l = print(mine), r = print(c);
      let what = l === r ? 'same' : r === base ? 'push' : l === base ? 'take' : 'both';
      if (what === 'both' && printSong(mine.project) === printSong(c.project)) what = 'push';   // misma música: vale el nombre de aquí
      out.push({ do: what, id: c.id, cloud: c });
    });
    local.forEach((x) => {
      if (there.has(x.id) || (others && others.has(x.id))) return;
      const p = print(x);
      if (book.base[x.id] === p || book.off[x.id] === p) out.push({ do: 'off', id: x.id });
      else out.push({ do: 'push', id: x.id, isNew: true });
    });
    book.gone.forEach((id) => { if (!there.has(id)) out.push({ do: 'forget', id }); });
    return out;
  }

  // ---- Memoria de cada cuenta en este navegador ----
  function books() {
    let all; try { all = JSON.parse(localStorage.getItem(BOOK) || '{}'); } catch (_) {}
    if (!all || typeof all !== 'object') all = {};
    all.users = all.users || {};
    return all;
  }
  function open(userId) {
    const all = books(), id = userId || all.last || '', b = all.users[id] || {};
    const book = { id, base: b.base || {}, gone: b.gone || [], off: b.off || {} };
    if (userId && userId !== '' && all.users['']) { book.gone = [...new Set(book.gone.concat(all.users[''].gone || []))]; }
    return book;
  }
  function save(book, loggedIn) {
    const all = books();
    all.users[book.id] = { base: book.base, gone: book.gone, off: book.off };
    if (loggedIn) { all.last = book.id; delete all.users['']; }
    try { localStorage.setItem(BOOK, JSON.stringify(all)); } catch (_) {}
  }
  // La cuenta se borró: sus canciones de este equipo quedan sin dueño, y suben otra vez con la cuenta que entre después.
  function forget(id) { const all = books(); delete all.users[id]; if (all.last === id) delete all.last; try { localStorage.setItem(BOOK, JSON.stringify(all)); } catch (_) {} }
  const unmark = (project) => takesOf({ project }).forEach((t) => [t, t.original].forEach((a) => { if (a && typeof a === 'object') ['savedToCloud', 'cloudTrackId', 'cloudFileUrl', 'exact'].forEach((f) => delete a[f]); }));
  // Canciones que ya son de otra cuenta en este mismo navegador: no se suben a la mía.
  function others(book) {
    const out = new Set();
    Object.entries(books().users).forEach(([id, b]) => { if (id !== book.id) Object.keys(b.base || {}).forEach((x) => { if (!book.base[x]) out.add(x); }); });
    return out;
  }

  // ---- Almacén grande del navegador (el pequeño se llena con unos 5 MB) ----
  let opening = null;
  const db = () => opening || (opening = new Promise((res, rej) => {
    const q = indexedDB.open('s936_libreria', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('kv');
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); q.onblocked = () => rej(new Error('ocupado'));
  }).catch((e) => { opening = null; throw e; }));
  const run = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', mode, { durability: 'strict' }), q = fn(t.objectStore('kv')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }); };
  const keep = (rev, text) => run('readwrite', (s) => s.put({ rev, text }, 'libreria'));
  const restore = () => run('readonly', (s) => s.get('libreria'));

  // Grabaciones que todavía no están en la nube. El canal de un karaoke (audio) sube aparte, con js/respaldo.js.
  const pending = (x) => takesOf(x).flatMap((t) => [t, t.original]).filter((a) => a && !a.audio && !(a.savedToCloud && a.cloudFileUrl)).map((a) => a.id);

  window.Studio936Nube = { hash, pending, print, printSong, plan, mergeTakes, open, save, forget, unmark, others, keep, restore };
})();
