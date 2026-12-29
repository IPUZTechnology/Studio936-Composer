// Qué se repite: una sola marca para las tres vistas (la hoja por secciones, la lineal y la práctica), las capas y el ▶ de arriba.
// Una marca va de un compás de una parte a otro compás: { a: { key, bar }, z: { key, bar } }, los dos incluidos. Repetir (arriba) la prende y la apaga; apagada, se recuerda.
(function (root) {
  'use strict';
  const num = (v) => Math.max(0, Math.floor(Number(v) || 0));
  // ── Lo que se puede probar sin navegador. list: las partes a la vista, en orden: [{ key, label, bars }] ──
  // Una marca que ya no existe en esta canción no vale; si una parte se acortó, se recorta con ella.
  function fix(list, m) {
    if (!m || !m.a || !m.z) return null; const at = (p) => { const i = list.findIndex((x) => x.key === p.key); return i < 0 ? null : { i, bar: Math.min(num(p.bar), Math.max(1, list[i].bars) - 1) }; };
    let a = at(m.a), z = at(m.z); if (!a || !z) return null; if (z.i < a.i || (z.i === a.i && z.bar < a.bar)) [a, z] = [z, a];
    return { a: { key: list[a.i].key, bar: a.bar }, z: { key: list[z.i].key, bar: z.bar } };
  }
  // Los pedazos de cada parte: [{ key, label, from, bars, total }].
  function spans(list, m) {
    const f = fix(list, m); if (!f) return []; const i = list.findIndex((p) => p.key === f.a.key), j = list.findIndex((p) => p.key === f.z.key);
    return list.slice(i, j + 1).map((p, n) => { const from = n ? 0 : f.a.bar, to = i + n === j ? f.z.bar + 1 : p.bars; return { key: p.key, label: p.label, from, bars: to - from, total: p.bars }; });
  }
  const whole = (list, m) => spans(list, m).every((s) => !s.from && s.bars === s.total);
  // En compases de toda la canción: [primero, el que sigue después del último].
  function range(list, m) { const f = fix(list, m); if (!f) return null; let n = 0, a = 0, z = 0; list.forEach((p) => { if (p.key === f.a.key) a = n + f.a.bar; if (p.key === f.z.key) z = n + f.z.bar + 1; n += p.bars; }); return [a, z]; }
  function place(list, bar) { let left = Math.max(0, bar); for (const p of list) { if (left < p.bars) return { key: p.key, bar: left }; left -= p.bars; } const last = list[list.length - 1]; return last ? { key: last.key, bar: last.bars - 1 } : null; }
  const between = (list, x, y) => fix(list, { a: place(list, Math.min(x, y)), z: place(list, Math.max(x, y)) });
  const sections = (list, keys) => { const last = list.find((p) => p.key === keys[keys.length - 1]); return keys.length && last ? fix(list, { a: { key: keys[0], bar: 0 }, z: { key: last.key, bar: last.bars - 1 } }) : null; };
  const has = (parts, s) => parts.some((p) => p.key === s.instance && s.bar >= p.from && s.bar < p.from + p.bars);
  // «Verso 1 · compases 2 y 3»
  function label(list, m) {
    const s = spans(list, m); if (!s.length) return ''; const a = s[0], z = s[s.length - 1], end = z.from + z.bars;
    if (whole(list, m)) return s.length === 1 ? a.label : a.label + ' a ' + z.label;
    if (s.length > 1) return a.label + (a.from ? ' compás ' + (a.from + 1) : '') + ' a ' + z.label + (end < z.total ? ' compás ' + end : '');
    return a.label + ' · ' + (a.bars === 1 ? 'compás ' + end : 'compases ' + (a.from + 1) + (a.bars === 2 ? ' y ' : ' a ') + end);
  }
  // Cómo se nombra la zona para las capas: una parte entera se llama igual que siempre.
  const names = (parts) => parts.map((p) => (!p.from && p.bars === p.total ? p.key : p.key + '@' + p.from + '+' + p.bars));
  // De la canción ya escrita (js/practica.js, score), solo los tiempos que se repiten.
  function crop(song, parts) {
    const at0 = song.steps.findIndex((s) => has(parts, s)); if (at0 < 0) return song; let end = at0; while (end < song.steps.length && has(parts, song.steps[end])) end++;
    const chords = song.chords.map((c, i) => ({ c, end: song.chords[i + 1]?.at ?? song.steps.length })).filter((x) => x.end > at0 && x.c.at < end).map(({ c }) => { const at = Math.max(at0, c.at), s = song.steps[at]; return { ...c, at: at - at0, bar: s.bar, beat: s.beat }; });
    const lines = []; song.lines.forEach((l, i) => {
      const next = song.lines[i + 1]?.at ?? song.steps.length, free = l.words.length === 1 && /\s/.test(l.words[0].text), w = free ? (next > at0 && l.at < end ? [{ ...l.words[0], at: Math.max(0, l.at - at0) }] : []) : l.words.filter((x) => x.at >= at0 && x.at < end).map((x) => ({ ...x, at: x.at - at0 }));
      if (w.length) lines.push({ at: w[0].at, words: w });
    });
    return { steps: song.steps.slice(at0, end), chords, lines };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { fix, spans, whole, range, between, sections, has, label, names, crop }; return; }

  // ── La marca de esta canción, mientras el estudio esté abierto ──
  const KEY = 's936_repetir_v1', song = () => String(root.Studio936AppBridge?.getTitle?.() || ''), $ = (id) => document.getElementById(id);
  const list = () => (root.Studio936SuiteProChart?.getSongSectionBoundaries?.() || []).map((b) => ({ key: b.instanceKey, label: b.label, bars: Math.max(1, Number(b.bars) || 1) }));
  const raw = () => { try { const v = JSON.parse(sessionStorage.getItem(KEY)); return v && v.song === song() ? v : null; } catch (_) { return null; } };
  const get = () => fix(list(), raw()), on = () => root.Studio936Practica?.loop?.() ?? true, busy = () => !!root.Studio936TrackRecorder?.isRecordingActive?.();
  const tell = () => root.dispatchEvent(new CustomEvent('studio936:repetir'));
  // Marcar prende Repetir: quien marca, quiere oírlo.
  function set(m, light = true) { if (busy()) return; try { if (m) sessionStorage.setItem(KEY, JSON.stringify({ song: song(), a: m.a, z: m.z })); else sessionStorage.removeItem(KEY); } catch (_) {} if (m && light && !on()) root.Studio936Practica?.setLoop(true); else tell(); }
  const live = () => { const m = on() ? get() : null; return m ? { parts: spans(list(), m), whole: whole(list(), m), range: range(list(), m) } : null; };

  // Los circulitos de cada compás en la hoja: empezar, terminar o repetir solo ese.
  function from(key, bar) { const l = list(), m = get(), p = { key, bar }, r = m && range(l, m), at = range(l, { a: p, z: p }); if (!at) return; set(r && at[0] < r[1] ? { a: p, z: m.z } : { a: p, z: p }); }
  function to(key, bar) { const l = list(), m = get(), p = { key, bar }, r = m && range(l, m), at = range(l, { a: p, z: p }); if (!at) return; set(r && at[0] >= r[0] ? { a: m.a, z: p } : { a: { key, bar: 0 }, z: p }); }

  const LOOP = '<svg viewBox="-12 -12 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M-9 -.5v-2a4 4 0 0 1 4 -4H7.500M4.500 -10l3.500 3.500l-3.500 3.500M9 .5v2a4 4 0 0 1 -4 4H-7.500M-4.500 10l-3.500 -3.500l3.500 -3.500"/></svg>';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (cls, name, text) => { const b = el('button', cls, text); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); return b; };
  function styles() {
    if ($('s936rt-css')) return; const s = el('style'); s.id = 's936rt-css'; s.textContent = `
.s936-ch-cont-rulerrow{touch-action:none;user-select:none;-webkit-user-select:none}
.s936rt-shade,.s936rt-band{position:absolute;left:0}
.s936rt-shade{z-index:2;pointer-events:none;background:rgba(38,232,224,.09);box-shadow:inset 1.500px 0 rgba(38,232,224,.75),inset -1.500px 0 rgba(38,232,224,.75)}
.s936rt-band{display:flex;align-items:stretch;z-index:5;height:24px;border-radius:7px;overflow:hidden;background:linear-gradient(180deg,#3df5ec,#17bdb6);color:#04282b;box-shadow:0 0 14px rgba(38,232,224,.4);cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
.s936rt-band.is-drag{cursor:grabbing}.s936rt-band.is-off{background:#1c4346;color:#bfe9e5;box-shadow:none}.s936rt-shade.is-off{opacity:.4}
.s936rt-band>span{display:flex;flex:1 1 0;align-items:center;justify-content:center;gap:7px;min-width:0;font:800 12px/1 Inter,system-ui,sans-serif;white-space:nowrap}.s936rt-band>span>b{overflow:hidden;text-overflow:ellipsis;font:inherit}.s936rt-band svg{flex:none}
.s936rt-band button{display:flex;flex:none;align-items:center;justify-content:center;width:18px;padding:0;border:0;border-radius:0;background:rgba(4,40,43,.26);color:inherit;font:800 12px/1 Inter,system-ui,sans-serif;cursor:pointer}.s936rt-band .is-grip{cursor:ew-resize}.s936rt-band .is-grip::after{content:'';width:3px;height:10px;border-left:1px solid;border-right:1px solid}.s936rt-band .is-x{width:26px;background:none}.s936rt-band button:hover{background:rgba(4,40,43,.4)}.s936rt-band button:focus-visible{outline:2px solid #fff;outline-offset:-2px}
@media (pointer:coarse){.s936rt-band .is-grip{width:28px}.s936rt-band .is-x{width:34px}}
.s936-ch-bar.is-rep{background:rgba(38,232,224,.1)!important;box-shadow:inset 0 2.500px #26e8e0}.s936-ch-bar.is-rep-a{box-shadow:inset 0 2.500px #26e8e0,inset 3px 0 #26e8e0}.s936-ch-bar.is-rep-z{box-shadow:inset 0 2.500px #26e8e0,inset -3px 0 #26e8e0}.s936-ch-bar.is-rep-a.is-rep-z{box-shadow:inset 0 2.500px #26e8e0,inset 3px 0 #26e8e0,inset -3px 0 #26e8e0}.s936-ch-bar.is-rep.is-dim{background:none!important;filter:saturate(.45)}
.s936rt-tag{display:inline-flex;align-items:center;gap:5px;margin-left:8px;color:#26e8e0;font:750 12px/1 Inter,system-ui,sans-serif}
.s936rt-row{display:flex;align-items:center;gap:12px;min-width:0;padding:1px 0}.s936rt-say{flex:none;color:#eefaf8;font:700 14px/1 Inter,system-ui,sans-serif}
.s936rt-bars{display:flex;flex:1 1 0;flex-wrap:wrap;gap:5px;min-width:0;touch-action:none;user-select:none;-webkit-user-select:none}.s936rt-part{display:flex;flex:1 1 0;flex-wrap:wrap;gap:3px;min-width:min(100%,calc(var(--n)*33px))}.s936rt-part.is-long>button{max-width:52px}.s936rt-part>button{flex:1 1 30px;max-width:none;height:34px;min-width:30px;padding:0;border:0;border-radius:7px;background:rgba(255,255,255,.065);color:#a9bfbc;font:700 14px/1 Inter,system-ui,sans-serif;cursor:pointer}.s936rt-part>button:hover{background:rgba(255,255,255,.14)}.s936rt-part>button[aria-pressed=true]{background:linear-gradient(180deg,#3df5ec,#17bdb6);color:#04282b;font-weight:800}.s936rt-part>button.is-at{box-shadow:inset 0 -3px #fff}.s936rt-part>button:focus-visible{outline:2px solid #fff}
.s936rt-all{flex:none;height:34px;padding:0 14px;border:0;border-radius:9px;background:rgba(255,255,255,.065);color:#dfecea;font:700 13px/1 Inter,system-ui,sans-serif;cursor:pointer}.s936rt-all:hover{background:rgba(255,255,255,.14)}.s936rt-all[hidden]{display:none}
@media (max-width:760px){.s936rt-row{flex-wrap:wrap;gap:8px}.s936rt-say{flex:1 1 auto}.s936rt-bars{flex:1 1 100%;order:3}.s936rt-part{flex:1 1 100%!important;min-width:0}.s936rt-part>button{flex:1 1 11%;max-width:12.500%;height:38px}}
.s936-bar-menu.s936-bar-menu-practice-mini{width:auto!important;min-width:200px;max-width:none!important}.s936-bar-menu.s936-bar-menu-practice-mini button{padding:10px 14px!important;font:700 13px/1.1 Inter,system-ui,sans-serif!important;text-align:left!important;justify-content:flex-start!important}`; document.head.append(s);
  }

  // ── La franja sobre la regla de la vista lineal ──
  // o: { scroller, goTo(compás), edge() ancho de la columna de canales }
  let strip = null;
  function mount(o) {
    styles(); const { scroller } = o, cells = [...scroller.querySelectorAll('.s936-ch-cont-rulercell')]; if (!cells.length) return; const parts = list();
    const shade = el('div', 's936rt-shade'), band = el('div', 's936rt-band'), say = el('span'), text = el('b'), left = button('is-grip', 'Dónde empieza'), right = button('is-grip', 'Dónde termina'), x = button('is-x', 'Quitar la repetición', '✕');
    say.innerHTML = LOOP; say.append(text); band.setAttribute('role', 'group'); band.append(left, say, x, right); scroller.append(shade, band); let drag = null, roll = 0;
    const box = (i) => { const r = cells[i].getBoundingClientRect(), s = scroller.getBoundingClientRect(); return { l: r.left - s.left + scroller.scrollLeft, r: r.right - s.left + scroller.scrollLeft, t: r.top - s.top + scroller.scrollTop, b: r.bottom - s.top + scroller.scrollTop }; };
    function paint(m = drag?.now || get()) {
      const r = m && range(parts, m), show = !!r && r[1] <= cells.length; shade.style.display = show ? 'block' : 'none'; band.style.display = show ? 'flex' : 'none'; if (!show) return; const a = box(r[0]), z = box(r[1] - 1), w = z.r - a.l, dim = !drag && !on();
      band.style.transform = shade.style.transform = 'translateX(' + a.l + 'px)'; band.style.width = shade.style.width = w + 'px'; band.style.top = a.t - 3 + 'px'; shade.style.top = a.b + 'px'; shade.style.height = Math.max(0, scroller.clientHeight - a.b) + 'px';
      text.textContent = label(parts, m); band.classList.toggle('is-off', dim); shade.classList.toggle('is-off', dim); band.setAttribute('aria-label', (dim ? 'Marcado, con Repetir apagado: ' : 'Se repite: ') + text.textContent);
    }
    const barAt = (cx) => { let n = 0; cells.forEach((c, i) => { if (cx >= c.getBoundingClientRect().left) n = i; }); return n; };
    const move = (cx) => { const n = barAt(cx), d = drag, top = cells.length - 1; let a = d.from, z = n; if (d.kind === 'a') { a = Math.min(n, d.r[1] - 1); z = d.r[1] - 1; } else if (d.kind === 'z') { a = d.r[0]; z = Math.max(n, a); } else if (d.kind === 'all') { const len = d.r[1] - d.r[0], s = Math.max(0, Math.min(top + 1 - len, d.r[0] + n - d.from)); a = s; z = s + len - 1; } d.now = between(parts, a, z); paint(); };
    scroller.addEventListener('pointerdown', (e) => {
      if (e.button || busy() || e.target.closest('.is-x')) return; const cell = e.target.closest('.s936-ch-cont-rulercell'), mine = e.target.closest('.s936rt-band'); if (!cell && !mine) return;
      const r = range(parts, get()); drag = { id: e.pointerId, x: e.clientX, cx: e.clientX, from: barAt(e.clientX), kind: mine ? (e.target.closest('.is-grip') === left ? 'a' : e.target.closest('.is-grip') === right ? 'z' : 'all') : 'new', r, now: null }; if (mine && !r) drag = null;
    });
    // Al llegar a un borde, la hoja corre para seguir marcando.
    const slide = () => { roll = 0; if (!drag?.now) return; const s = scroller.getBoundingClientRect(), way = drag.cx > s.right - 36 ? 1 : drag.cx < s.left + o.edge() + 24 ? -1 : 0; if (way) { scroller.scrollLeft += way * 12; move(drag.cx); roll = requestAnimationFrame(slide); } };
    const go = (e) => { if (!drag || e.pointerId !== drag.id) return; drag.cx = e.clientX; if (!drag.now) { if (Math.abs(e.clientX - drag.x) < 6) return; try { scroller.setPointerCapture(e.pointerId); } catch (_) {} band.classList.add('is-drag'); } move(e.clientX); if (!roll) roll = requestAnimationFrame(slide); };
    const end = (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; band.classList.remove('is-drag'); if (d.now && e.type === 'pointerup') set(d.now); else { paint(); if (!d.now && d.kind === 'all' && e.type === 'pointerup') o.goTo(e.clientX); } };
    scroller.addEventListener('pointermove', go); scroller.addEventListener('pointerup', end); scroller.addEventListener('pointercancel', end);
    x.onclick = () => set(null); [[left, 0], [right, 1]].forEach(([b, k]) => b.addEventListener('keydown', (e) => { const w = { ArrowLeft: -1, ArrowRight: 1 }[e.key], r = w && range(parts, get()); if (!r) return; e.preventDefault(); e.stopPropagation(); const a = k ? r[0] : Math.max(0, Math.min(r[1] - 1, r[0] + w)), z = k ? Math.max(r[0], Math.min(cells.length - 1, r[1] - 1 + w)) : r[1] - 1; set(between(parts, a, z)); }));
    const seen = new ResizeObserver(() => paint()); seen.observe(scroller); const col = scroller.querySelector('.s936-ch-cont-headerspacer'); if (col) seen.observe(col); scroller.querySelectorAll('.s936-ch-cont-block').forEach((b) => seen.observe(b)); strip = { scroller, paint }; paint();
  }

  // ── Los compases marcados en la hoja por secciones ──
  function sheet() {
    const all = [...document.querySelectorAll('.s936-ch-sec[data-instance] .s936-ch-bar')]; if (!all.length) return; styles(); const m = get(), l = list(), s = spans(l, m), dim = !on(); document.querySelectorAll('.s936rt-tag').forEach((n) => n.remove());
    all.forEach((b) => { const key = b.closest('.s936-ch-sec').dataset.instance, bar = Number(b.dataset.bar), is = has(s, { instance: key, bar }), a = is && m.a.key === key && m.a.bar === bar, z = is && m.z.key === key && m.z.bar === bar; b.classList.toggle('is-rep', is); b.classList.toggle('is-rep-a', a); b.classList.toggle('is-rep-z', z); b.classList.toggle('is-dim', is && dim); if (a) { const t = el('span', 's936rt-tag'); t.innerHTML = LOOP; t.append(dim ? 'Apagado' : 'Se repite'); b.querySelector('.s936-ch-num')?.after(t); } });
  }

  // ── La fila de compases de la práctica ──
  // Un toque deja ese compás; pasar el dedo (o Mayúsculas y clic), varios. pick(marca)
  function row(pick) {
    styles(); const box = el('div', 's936rt-row'), say = el('span', 's936rt-say', 'Repetir'), bars = el('div', 's936rt-bars'), all = button('s936rt-all', 'Repetir la sección completa', 'Completa'); box.append(say, bars, all); let from = -1, to = -1, id = null, base = 0, was = '';
    const nodes = () => [...bars.querySelectorAll('button')], light = (a, z) => nodes().forEach((b, i) => b.setAttribute('aria-pressed', String(i >= a && i <= z))), done = (a, z) => pick(between(list(), base + a, base + z));
    const at = (e) => { const n = nodes(), hit = n.indexOf(document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.s936rt-part>button')); return hit; };
    bars.addEventListener('pointerdown', (e) => { const n = at(e); if (e.button || n < 0) return; id = e.pointerId; from = e.shiftKey && box._sel ? box._sel[0] : n; to = n; light(Math.min(from, to), Math.max(from, to)); try { bars.setPointerCapture(id); } catch (_) {} });
    bars.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const n = at(e); if (n < 0 || n === to) return; to = n; light(Math.min(from, to), Math.max(from, to)); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; const a = Math.min(from, to), z = Math.max(from, to), s = box._sel; if (e.type !== 'pointerup') return draw(); if (a === z && s && s[0] === a && s[1] === z && !box._whole) return all.onclick(); done(a, z); }; bars.addEventListener('pointerup', end); bars.addEventListener('pointercancel', end);
    bars.addEventListener('click', (e) => { if (e.detail) return; const n = nodes().indexOf(e.target); if (n >= 0) done(n, n); }); // con el teclado
    all.onclick = () => { const m = get(); if (m) pick(sections(list(), spans(list(), m).map((s) => s.key))); };
    function draw() {
      const l = list(), m = get(), s = spans(l, m), r = range(l, m), n = s.reduce((t, p) => t + p.total, 0); box._sel = null; if (!r || n < 2) { was = ''; bars.replaceChildren(); return false; } base = r[0] - s[0].from; const id2 = JSON.stringify(s.map((p) => [p.key, p.label, p.total]));
      if (was !== id2) { was = id2; bars.replaceChildren(...s.map((p) => { const g = el('div', 's936rt-part'); g.style.setProperty('--n', p.total); g.classList.toggle('is-long', p.total > 24); g.style.flexGrow = p.total; g.setAttribute('role', 'group'); g.setAttribute('aria-label', p.label); for (let i = 0; i < p.total; i++) { const b = button('', p.label + ', compás ' + (i + 1), String(i + 1)); b.dataset.at = p.key + '/' + i; g.append(b); } return g; })); }
      const sel = [r[0] - base, r[1] - 1 - base]; box._sel = sel; box._whole = whole(l, m); light(...(box._whole ? [-1, -2] : sel)); all.hidden = box._whole; all.textContent = s.length > 1 ? 'Completas' : 'Completa'; say.textContent = box._whole ? 'Repetir solo' : 'Se repite'; return true;
    }
    const now = (step) => { const k = step ? step.instance + '/' + step.bar : ''; if (box.dataset.now === k) return; box.dataset.now = k; nodes().forEach((b) => b.classList.toggle('is-at', b.dataset.at === k)); };
    return { box, draw, now };
  }

  const tip = () => { const m = get(), t = label(list(), m); return on() ? 'Repetir: ' + (t || 'toda la canción') : 'Repetir' + (t ? ' (apagado): ' + t : ''); };
  root.addEventListener('studio936:repetir', () => { if (strip?.scroller.isConnected) strip.paint(); sheet(); const b = $('s936Loop'); if (b) b.dataset.tip = tip(); });
  root.Studio936Repetir = { tell, get, set, live, list, from, to, spans: () => spans(list(), get()), names, crop, has, sections: (keys) => sections(list(), keys), mount, sheet, row, tip };
})(typeof window !== 'undefined' ? window : globalThis);
