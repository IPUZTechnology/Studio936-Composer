// Studio 936 — Lo que se está grabando no se pierde si se cierra el programa, se cae o se va la luz.
// Mientras se graba, cada dos segundos lo que entró queda escrito en el disco del equipo. Al terminar bien, esa copia se borra.
// Si quedó una a medias, la próxima vez que abre el estudio la pone en su canal, en el mismo lugar de la canción.
// Si esa canción ya no está, queda en Librería, Audios: nunca se bota.
// El diario: el navegador demora en pasar al disco lo de localStorage (medido en Chromium: tras matar el proceso faltaban más de 7 segundos de trabajo).
// Cada vez que la canción abierta cambia, una copia queda escrita de verdad. Al abrir, si el navegador se quedó atrás, se pone al día con ella.
(() => {
  'use strict';
  const root = window, LOCK = 's936-graba-', G = () => root.Studio936Grabar, T = () => root.Studio936TrackRecorder, L = () => root.Studio936Library, say = (t) => T()?.say?.(t);
  let db = null;
  const base = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('s936_grabando', 1); r.onupgradeneeded = () => { r.result.createObjectStore('tomas', { keyPath: 'id' }); r.result.createObjectStore('piezas', { autoIncrement: true }).createIndex('toma', 'toma'); r.result.createObjectStore('diario'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
  // «strict»: el equipo confirma que ya está en el disco, para que un corte de luz no se lo lleve.
  async function run(mode, f) { const t = (await base()).transaction(['tomas', 'piezas'], mode, { durability: 'strict' }), q = f(t.objectStore('tomas'), t.objectStore('piezas')); return new Promise((ok, no) => { t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); }
  const wipe = (id) => run('readwrite', (tomas, piezas) => { tomas.delete(id); const c = piezas.index('toma').openKeyCursor(IDBKeyRange.only(id)); c.onsuccess = () => { if (c.result) { piezas.delete(c.result.primaryKey); c.result.continue(); } }; }).catch((e) => console.warn('[Rescate]', e));

  // tape: lo que lleva el grabador { lane, plan, late, marks }; rec: lo que devolvió Studio936Grabar.start; line: dónde estaba la línea.
  function watch(rec, tape, line, rate) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), from = rec.from || [0, 1]; let free = () => {}, queue = Promise.resolve(), sick = false, over = false;
    if (navigator.locks) navigator.locks.request(LOCK + id, () => new Promise((ok) => { if (over) ok(); free = ok; })).catch(() => {}); // mientras dure, ninguna otra pestaña la toma por perdida
    const B = root.Studio936AppBridge, song = { id: L()?.getCurrentOpenCompositionId?.() || null, title: String(B?.getTitle?.() || '') };
    rec.keep = (x) => { if (sick) return; const top = { id, at: Date.now(), lane: tape.lane, plan: tape.plan || null, late: tape.late, marks: JSON.parse(JSON.stringify(tape.marks)), line, rate, from, song };
      queue = queue.then(() => run('readwrite', (tomas, piezas) => { tomas.put(top); return piezas.add({ toma: id, ...x }); })).catch((e) => { if (sick) return; sick = true; console.warn('[Rescate]', e); say('⚠️ Este equipo casi no tiene espacio. La grabación sigue, pero guárdala pronto y no cierres el estudio.'); }); };
    return { done: async () => { rec.keep = null; over = true; await queue; await wipe(id); free(); }, leave: async () => { rec.keep = null; over = true; await queue; free(); } };
  }

  // Arma lo que alcanzó a quedar, igual a como lo entrega el grabador.
  async function build(top) {
    const l = (await run('readonly', (_, piezas) => piezas.index('toma').getAll(top.id))) || []; if (!l.length) return null;
    const N = l[0].sides.length, tops = Array.from({ length: N }, (_, k) => Math.max(...l.map((x) => x.tops[k]))), last = l[l.length - 1], frames = l.reduce((n, x) => n + x.frames, 0), lanes = Array.from({ length: N }, (_, k) => new Blob(l.map((x) => x.sides[k])));
    const plan = top.plan, at = (side) => Math.max(0, top.from.indexOf(side)), out = { lane: top.lane, plan, late: top.late, marks: top.marks, line: top.line, t0: l[0].t0, rate: top.rate, frames, dur: frames / top.rate, same: last.same, chans: 1, tapes: null };
    if (plan?.length > 1) { out.tapes = []; top.from.forEach((s, k) => { out.tapes[s] = { pcm: lanes[k], peak: tops[k], chans: 1 }; }); return { ...out, peak: Math.max(...tops), pcm: lanes[0] }; }
    if (plan) { const k = at(plan[0].side); return { ...out, peak: tops[k], pcm: lanes[k] }; }
    const way = N < 2 ? 'l' : G().sides(last.energy, last.same); if (way !== 'lr') { const k = way === 'r' ? 1 : 0; return { ...out, peak: tops[k], pcm: lanes[k] }; }
    return { ...out, chans: 2, peak: Math.max(...tops), pcm: new Blob(l.map((x) => G().weave(new Uint8Array(x.sides[0]), new Uint8Array(x.sides[1])))) };
  }
  const time = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  let busy = null; const told = new Set();
  const check = () => busy || (busy = look().catch((e) => console.warn('[Rescate]', e)).finally(() => { busy = null; }));
  async function look() {
    const all = await run('readonly', (tomas) => tomas.getAll()); if (!all?.length) return; await L()?.compositionsReady?.();
    for (const top of all) {
      const job = () => put(top); if (navigator.locks) await navigator.locks.request(LOCK + top.id, { ifAvailable: true }, (l) => (l ? job() : null)); else if (Date.now() - top.at > 30000) await job();
    }
  }
  async function put(top) {
    if (T()?.isRecordingActive?.()) return; const got = await build(top); if (!got || got.dur < .3) return wipe(top.id);
    const open = L()?.getCurrentOpenCompositionId?.() || null, title = String(root.Studio936AppBridge?.getTitle?.() || ''), list = L()?.getCompositions?.() || [], mine = top.song.id && list.find((c) => c.id === top.song.id);
    const here = top.song.id ? open === top.song.id : title === top.song.title, names = (top.plan?.length > 1 ? top.plan : [top]).map((x) => T().laneInfo(x.lane)?.label || 'Canal').join(', ');
    if (here) { if (!await T().rescue(got)) return; await wipe(top.id); tell('Recuperé lo que estabas grabando en «' + names + '» cuando se cerró el estudio (' + time(got.dur) + ').'); return; }
    if (mine) { if (told.has(top.id)) return; told.add(top.id); tell('Hay una grabación a salvo de «' + mine.title + '» (' + time(got.dur) + '), de cuando se cerró el estudio. Ábrela y queda en su canal.', { label: 'Abrir', run: async () => { if (await L().openComposition(mine.id)) setTimeout(check, 1200); } }); return; }
    // La canción ya no está (o nunca se guardó y se abrió otra): queda como audio.
    const M = L()?.motor; if (!M?.addAudio) return; const parts = got.tapes ? top.plan.map((x) => ({ ...got, ...got.tapes[x.side], name: T().laneInfo(x.lane)?.label })) : [{ ...got, name: names }]; let kept = true;
    for (const p of parts) kept = (await M.addAudio({ title: 'Grabación recuperada · ' + p.name, blob: G().wav(p, 0, p.dur), dur: p.dur })).kept && kept; if (kept) { await wipe(top.id); tell('Recuperé una grabación de «' + (top.song.title || 'una canción sin nombre') + '» (' + time(got.dur) + '). Está en Librería, Audios.'); }
  }
  const tell = (text, act) => (L()?.say ? L().say(text, true, act) : say(text));

  // Cerrar la ventana mientras se graba: el navegador pregunta primero, y lo último alcanza a quedar escrito.
  addEventListener('beforeunload', (e) => { if (!T()?.isRecordingActive?.()) return; T().saveNow?.(); e.preventDefault(); e.returnValue = ''; });
  addEventListener('pagehide', () => { if (T()?.isRecordingActive?.()) T().saveNow?.(); });
  // ── El diario ── La Librería no va aquí: tiene su propia copia grande (js/nube.js).
  const SEQ = 's936_diario', MINE = (k) => /^(s936_|studio936)/.test(k) && !['s936_library_v2', 's936_library_rev', SEQ].includes(k), now = () => { const o = {}; for (const k of Object.keys(localStorage)) if (MINE(k)) o[k] = localStorage.getItem(k); return o; }, seq = () => Number(localStorage.getItem(SEQ)) || 0;
  const diary = async (mode, f) => { const t = (await base()).transaction('diario', mode, { durability: 'strict' }), q = f(t.objectStore('diario')); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  let last = null, writing = false; const equal = (a, b) => { const x = Object.keys(a); return x.length === Object.keys(b).length && x.every((k) => a[k] === b[k]); };
  async function note() { if (writing) return; const all = now(); if (last && equal(all, last)) return; writing = true; try { const n = seq() + 1; localStorage.setItem(SEQ, String(n)); await diary('readwrite', (s) => s.put({ n, at: Date.now(), all }, 'hoy')); last = all; } catch (_) {} finally { writing = false; } }
  // Verdadero si hubo que ponerse al día: la página se vuelve a abrir con lo último.
  async function catchUp() {
    const d = await diary('readonly', (s) => s.get('hoy')).catch(() => null); if (!d || d.n <= seq() || sessionStorage.getItem('s936_diario_ya') === String(d.n)) return false; sessionStorage.setItem('s936_diario_ya', String(d.n));
    try { Object.keys(localStorage).forEach((k) => { if (MINE(k) && !(k in d.all)) localStorage.removeItem(k); }); const put = () => Object.entries(d.all).forEach(([k, v]) => localStorage.setItem(k, v)); try { put(); } catch (_) { localStorage.removeItem('s936_library_v2'); put(); } localStorage.setItem(SEQ, String(d.n)); } catch (e) { console.warn('[Rescate]', e); return false; }
    location.reload(); return true;
  }

  // Con el estudio ya armado: hacen falta las partes de la canción para poner cada pedazo en su lugar.
  const ready = (n = 0) => { if (T()?.rescue && root.Studio936SuiteProChart?.getSongSectionBoundaries?.()?.length && L()) { check(); setInterval(note, 3000); note(); addEventListener('studio936:take-saved', () => setTimeout(note, 50)); document.addEventListener('visibilitychange', () => document.hidden && note()); } else if (n < 60) setTimeout(ready, 500, n + 1); };
  const first = catchUp().catch(() => false); addEventListener('load', async () => { if (!await first) setTimeout(ready, 1200); });
  root.Studio936Rescate = { watch, check, build, note };
})();
