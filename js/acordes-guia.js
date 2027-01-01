// Compara la Melodía guía con los acordes del Chart: señala dónde chocan y propone opciones.
// Nunca cambia un acorde por su cuenta. Solo propone calidades que tienen mapa verificado en el
// Chart (motor Entrada + Drop); el dibujo, la altura y el guardado son los del Chord Maker.
(function (root) {
  'use strict';
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], SOL = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const mod = (n) => ((n % 12) + 12) % 12;
  const QUAL = ['', 'm', 'maj7', '7', 'm7', 'm7b5', 'dim7'];
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];

  // Nombre de acorde → notas que lo forman y colores (tensiones) que le quedan bien.
  function parse(name) {
    const m = String(name || '').trim().replace(/♯/g, '#').replace(/♭/g, 'b').replace('6/9', '69').match(/^([A-G])([#b]?)([^/]*)/); if (!m) return null;
    const r = mod(PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)), q = m[3].replace(/[()\s]/g, '').replace(/Δ|M7|Maj7|MAJ7/g, 'maj7').replace(/^(min|-)/, 'm').replace(/ø7?/, 'm7b5').replace(/°/, 'dim'), maj = /maj/.test(q);
    const dim = /dim/.test(q), half = /m7b5/.test(q), minor = !dim && !half && /^m(?!aj)/.test(q), sus = /sus/.test(q), aug = /aug|\+|#5/.test(q);
    const alt = q.replace(/maj7/, ''), nat = alt.replace(/[#b](5|9|11|13)/g, ''), ext = /9|11|13/.test(nat) && !/add|69/.test(nat);
    const t = [0, sus ? (/sus2/.test(q) ? 2 : 5) : dim || half || minor ? 3 : 4, dim || half || /b5/.test(alt) ? 6 : aug ? 8 : 7];
    const seven = maj ? 11 : /dim7/.test(q) ? 9 : /7/.test(nat) || ext || half ? 10 : null; if (seven != null) t.push(seven);
    if (/6/.test(nat)) t.push(9); if (/9/.test(nat)) t.push(2); if (/11/.test(nat)) t.push(5); if (/13/.test(nat)) t.push(9);
    if (/b9/.test(alt)) t.push(1); if (/#9/.test(alt)) t.push(3); if (/#11/.test(alt)) t.push(6); if (/b13/.test(alt)) t.push(8);
    const dom = seven === 10 && !minor && !half, color = dim ? [2, 5, 8, 11] : half ? [2, 5, 8] : minor ? [2, 5, 9, 10] : dom ? [1, 2, 3, 6, 8, 9] : sus ? [2, 4, 9, 10] : [2, 6, 9, 11];
    const kind = dim ? 'dim' : half ? 'half' : minor ? 'minor' : dom ? 'dom' : 'major';
    return { root: r, kind, seventh: seven != null, tones: new Set(t.map((i) => mod(r + i))), color: new Set(color.map((i) => mod(r + i))) };
  }

  // De 0 a 1: qué tanto del compás cantado queda bien sobre el acorde. Pesan más las notas largas y las de tiempo fuerte.
  function fit(chord, notes) {
    const c = typeof chord === 'string' ? parse(chord) : chord; if (!c || !notes.length) return null; let ok = 0, all = 0;
    notes.forEach((n) => {
      const pc = mod(Math.round(n.midi)), b = n.beat, tone = c.tones.has(pc), strong = b === 0 ? 1.6 : b === 2 ? 1.3 : b % 1 === 0 ? 1 : .7;
      const w = Math.max(.25, n.duration) * strong * (!tone && n.duration <= .5 ? .5 : 1); all += w; ok += w * (tone ? 1 : c.color.has(pc) ? .65 : 0);
    });
    return ok / all;
  }

  // Tonalidad de la canción: oye la melodía y también los acordes que ya están puestos.
  function findKey(bars) {
    const h = new Array(12).fill(0); bars.forEach((b) => { b.notes.forEach((n) => { h[mod(Math.round(n.midi))] += n.duration; }); const c = parse(b.chord); if (c) { const home = b === bars[0] || b === bars[bars.length - 1] ? 3 : 1; c.tones.forEach((p) => { h[p] += home; }); h[c.root] += home; } });
    if (!h.some(Boolean)) return null;
    const P = [[6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]];
    const corr = (p, k) => { const ma = h.reduce((a, b) => a + b) / 12, mb = p.reduce((a, b) => a + b) / 12; let s = 0, x = 0, y = 0; for (let i = 0; i < 12; i++) { const u = h[mod(i + k)] - ma, v = p[i] - mb; s += u * v; x += u * u; y += v * v; } return s / Math.sqrt(x * y || 1); };
    let best = null; P.forEach((p, m) => { for (let k = 0; k < 12; k++) { const s = corr(p, k); if (!best || s > best.s) best = { s, root: k, minor: m === 1 }; } });
    best.scale = new Set((best.minor ? MINOR : MAJOR).map((i) => mod(best.root + i))); if (best.minor) best.lead = mod(best.root + 11);
    best.name = SOL[best.root] + (best.minor ? ' menor' : ' mayor'); return best;
  }

  // Opciones para un compás, de la que mejor queda a la más arriesgada.
  function suggest(notes, ctx) {
    const { key } = ctx, cur = parse(ctx.chord), prev = parse(ctx.prev), next = parse(ctx.next), now = cur ? fit(cur, notes) : 0, list = [];
    for (let r = 0; r < 12; r++) QUAL.forEach((q) => {
      const name = NAMES[r] + q, c = parse(name), f = fit(c, notes); if (f == null || f < .6 || f < now + .1) return; if (cur && cur.root === r && cur.kind === c.kind && cur.seventh === c.seventh) return;
      const inKey = key ? [...c.tones].filter((p) => key.scale.has(p) || (c.kind === 'dom' && p === key.lead)).length / c.tones.size : 1, home = inKey === 1;
      const pull = next && (c.kind === 'dom') && mod(next.root - r) === 5, half = next && c.kind === 'dom' && mod(r - next.root) === 1, two = next && next.kind === 'dom' && (c.kind === 'minor' || c.kind === 'half') && c.seventh && mod(next.root - r) === 5;
      let s = f * 3 + inKey * 1.2 + (ctx.jazz ? (c.seventh ? .35 : 0) : (c.seventh ? 0 : .3)), why = home ? 'Está en la tonalidad' : 'Prestado de otra tonalidad';
      if (cur) { const shared = [...c.tones].filter((p) => cur.tones.has(p)).length; s += shared * .12; if (cur.root === r) { s += .3; why = 'La misma raíz, con otro color'; } else if (shared >= 2 && home) why = 'Reemplaza a ' + ctx.chord + ': comparten ' + shared + ' notas'; }
      if (pull) { s += home ? .35 : .55; why = 'Empuja hacia ' + ctx.next; } if (half) { s += .35; why = 'Sustituto de tritono: baja medio tono a ' + ctx.next; } if (two) { s += .4; why = 'Prepara el ' + ctx.next + ' que sigue (ii – V)'; }
      if (ctx.edge && key && r === key.root && (c.kind === 'minor') === key.minor) s += .35;
      if (prev && mod(r - prev.root) === 5) s += .15; if (prev && prev.root === r && prev.kind === c.kind) s -= .15;
      if (!home && !pull && !half && !(cur && cur.root === r)) s -= c.kind === 'dom' || c.kind === 'dim' || c.kind === 'half' ? .9 : .5; if (c.kind === 'dim' || c.kind === 'half') s -= .25;
      list.push({ name, fit: f, score: s, why });
    });
    const out = [], roots = {}; list.sort((a, b) => b.score - a.score).forEach((o) => { const r = parse(o.name).root; if (out.length < 4 && !roots[r]) { roots[r] = 1; out.push(o); } }); return out;
  }

  // bars: [{ chord, notes, … }] en orden de canción. estado: 'bien', 'choca', 'vacio' o 'sin' (sin melodía).
  function analyze(bars) {
    const key = findKey(bars), named = bars.map((b) => parse(b.chord)).filter(Boolean), jazz = named.filter((c) => c.seventh).length > named.length / 3;
    let last = '';
    return { key, items: bars.map((b, i) => {
      const next = (bars.slice(i + 1).find((q) => q.chord && !q.filler) || {}).chord || '', given = b.chord;
      if (!b.notes.length) { last = given || last; return { ...b, state: 'sin', options: [] }; }
      const f = given ? fit(given, b.notes) : null, ok = given && (f == null || f >= (b.filler ? .6 : .5)), options = suggest(b.notes, { key, chord: b.filler ? '' : given, prev: last, next, jazz, edge: !i || i === bars.length - 1 });
      const state = !given || (b.filler && !ok) ? 'vacio' : !ok && options.length && options[0].fit - f >= .25 ? 'choca' : 'bien';
      last = state === 'vacio' && options[0] ? options[0].name : given || last; return { ...b, fit: f, options, state };
    }) };
  }

  const API = { parse, fit, findKey, suggest, analyze }; if (typeof module !== 'undefined') { module.exports = API; return; }

  // ───────── Pantalla ─────────
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, run, cls) => { const b = el('button', 's936ag-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); run(b); }; return b; };
  const chart = () => (root.Studio936SuiteProChart && root.Studio936SuiteProChart.guide) || null, guide = () => root.Studio936Pentagram;
  const OK_KEY = 's936_acordes_revisados_v1', HEARD = 's936_chart_heard_v1', readAll = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
  const okList = () => { try { return JSON.parse(localStorage.getItem(OK_KEY) || '[]'); } catch (_) { return []; } };
  const sign = (it) => it.chord + '|' + it.notes.map((n) => n.beat + ':' + n.midi + ':' + n.duration).join(' ');
  const COLORS = [['', 'Mayor'], ['m', 'Menor'], ['maj7', 'maj7'], ['7', '7'], ['m7', 'm7'], ['m7b5', 'm7♭5'], ['dim7', 'Dism.']];
  let panel = null, opened = null, all = false, undo = [], playing = [], timer = 0;

  // Lo que se ve en el Chart, compás por compás, con la melodía que le toca a cada acorde.
  function read() {
    const c = chart(); if (!c || !guide()) return null; const bars = [];
    c.bars().forEach((b) => {
      // Una sección que se repite comparte acordes: cuentan las melodías de todas sus vueltas.
      const turns = b.keys.map((k) => guide().getNotes(k).filter((n) => n.bar === b.bar)), segs = b.chords.length ? b.chords : [{ beat: 0, name: '' }], used = new Set();
      segs.forEach((s, i) => {
        const to = segs[i + 1] ? segs[i + 1].beat : root.Studio936Compas?.n?.() || 4, from = i ? s.beat : 0, cut = (list) => list.filter((n) => n.beat >= from && n.beat < to).map((n) => ({ ...n, beat: n.beat - from }));
        bars.push({ section: b.section, label: b.label, bar: b.bar, filler: b.filler, repeats: b.keys.length, beat: s.beat, chord: s.name, from, to, mine: cut(turns.find((t) => t.length) || []), notes: cut(turns.flat()).filter((n) => { const id = n.beat + from + ':' + n.midi + ':' + n.duration; return !used.has(id) && used.add(id); }) });
      });
    });
    const r = analyze(bars), ok = new Set(okList()), heard = readAll(HEARD), maps = readAll('s936_chart_voicings_v1'), loose = root.Studio936Oido?.isLoose; r.items.forEach((it) => {
      // Los que se oyeron en los canales (js/oido.js): ya están puestos, a la espera de un sí. Los que la persona cambió dejan de ser sugeridos.
      const spot = it.bar + '_' + it.beat, h = heard[it.section]?.[spot]; if (loose && it.chord && loose(h, it.chord, maps[it.section]?.[spot])) { it.state = 'oido'; it.sure = h.s; it.options = (h.o || []).map((name) => ({ name, why: 'También se parece a lo que suena ahí' })); return; }
      if (it.state === 'choca' && ok.has(sign(it))) { it.state = 'bien'; it.kept = true; } }); return r;
  }
  const WAIT = ['choca', 'vacio', 'oido'], idOf = (it) => it.section + '/' + it.bar + '/' + it.beat;
  const pending = (r) => r ? r.items.filter((i) => WAIT.includes(i.state)).length : 0;

  function styles() {
    if (document.getElementById('s936ag-styles')) return; const s = el('style'); s.id = 's936ag-styles';
    s.textContent = `
.s936ag-chip{border:1px solid rgba(255,190,92,.5);background:rgba(255,190,92,.12);color:#ffce85;border-radius:999px;font:700 11px/1 inherit;padding:4px 8px;cursor:pointer;white-space:nowrap;flex-shrink:0}
.s936ag-chip:hover{background:rgba(255,190,92,.24)}
.s936ag{position:fixed;top:0;right:0;bottom:0;width:min(430px,100vw);z-index:99995;display:flex;flex-direction:column;background:#0b0f10;border-left:1px solid rgba(0,255,204,.25);box-shadow:-20px 0 60px rgba(0,0,0,.6);color:#e8f4f2;font-size:13px}
.s936ag-head{display:flex;flex-direction:column;gap:10px;padding:16px 18px;border-bottom:1px solid rgba(255,255,255,.08)}
.s936ag-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.s936ag-line h2{margin:0;font-size:17px;flex:1;color:#fff}
.s936ag p{margin:0;line-height:1.5;color:#a9bcb8}
.s936ag-list{flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:12px 14px 24px}
.s936ag-item{display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.09);border-radius:12px;background:#111718;flex-shrink:0}
.s936ag-item.choca,.s936ag-item.vacio,.s936ag-item.oido{border-color:rgba(255,190,92,.4)}
.s936ag-row{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;background:none;border:0;color:inherit;font:inherit;text-align:left;width:100%}
.s936ag-chord{min-width:58px;font-size:17px;font-weight:800;color:#fff}
.s936ag-where{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}
.s936ag-where small{color:#8fa5a0;font-size:12px}
.s936ag-tag{font-size:11px;font-weight:700;color:#7dffe0}
.choca .s936ag-tag,.vacio .s936ag-tag,.oido .s936ag-tag{color:#ffce85}
.s936ag-body{display:flex;flex-direction:column;gap:10px;padding:0 12px 12px}
.s936ag-opt{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:10px;background:#0c1112;border:1px solid rgba(255,255,255,.08)}
.s936ag-opt b{font-size:16px;color:#fff}
.s936ag-maps{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}
.s936ag-map{display:flex;flex-direction:column;gap:5px;width:112px;flex-shrink:0;padding:6px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:#0a0d0e;color:#a9bcb8;font:600 11px/1.3 inherit;cursor:pointer;text-align:left}
.s936ag-map>*{width:100%}
.s936ag-map.is-on{border-color:#00ffcc;background:rgba(0,255,204,.08);color:#d9fff6}
.s936ag-map em{font-style:normal;color:#ffce85}
.s936ag-colors{display:flex;flex-wrap:wrap;gap:5px}
.s936ag-color{border:1px solid rgba(255,255,255,.14);background:transparent;color:#c9d8d5;border-radius:999px;padding:5px 10px;font:600 12px/1.1 inherit;cursor:pointer}
.s936ag-color.is-on{background:#00ffcc;border-color:#00ffcc;color:#00201a}
.s936ag-btn.wide{align-self:flex-start}
.s936ag-ghost{display:flex;align-items:center;justify-content:center;gap:6px;cursor:default}
.s936ag-ghost button{border:1.5px dashed rgba(255,190,92,.75);background:rgba(255,190,92,.08);color:#ffce85;border-radius:8px;font:800 12px/1 inherit;padding:5px 9px;cursor:pointer}
.s936ag-ghost button:hover{background:rgba(255,190,92,.22)}
.s936ag-ghost button+button{border-style:solid;color:#0c1112;background:#ffbe5c}
.s936ag-ghost.choca{align-self:flex-end;justify-content:flex-end;gap:4px;height:18px;margin:-16px 0 -2px;position:relative;z-index:1}
.s936ag-ghost.choca button{font-size:10px;padding:2px 7px}
.has-ghost>:not(.s936ag-ghost){display:none!important}
.has-ghost>.s936ag-ghost{flex-wrap:wrap;width:100%;gap:0 6px}
.has-ghost>.s936ag-ghost button{font-size:12px;padding:2px 9px;position:relative;z-index:1}
.is-heard .s936-ch-cont-chordname{display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:nowrap}
.is-heard .s936-ch-cont-chordname>span{border:1.5px dashed rgba(255,190,92,.8);border-radius:7px;padding:1px 6px;line-height:1.15}
.s936ag-yes{flex:none;display:flex;align-items:center;justify-content:center;width:22px;height:20px;border:0;border-radius:6px;background:#ffbe5c;color:#0c1112;font:800 12px/1 inherit;cursor:pointer;padding:0}
.s936ag-yes:hover{background:#ffd08a}
@media(pointer:coarse){.s936ag-yes{width:30px;height:26px}}
.s936ag-ghostmap{flex:0 0 100%;opacity:.5;pointer-events:none;margin-top:-9px}
.s936ag-btn{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#e8f4f2;border-radius:8px;padding:7px 11px;font:700 12px/1.2 inherit;cursor:pointer}
.s936ag-btn:hover{background:rgba(255,255,255,.12)}
.s936ag-btn.is-main{background:#00ffcc;border-color:#00ffcc;color:#00201a}
.s936ag-btn:disabled{opacity:.4;cursor:default}
.s936ag button:focus-visible,.s936ag-chip:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}`;
    document.head.appendChild(s);
  }

  function hush() { playing.splice(0).forEach((h) => h && h.stop()); }
  // Oír el acorde con la melodía de ese compás encima.
  function hear(it, name, voicing) {
    hush(); const g = guide(), ctx = root.__studio936AudioCtx; if (!g || !ctx) return; ctx.resume(); const beat = 60 / (Number(root.Studio936AppBridge?.getBpm?.()) || 95), t = ctx.currentTime + .06, len = Math.max(1, it.to - it.from);
    chart().midis(name, voicing).forEach((m, i) => playing.push(g.playNote(m, len * beat + .4, t + i * .014, { inst: chart().sound(), volume: .34 })));
    it.mine.forEach((n) => playing.push(g.playNote(n.midi, n.duration * beat, t + n.beat * beat, { volume: .7 })));
  }

  const refresh = () => { try { dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: {} })); } catch (_) {} };
  function use(it, name, voicing) { undo.push([chart().set(it.section, it.bar, it.beat, name, voicing)]);
    const list = read().items, at = list.findIndex((i) => idOf(i) === idOf(it)), next = list.slice(at + 1).concat(list.slice(0, at)).find((i) => WAIT.includes(i.state)); opened = next ? idOf(next) : null; refresh(); draw();
  }
  // Decir que sí a lo que se oyó: deja de ser sugerido y ya nada lo toca.
  function approve(list) {
    const was = localStorage.getItem(HEARD), all = readAll(HEARD); list.forEach((it) => { const h = all[it.section]?.[it.bar + '_' + it.beat]; if (h) h.ok = 1; }); try { localStorage.setItem(HEARD, JSON.stringify(all)); } catch (_) { return; }
    undo.push([{ heard: was }]); try { dispatchEvent(new CustomEvent('studio936:guide-changed', { detail: {} })); } catch (_) {}
  }
  const goBack = (x) => { if ('heard' in x) localStorage.setItem(HEARD, x.heard); else chart().restore(x); };
  // Primero los que el oído dudó.
  const DOUBT = .45, order = (items) => [...items.filter((i) => i.state === 'oido' && i.sure < DOUBT), ...items.filter((i) => !(i.state === 'oido' && i.sure < DOUBT))];
  function fillEmpty(r) {
    const step = []; r.items.filter((i) => i.state === 'vacio' && i.options[0]).forEach((it) => { if (!step.some((s) => s.section === it.section && s.bar === it.bar)) step.push(chart().set(it.section, it.bar, it.beat, it.options[0].name, null)); });
    if (step.length) { undo.push(step); refresh(); draw(); }
  }

  function option(it, o) {
    const box = el('div', 's936ag-opt'), top = el('div', 's936ag-line'), text = el('div', 's936ag-where'), title = el('b'), why = el('small'), maps = el('div', 's936ag-maps'), colors = el('div', 's936ag-colors');
    const base = NAMES[parse(o.name).root], long = it.notes.slice().sort((a, b) => b.duration - a.duration)[0]; let name = o.name, voicing = null;
    function put(next) {
      name = next; voicing = null; title.textContent = name; const f = fit(name, it.notes); why.textContent = name === o.name ? o.why : f == null ? 'Con otro color' : f >= .6 ? 'También le queda a tu melodía' : 'Suena tenso con tu melodía'; maps.replaceChildren();
      [...colors.children].forEach((k) => { const on = base + k.dataset.q === name; k.classList.toggle('is-on', on); k.setAttribute('aria-pressed', String(on)); });
      chart().maps(name, long ? mod(Math.round(long.midi)) : null).forEach((m, i) => {
        const b = el('button', 's936ag-map'); b.type = 'button'; b.append(chart().draw(name, m.voicing), el('span', '', m.label)); if (m.hit) b.append(el('em', '', 'Tu nota arriba'));
        const pick = () => { voicing = m.voicing; [...maps.children].forEach((k) => { k.classList.toggle('is-on', k === b); k.setAttribute('aria-pressed', String(k === b)); }); }; b.onclick = () => { pick(); hear(it, name, voicing); }; maps.append(b); if (!i) pick();
      });
    }
    COLORS.forEach(([q, label]) => { const b = el('button', 's936ag-color', label); b.type = 'button'; b.dataset.q = q; b.onclick = () => { put(base + q); hear(it, name, voicing); }; colors.append(b); });
    text.append(title, why); top.append(text, button('▶ Oír', () => hear(it, name, voicing)), button('Usar', () => use(it, name, voicing), 'is-main'));
    box.append(top, colors, maps, button('Ajustar en Chord Maker', () => maker(it, name, voicing), 'wide')); put(o.name); return box;
  }
  function maker(it, name, voicing) { shut(); chart().maker(it.section, it.bar, it.beat, name, voicing, (before) => { if (before) undo.push([before]); refresh(); }); }

  function draw() {
    if (!panel) return; const r = read(), list = panel.querySelector('.s936ag-list'), head = panel.querySelector('.s936ag-head'), keep = list.scrollTop; list.replaceChildren(); head.replaceChildren();
    const line = el('div', 's936ag-line'), close = button('Cerrar', shut); line.append(el('h2', '', 'Melodía y acordes'), close); head.append(line);
    const withNotes = r ? r.items.filter((i) => i.state !== 'sin') : [], heard = r ? r.items.filter((i) => i.state === 'oido') : [], bad = r ? r.items.filter((i) => i.state === 'choca').length : 0, empty = r ? r.items.filter((i) => i.state === 'vacio').length : 0;
    if (!withNotes.length) { head.append(el('p', '', 'La melodía todavía no tiene notas. Ponlas en la partitura, o cántalas con el micrófono de esa fila, y aquí verás qué acordes les quedan.')); paint(r); return; }
    head.append(el('p', '', (r.key ? 'Tu canción suena en ' + r.key.name + '. ' : '') + (bad || empty ? [bad && (bad === 1 ? 'Un compás choca con la melodía' : bad + ' compases chocan con la melodía'), empty && (empty === 1 ? 'uno no tiene acorde' : empty + ' no tienen acorde')].filter(Boolean).join(' y ') + '.' : heard.length ? '' : 'Todos los acordes quedan bien con la melodía.') + (heard.length ? ' Saqué ' + heard.length + (heard.length === 1 ? ' acorde' : ' acordes') + ' de tus canales: primero van los que dudé. Lo que tú corrijas queda como tuyo y no se vuelve a tocar.' : ' Nada cambia hasta que tú lo elijas.')));
    const tools = el('div', 's936ag-line'); if (heard.length) tools.append(button('Están bien todos', () => { opened = null; approve(heard); draw(); }, 'is-main')); tools.append(button(all ? 'Ver solo los que faltan' : 'Ver todos los compases', () => { all = !all; draw(); })); if (empty) tools.append(button('Llenar los vacíos', () => fillEmpty(r)));
    const back = button('Deshacer', () => { const s = undo.pop(); if (s) { s.reverse().forEach(goBack); refresh(); draw(); } }); back.disabled = !undo.length; tools.append(back); head.append(tools);
    order(withNotes).filter((i) => all || i.state !== 'bien').forEach((it) => {
      const id = idOf(it), box = el('div', 's936ag-item ' + it.state), row = el('button', 's936ag-row'), where = el('div', 's936ag-where'), open = opened === id; row.type = 'button'; row.setAttribute('aria-expanded', String(open));
      where.append(el('span', '', it.label + ' · compás ' + (it.bar + 1) + (it.beat ? ', tiempo ' + (it.beat + 1) : '')), el('small', '', !it.notes.length ? 'Sin melodía encima' : 'Melodía: ' + [...new Set(it.notes.map((n) => SOL[mod(Math.round(n.midi))]))].join(', ')));
      row.append(el('span', 's936ag-chord', it.chord || '—'), where, el('span', 's936ag-tag', it.state === 'oido' ? (it.sure < DOUBT ? 'Dudoso' : 'Sugerido') : it.state === 'choca' ? 'Revisar' : it.state === 'vacio' ? 'Sin acorde' : it.kept ? 'Lo dejaste así' : 'Queda bien')); row.onclick = () => { opened = open ? null : id; draw(); }; box.append(row);
      if (open) {
        const body = el('div', 's936ag-body'), acts = el('div', 's936ag-line'); if (it.repeats > 1) body.append(el('p', '', 'Esta sección se repite: el cambio vale para las ' + it.repeats + '.'));
        if (it.chord) acts.append(button('▶ Oír como está', () => hear(it, it.chord, chart().saved(it.section, it.bar, it.beat, it.chord)))); if (it.chord) acts.append(button('Abrir en Chord Maker', () => maker(it, it.chord, chart().saved(it.section, it.bar, it.beat, it.chord))));
        if (it.state === 'oido') acts.prepend(button('✓ Está bien', () => { const l = order(read().items), n = l.slice(l.findIndex((i) => idOf(i) === id) + 1).find((i) => WAIT.includes(i.state)); opened = n ? idOf(n) : null; approve([it]); draw(); }, 'is-main'));
        if (it.state === 'choca') acts.append(button('Dejarlo así', () => { try { localStorage.setItem(OK_KEY, JSON.stringify(okList().concat(sign(it)).slice(-400))); } catch (_) {} opened = null; draw(); }));
        body.append(acts); it.options.forEach((o) => body.append(option(it, o))); if (!it.options.length) body.append(el('p', '', 'No encontré uno que le quede mejor que el que tienes.')); box.append(body);
      }
      list.append(box);
    });
    list.scrollTop = keep; paint(r);
  }
  function show(at) {
    styles(); if (!panel) { panel = el('aside', 's936ag'); panel.setAttribute('aria-label', 'Melodía y acordes'); panel.append(el('div', 's936ag-head'), el('div', 's936ag-list')); document.body.append(panel); const r = read(), first = r && order(r.items).find((i) => WAIT.includes(i.state)); opened = at || (first ? idOf(first) : null); }
    if (at) opened = at; draw(); panel.querySelector('.s936ag-item [aria-expanded=true]')?.scrollIntoView({ block: 'start' }); panel.querySelector('button')?.focus();
  }
  function shut() { hush(); if (panel) panel.remove(); panel = null; opened = null; }
  // En el Chart: el acorde propuesto se ve punteado en su compás, y un aviso en la fila con cuántos faltan.
  function paint(r) {
    styles(); if (r === undefined) r = read(); const n = pending(r);
    document.querySelectorAll('[data-s936-acordes]').forEach((slot) => { slot.replaceChildren(); if (!n) return; const b = el('button', 's936ag-chip', n === 1 ? '1 sugerido' : n + ' sugeridos'); b.type = 'button'; b.title = r.items.some((i) => i.state === 'oido') ? 'Acordes que saqué de tus canales. Revísalos o acéptalos todos.' : 'Acordes que propone tu melodía. Nada cambia hasta que lo elijas.'; b.onclick = (e) => { e.stopPropagation(); show(); }; slot.append(b); });
    document.querySelectorAll('.s936ag-ghost').forEach((g) => { g.parentNode.classList.remove('has-ghost'); g.remove(); }); document.querySelectorAll('.is-heard').forEach((e) => { const t = e.querySelector('.s936-ch-cont-chordname'); if (t && t.firstElementChild) t.textContent = t.firstElementChild.textContent; e.classList.remove('is-heard'); }); if (!r) return;
    r.items.filter((it) => it.state === 'oido').forEach((it) => document.querySelectorAll('[data-guide="' + CSS.escape(it.section + '/' + it.bar) + '"]').forEach((cell) => {
      const seg = cell.querySelector('[data-beat="' + it.beat + '"]'), t = seg && seg.querySelector('.s936-ch-cont-chordname'); if (!t) return; const yes = el('button', 's936ag-yes', '✓'); yes.type = 'button'; yes.title = 'Está bien ' + it.chord + '. Para cambiarlo, toca el acorde.'; yes.setAttribute('aria-label', 'Está bien ' + it.chord); yes.onclick = (e) => { e.stopPropagation(); approve([it]); };
      const name = el('span', '', it.chord); t.replaceChildren(name, yes); seg.classList.add('is-heard');
    }));
    r.items.filter((it) => (it.state === 'vacio' || it.state === 'choca') && it.options[0]).forEach((it) => {
      document.querySelectorAll('[data-guide="' + CSS.escape(it.section + '/' + it.bar) + '"]').forEach((cell) => {
        const spot = it.state === 'vacio' ? cell : cell.querySelector('[data-beat="' + it.beat + '"]') || cell, name = it.options[0].name, g = el('div', 's936ag-ghost ' + it.state), open = el('button', '', name), yes = el('button', '', '✓');
        open.type = yes.type = 'button'; open.title = it.state === 'vacio' ? 'Sugerido por tu melodía. Ábrelo para oírlo o cambiarle el color.' : it.chord + ' choca con tu melodía. Ábrelo para oír opciones.'; yes.title = 'Usar ' + name; yes.setAttribute('aria-label', 'Usar ' + name);
        open.onclick = (e) => { e.stopPropagation(); show(idOf(it)); }; yes.onclick = (e) => { e.stopPropagation(); const m = chart().maps(name, null)[0]; use(it, name, m && m.voicing); }; g.onclick = (e) => e.stopPropagation(); g.append(open, yes);
        if (it.state === 'vacio') { const m = chart().maps(name, null)[0], map = el('div', 's936ag-ghostmap s936-ch-cont-minireal'); map.append(chart().draw(name, m && m.voicing)); g.append(map); }
        if (it.state === 'vacio') { if (spot.classList.contains('has-ghost')) return; spot.classList.add('has-ghost'); spot.append(g); return; }
        const title = spot.querySelector('.s936-ch-cont-chordname'); title ? title.after(g) : spot.append(g);
      });
    });
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => { try { if (panel) draw(); else paint(); } catch (e) { console.warn('[Acordes]', e); } }, 350); };
  addEventListener('studio936:guide-changed', soon); addEventListener('studio936:chart-drawn', soon);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel) { e.stopPropagation(); shut(); } });
  root.Studio936Acordes = { ...API, open: show, close: shut, read };
})(typeof window !== 'undefined' ? window : globalThis);
