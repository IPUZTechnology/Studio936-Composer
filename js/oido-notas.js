// Las notas de un instrumento grabado: lo que toca la guitarra, el bajo o el piano, sacado de su canal.
// El oído es Basic Pitch, de Spotify (Apache 2.0, vendor/basic-pitch). Aquí se leen sus respuestas, se limpian las octavas que solo
// resuenan y se ponen en los compases. Corre en js/oido-notas-trabajo.js. Se prueba en pruebas/oido-notas.prueba.js.
(function (root) {
  'use strict';
  const RATE = 22050, WIN = 43844, HOP = 256, EDGE = 15, STEP = WIN - 30 * HOP, FRAMES = 142, KEYS = 88, LOW = 21;
  const RANGE = { guitarra: [40, 88], bajo: [28, 67], piano: [28, 100] }, when = (f) => (Math.floor(f / FRAMES) * STEP + (f % FRAMES) * HOP) / RATE;
  // Cuánto se le cree a cada cosa. Salió de probar todas las combinaciones con guitarras, bajo y piano de notas conocidas.
  const P = { on: .46, again: .6, rise: .15, hold: .33, oct: .9, far: .7, weak: .7, ring: .85, echo: .95 };
  // on y note: por cuadro, 88 teclas, de 0 a 1 (dónde empieza una nota y dónde suena). Devuelve [{ a, b, midi, v }] en segundos.
  function read(on, note, [lo, hi] = RANGE.piano) {
    const n = Math.floor(on.length / KEYS), out = [], at = (m, f, p) => (f < 0 || f >= n ? 0 : m[f * KEYS + p]);
    for (let p = Math.max(0, lo - LOW); p <= Math.min(KEYS - 1, hi - LOW); p++) {
      let last = null; const close = (f) => { if (last) { last.e = f; last = null; } }, mine = [];
      for (let f = 1, quiet = 0; f < n; f++) {
        const v = at(on, f, p), x = at(note, f, p); quiet = x < P.hold ? quiet + 1 : 0; if (last && quiet > 8) close(f - quiet + 1);
        if (v < P.on || v < at(on, f - 1, p) || v <= at(on, f + 1, p)) continue;
        // Una cuerda que sigue sonando no se volvió a tocar solo porque sonó otra: tiene que crecer.
        const before = Math.min(at(note, f - 3, p), at(note, f - 2, p), at(note, f - 1, p)), after = Math.max(at(note, f + 1, p), at(note, f + 2, p), at(note, f + 3, p), at(note, f + 4, p)); if (after < P.hold) continue;
        if (last && (f - last.f < 7 || (v < P.again + .3 && after - before < P.rise) || v < P.again)) { last.v = Math.max(last.v, f - last.f < 7 ? v * .5 + after * .5 : 0); continue; }
        close(f); quiet = 0; mine.push(last = { f, v: v * .5 + after * .5, e: 0 });
      }
      close(n - 1); mine.forEach((m) => { if (m.e - m.f >= 5) out.push({ a: when(m.f), b: when(m.e), midi: p + LOW, v: m.v }); });
    }
    const l = clean(out.sort((x, y) => x.a - y.a || x.midi - y.midi)); return hi === RANGE.bajo[1] && lo === RANGE.bajo[0] ? single(l) : l;
  }
  // Lo que empieza a la vez que una nota más grave y es uno de sus armónicos casi siempre es eco de ella: queda solo si suena de verdad.
  function clean(list) {
    const out = list.filter((n) => { let top = n.v; for (const m of list) { if (m === n || Math.abs(m.a - n.a) > .05) continue; const d = n.midi - m.midi; top = Math.max(top, m.v); if (d === 12 ? n.v < m.v * P.oct : [19, 24, 28, 31, 36].includes(d) && n.v < m.v * P.far) return false; } return n.v > top * P.weak; });
    // La cuerda que ya venía sonando y aparece flojita junto a una o dos más no se tocó de nuevo; en un acorde completo, sí.
    const last = {}; return out.filter((n) => {
      const near = out.filter((m) => Math.abs(m.a - n.a) < .05), was = last[n.midi]; if (was && was.b > n.a - .06 && near.length < 4 && n.v < P.ring * Math.max(...near.map((m) => m.v))) { was.b = Math.max(was.b, n.b); return false; }
      // Tampoco el eco de una cuerda grave que sigue sonando.
      if (near.length > 1 && near.length < 4 && n.v < P.echo * Math.max(...near.map((m) => m.v)) && [12, 19, 24].some((d) => last[n.midi - d] && last[n.midi - d].b > n.a)) return false;
      if (was && n.a - was.a < .11) { was.b = Math.max(was.b, n.b); return false; } last[n.midi] = n; return true;
    });
  }
  // El bajo toca de a una: de lo que empieza junto queda la más grave que suene de verdad.
  const single = (l) => l.filter((n) => { const near = l.filter((m) => Math.abs(m.a - n.a) < .06), top = Math.max(...near.map((m) => m.v)); return n === near.filter((m) => m.v > top * .7).sort((a, b) => a.midi - b.midi)[0]; });
  // De segundos a compases. notes en el tiempo de la canción; parts: [{ key, at, dur }]; beat: lo que dura un tiempo. { parte: [{ bar, beat, duration, midi, v }] }.
  // Lo que cae un pelo antes de una parte es de esa parte.
  function place(notes, parts, beat) {
    const out = {}, early = beat * .14, N = root.Studio936Compas?.n?.() || 4; parts.forEach((p) => { const total = p.dur / beat; out[p.key] = notes.filter((n) => n.a >= p.at - early && n.a < p.at + p.dur - early).map((n) => { const at = Math.max(0, (n.a - p.at) / beat); return { bar: Math.floor(at / N), beat: at % N, duration: Math.max(.2, Math.min((n.b - n.a) / beat, total - at)), midi: n.midi, v: n.v }; }); }); return out;
  }
  const API = { read, clean, place, RANGE, P, RATE, WIN, STEP, EDGE, FRAMES, KEYS }; root.Studio936OidoNotas = API;
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  // ── En la canción abierta ──
  // Qué canal es el de cada instrumento. Con dos guitarras grabadas, la líder toma la solista y las demás, la base.
  const KIND = { guitar: 'guitarra', guitarSteel: 'guitarra', guitarElectric: 'guitarra', lead: 'guitarra', banjo: 'guitarra', tiple: 'guitarra', tipleSolo: 'guitarra', bass: 'bajo', contrabajo: 'bajo', bajoSub: 'bajo', bajoUrbano: 'bajo', bajoAcido: 'bajo', bajoReese: 'bajo', bajoWobble: 'bajo', bajo70: 'bajo', bajo80: 'bajo', rhodes70: 'piano', rhodesFase: 'piano', clavi: 'piano', cristal80: 'piano', cuerdas70: 'sintetizador', metales80: 'sintetizador', campanas80: 'sintetizador', colchon80: 'sintetizador', lider80: 'sintetizador', piano: 'piano', epiano: 'piano', rhodes: 'piano', organ: 'piano', synth: 'sintetizador', sax: 'saxo', violin: 'violin' };
  function laneOf(inst) {
    const T = root.Studio936TrackRecorder, kind = KIND[inst]; if (!kind || !T?.lanesOfSong) return null; const l = T.lanesOfSong().filter((id) => id.replace(/\d+$/, '') === kind).map((id) => ({ id, kind, label: T.laneInfo(id).label })); if (l.length < 2) return l[0] || null;
    const solo = l.find((x) => /l[ií]der|lead|solo|princip/i.test(x.label)), base = l.find((x) => x !== solo && /base|r[ií]tm|acomp/i.test(x.label)); return inst === 'lead' ? solo || l.find((x) => x !== base) : base || l.find((x) => x !== solo);
  }
  let db = null; const store = async (mode, f) => {
    db = db || new Promise((ok, no) => { const r = indexedDB.open('s936_notas', 1); r.onupgradeneeded = () => r.result.createObjectStore('canales', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
    const t = (await db).transaction('canales', mode), q = f(t.objectStore('canales')); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
  };
  const done = new Map(), going = new Map(), tell = (id) => root.dispatchEvent(new CustomEvent('studio936:notas', { detail: { id } }));
  function song(id) {
    const C = root.Studio936SuiteProChart, T = root.Studio936TrackRecorder, parts = C.getSongSectionBoundaries().map((s) => ({ key: s.instanceKey, at: s.startSec, dur: s.endSec - s.startSec })), lane = T.songLanes(parts, true).lanes.find((l) => l.id === id); if (!lane) return null;
    const r = (x) => Math.round(x * 100); return { parts, hits: lane.hits, beat: T.barSeconds() / (root.Studio936Compas?.n?.() || 4), sign: [2, id.replace(/\d+$/, ''), ...lane.hits.map((h) => [h.take.audio || h.take.id, r(h.at), r(h.from), r(h.dur)].join())].join('|') };
  }
  // Las notas de un canal, si ya se oyeron: { parte: [...] }. Si no, null, y las busca; avisa con studio936:notas.
  function notes(lane) {
    const s = song(lane.id); if (!s) return null; const l = done.get(s.sign); if (l) { if (l.view?.beat !== s.beat || l.view.n !== s.parts.length) l.view = { beat: s.beat, n: s.parts.length, all: place(l, s.parts, s.beat) }; return l.view.all; }
    if (!going.has(lane.id) || (going.get(lane.id).sign !== s.sign)) listen(lane, s); return null;
  }
  const state = (id) => going.get(id) || null;
  async function listen(lane, s) {
    const me = { sign: s.sign, step: 0, error: '' }; going.set(lane.id, me); const mine = () => going.get(lane.id) === me;
    try {
      const had = await store('readonly', (o) => o.get(s.sign)).catch(() => null); let l = had?.notes;
      if (!l) {
        const T = root.Studio936TrackRecorder, hits = []; for (const h of s.hits) { const buffer = await T.getTakeBuffer(h.take); const cut = Math.max(0, -h.at), dur = buffer ? Math.min(h.dur, buffer.duration - h.from) - cut : 0; if (dur > .05) hits.push({ ...h, buffer, at: h.at + cut, from: h.from + cut, dur }); } if (!hits.length) throw new Error('sin audio');
        const total = Math.max(...hits.map((h) => h.at + h.dur)), x = await root.Studio936Oido.flat(hits, total, RATE);
        l = await new Promise((ok, no) => { const w = new Worker('js/oido-notas-trabajo.js?v=3', { type: 'module' }), end = (f, v) => { w.terminate(); f(v); }; w.onerror = (e) => end(no, new Error(e.message || 'notas')); w.onmessage = ({ data: d }) => { if (d.notes) end(ok, d.notes); else if (d.error) end(no, new Error(d.error)); else { me.step = d.step; if (mine()) tell(lane.id); } }; w.postMessage({ x, kind: lane.kind }, [x.buffer]); });
        await store('readwrite', (o) => o.put({ id: s.sign, notes: l, used: Date.now() })).catch(() => {}); // sin espacio, se vuelve a oír la próxima vez
      }
      done.set(s.sign, l); if (mine()) going.delete(lane.id); tell(lane.id);
    } catch (e) { console.warn('[Notas]', e); me.error = 'No pude oír este canal.'; tell(lane.id); }
  }
  Object.assign(API, { laneOf, notes, state, retry: (id) => going.delete(id) });
})(typeof window !== 'undefined' ? window : globalThis);
