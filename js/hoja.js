// La hoja para imprimir: la letra con sus acordes, o la partitura de la melodía. Se ve en pantalla y sale en papel o PDF.
(function (root) {
  'use strict';
  // Un renglón de letra con sus acordes encima, donde entra cada uno. El primero se repite aunque venga de atrás.
  function over(words, chords, end) {
    const out = words.map((w) => ({ text: w.text, join: !!w.join, chords: [] })), first = words[0].at;
    chords.filter((c) => c.name && c.end > first && c.at < end).forEach((c) => { let x = 0; words.forEach((w, i) => { if (w.at <= c.at + .01) x = i; }); const l = out[x].chords; if (l[l.length - 1] !== c.name) l.push(c.name); });
    return out;
  }
  // Un acorde largo puede pasar por encima de la palabra que sigue, si ella no trae el suyo: así no se separan las sílabas.
  const loose = (list, i) => { let room = list[i].text.length; for (let k = i + 1; k < list.length && !list[k].chords.length; k++) room += list[k].text.length; return i < list.length - 1 && room > list[i].chords.join('    ').length + 1; };
  // Los compases de una parte: ['Dm7', 'G7 · C', '']. '' es «sigue el mismo».
  function bars(steps) {
    const out = []; let last = null; steps.forEach((s) => { const n = s.chord || ''; if (!out[s.bar]) out[s.bar] = []; if (n && (n !== last || (s.beat === 0 && !out[s.bar].length))) out[s.bar].push(n); last = n; }); return Array.from(out, (b) => (b || []).join(' · '));
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { over, bars }; return; }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }, bridge = () => root.Studio936AppBridge, chart = () => root.Studio936SuiteProChart, P = () => root.Studio936Pentagram;
  let ui = null, mode = 'letra', back = null;
  function styles() {
    if (document.getElementById('s936ho-css')) return; const s = el('style'); s.id = 's936ho-css'; s.textContent = `
#s936hoja{position:fixed;inset:0;z-index:100010;display:flex;flex-direction:column;background:#1a2023;color:#e8f4f2;font:500 15px/1.4 Inter,system-ui,sans-serif}
.s936ho-top{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 16px;background:#0e1416;border-bottom:1px solid rgba(255,255,255,.12)}
.s936ho-top>div{display:flex;gap:4px;padding:4px;border-radius:12px;background:#1a2326}.s936ho-top>p{margin:0 0 0 auto;color:#a9bcb8}
#s936hoja button{font:inherit;min-height:42px;padding:0 15px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#182023;color:#e8f4f2;cursor:pointer}
#s936hoja button:hover{background:#243034}#s936hoja button:focus-visible{outline:2px solid #26e8e0;outline-offset:2px}
.s936ho-top>div>button{min-height:36px!important;border-color:transparent!important;background:none!important}.s936ho-top>div>button[aria-pressed=true]{background:#12383a!important;color:#8ffaf3!important}
#s936hoja button.pri{border-color:#26e8e0;background:#26e8e0;color:#04211f;font-weight:700}
.s936ho-desk{flex:1;min-height:0;display:flex;align-items:flex-start;justify-content:safe center;overflow:auto;padding:24px 16px 48px}
.s936ho-paper{display:flex;flex-direction:column;gap:22px;flex:none;width:794px;min-height:1080px;padding:54px 56px;background:#fff;color:#14181a;box-shadow:0 12px 40px rgba(0,0,0,.45);font:400 16px/1.35 Inter,system-ui,sans-serif}
.s936ho-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding-bottom:14px;border-bottom:2px solid #14181a}
.s936ho-head>div{display:flex;flex-direction:column;gap:3px}.s936ho-head>div:last-child{align-items:flex-end;flex:none;font-size:13px;color:#495257}
.s936ho-paper h1{margin:0;font-size:29px;line-height:1.15;color:#14181a;letter-spacing:0;text-shadow:none}.s936ho-head span{color:#495257}.s936ho-head .is-suya{line-height:1.25!important;color:#14181a}
.s936ho-part{display:flex;flex-direction:column;gap:8px}.s936ho-part h2{margin:0;font-size:13px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#0a6d6a;break-after:avoid}
.s936ho-line{display:flex;flex-wrap:wrap;align-items:flex-end;row-gap:6px;break-inside:avoid}
.s936ho-w{display:flex;flex-direction:column;margin-right:.32em;max-width:100%}.s936ho-w.is-join{margin-right:1px}
.s936ho-w b{min-height:1.3em;padding-right:.5em;font-size:14px;font-weight:800;color:#0a6d6a;white-space:pre-wrap}
.s936ho-w.is-loose b{width:0;white-space:pre;padding:0}
.s936ho-bars{display:flex;break-inside:avoid;border-left:1.500px solid #14181a}.s936ho-bars>span{flex:0 0 25%;box-sizing:border-box;padding:5px 9px;border-right:1.500px solid #14181a;font-weight:700;min-height:33px}
.s936ho-staff{display:flex;flex-direction:column;break-inside:avoid}.s936ho-staff>div{display:flex}.s936ho-staff b{flex:0 0 25%;box-sizing:border-box;padding-left:6px;font-size:14px;color:#0a6d6a}.s936ho-staff canvas{align-self:flex-start}
.s936ho-staff.is-empty canvas{margin:-14px 0 -22px}
.s936ho-none{margin:0;color:#495257}.s936ho-foot{margin:auto 0 0;font-size:11px;color:#6b767a}
@media (max-width:820px){.s936ho-top>p{display:none}.s936ho-desk{justify-content:flex-start;padding:12px}}
@media print{
  @page{margin:14mm}
  html:root:root:root,html:root:root body{display:block!important;height:auto!important;min-height:0!important;overflow:visible!important;background:#fff!important;filter:none!important;color-scheme:light}
  html:root::after{display:none!important}html:root :is(canvas,img){filter:none!important}
  html:root body>*:not(#s936hoja){display:none!important}
  html:root body>#s936hoja{display:block!important;position:static;background:#fff;filter:none!important}
  .s936ho-top{display:none}.s936ho-desk{display:block;overflow:visible;padding:0}.s936ho-paper{width:auto;min-height:0;padding:0;box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}
}`; document.head.append(s);
  }
  function paper() {
    const E = chart().practice, was = E.tone(), page = el('article', 's936ho-paper'), head = el('div', 's936ho-head'), l = el('div'), r = el('div'), who = bridge()?.getAuthor?.() || '', style = document.getElementById('styleSelect')?.selectedOptions[0]?.textContent || '', clave = document.querySelector('header .song-row select:last-of-type')?.selectedOptions[0]?.textContent || '';
    l.append(el('h1', '', bridge()?.getTitle?.() || 'Mi canción')); if (who) { const a = el('span', 's936ho-who', who), f = root.Studio936Identidad?.font?.(24); if (f) { a.style.font = f; a.classList.add('is-suya'); } l.append(a); } r.append(el('span', '', clave), el('span', '', Math.round(chart().getCurrentChartBpm()) + ' BPM'), el('span', '', style)); head.append(l, r); page.append(head);
    const song = root.Studio936Practica.sheet(), all = P().parts();
    all.forEach((p) => {
      const mine = song.steps.map((s, i) => ({ ...s, i })).filter((s) => s.instance === p.key), box = el('section', 's936ho-part'); if (!mine.length) return; box.append(el('h2', '', p.label));
      const from = mine[0].i, to = mine[mine.length - 1].i + 1, grid = bars(mine), n = Math.max(grid.length, p.bars || 0);
      if (mode === 'letra') {
        const lines = song.lines.filter((x) => x.at >= from && x.at < to), chords = song.chords.map((c, k) => ({ name: c.name, at: c.at, end: song.chords[k + 1]?.at ?? Infinity }));
        lines.forEach((x, k) => { const row = el('div', 's936ho-line'); over(x.words, chords, lines[k + 1]?.at ?? to).forEach((w, j, list) => { const u = el('span', 's936ho-w' + (w.join ? ' is-join' : '') + (w.chords.length && loose(list, j) ? ' is-loose' : '')); u.append(el('b', '', w.chords.join('    ')), el('span', '', w.text)); row.append(u); }); box.append(row); });
        if (!lines.length) for (let i = 0; i < n; i += 4) { const row = el('div', 's936ho-bars'); for (let b = i; b < Math.min(n, i + 4); b++) row.append(el('span', '', grid[b] || '')); box.append(row); }
      } else for (let i = 0; i < n; i += 4) {
        const row = el('div', 's936ho-staff' + ((P().getNotes(p.key) || []).some((x) => x.bar >= i && x.bar < i + 4) ? '' : ' is-empty')), top = el('div'), c = el('canvas'), many = Math.min(4, n - i); for (let b = i; b < i + many; b++) top.append(el('b', '', grid[b] || '')); row.append(top, c); box.append(row); P().paper(c, p.key, { from: i, bars: many, width: 682 / 4 * many, first: !i && p === all[0], tone: was });
      }
      page.append(box);
    });
    if (!page.querySelector('section')) page.append(el('p', 's936ho-none', 'La canción todavía no tiene acordes ni letra.'));
    else if (mode === 'partitura' && !all.some((p) => (P().getNotes(p.key) || []).length)) page.insertBefore(el('p', 's936ho-none', 'La melodía todavía no tiene notas: salen los compases con sus acordes, para escribirla a mano. Puedes ponerlas en la fila «Letra y melodía».'), page.children[1]);
    page.append(el('p', 's936ho-foot', 'Hecho en Studio 936')); return page;
  }
  function draw() {
    if (!ui) return; const top = el('div', 's936ho-top'), seg = el('div'), desk = el('div', 's936ho-desk'), b = (t, fn, cls) => { const x = el('button', cls || '', t); x.type = 'button'; x.onclick = fn; return x; };
    [['letra', 'Letra y acordes'], ['partitura', 'Partitura']].forEach(([k, t]) => { const x = b(t, () => { mode = k; draw(); ui.querySelector('[aria-pressed=true]').focus(); }); x.setAttribute('aria-pressed', String(mode === k)); seg.append(x); });
    top.append(b('← Volver', close), seg, b('Imprimir o guardar en PDF', () => root.print(), 'pri'), el('p', '', 'Para PDF: en «Destino», escoge «Guardar como PDF».')); desk.append(paper()); ui.replaceChildren(top, desk);
  }
  const onKey = (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } };
  function open() {
    if (ui || !chart()?.practice || !P()) return; styles(); back = document.activeElement; chart().stopChartRhythmConsole?.({}); bridge()?.stopPlayback?.();
    ui = el('section'); ui.id = 's936hoja'; ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-modal', 'true'); ui.setAttribute('aria-label', 'La hoja para imprimir'); document.body.append(ui); addEventListener('keydown', onKey, true); draw(); ui.querySelector('.pri').focus();
  }
  function close() { if (!ui) return; removeEventListener('keydown', onKey, true); ui.remove(); ui = null; if (back?.isConnected) back.focus(); }
  root.Studio936Hoja = { open, close };
})(typeof window !== 'undefined' ? window : globalThis);
