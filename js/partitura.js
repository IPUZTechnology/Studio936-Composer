// La partitura de lo que toca un instrumento: acordes, arpegios y punteos, en su clave. Cuatro compases, alineados con la tablatura.
// (La de la voz, con su letra, es de js/suite-pro-pentagram.js.) Se prueba en pruebas/partitura.prueba.js.
(function (root) {
  'use strict';
  const LONG = [4, 3, 2, 1.5, 1, .75, .5, .25], THREE = [[2, 4 / 3], [1, 2 / 3], [.5, 1 / 3]];
  // Del tiempo tocado al escrito. groups: [{ bar, beat, midis }] en orden; en cada compás se escoge entre semicorcheas y tresillos, lo que quede más cerca.
  // Devuelve grupos con { bar, beat, value (la figura), three, midis, ids }: dos notas en el mismo lugar se juntan, y cada una dura hasta la siguiente.
  const tiempos = () => root.Studio936Compas?.n?.() || 4; // negras por compás
  function rhythm(groups) {
    const N = tiempos();
    const out = [], bars = new Map(); groups.forEach((g, i) => { let bar = g.bar, beat = g.beat; if (beat > N - .14) { bar++; beat = 0; } if (!bars.has(bar)) bars.set(bar, []); bars.get(bar).push({ beat, midis: g.midis, ids: g.ids || [i] }); });
    [...bars.keys()].sort((a, b) => a - b).forEach((bar) => {
      const l = bars.get(bar), off = (n) => l.reduce((s, g) => s + Math.abs(g.beat - Math.round(g.beat * n) / n), 0), three = l.length > 2 && off(3) * 1.25 + .02 < off(4), n = three ? 3 : 4, row = [];
      l.forEach((g) => { const beat = Math.min(N - 1 / n, Math.round(g.beat * n) / n), had = row[row.length - 1]; if (had && Math.abs(had.beat - beat) < .01) { had.ids.push(...g.ids); g.midis.forEach((m) => had.midis.includes(m) || had.midis.push(m)); } else row.push({ bar, beat, midis: g.midis.slice(), ids: g.ids.slice() }); });
      row.forEach((g, i) => { const gap = (row[i + 1]?.beat ?? N) - g.beat; g.three = false; if (three && Math.abs(gap - Math.round(gap)) > .1 || three && Math.abs(g.beat - Math.round(g.beat)) > .1) { const t = THREE.find(([, d]) => d <= gap + .02) || THREE[2]; g.value = t[0]; g.three = true; } else g.value = LONG.find((d) => d <= gap + .02) || .25; });
      out.push(...row);
    });
    return out;
  }
  const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], stepOf = (m) => 7 * (Math.floor(m / 12) - 1) + STEP[((m % 12) + 12) % 12], sharp = (m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
  if (typeof module !== 'undefined' && module.exports) { module.exports = { rhythm, stepOf }; return; }

  // kind: 'guitarra' y 'bajo' se escriben una octava arriba de lo que suenan, como siempre; 'piano', a dos pentagramas.
  const NS = 'http://www.w3.org/2000/svg', GAP = 8, FA = 'M2 9.500C1.500 4 5 0 10.500 0C16.500 0 20 4.300 20 10C20 19 11 26.500 1.200 31L.6 30C9 25.500 14.800 18.500 14.800 10C14.800 5 13 1.700 9.500 1.700C6 1.700 3.600 4.200 3.300 7C4.300 6.200 5.300 5.900 6.300 5.900C8.500 5.900 10.100 7.500 10.100 9.600C10.100 11.900 8.400 13.600 6.100 13.600C3.500 13.600 2.200 11.700 2 9.500Z';
  function draw(kind, groups, bars, cols = 4) {
    const box = document.createElement('div'); box.className = 's936par'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'Partitura del instrumento: ' + (groups.length ? groups.length + ' golpes de nota en estos compases' : 'sin notas en estos compases'));
    const s = document.createElementNS(NS, 'svg'), two = kind === 'piano', up = kind === 'guitarra' || kind === 'bajo' ? 12 : 0, low = kind === 'bajo', TOP = 34, H = two ? 172 : 112, STAFF = two ? [{ y: TOP, base: 30 }, { y: TOP + 74, base: 18, fa: true }] : [{ y: TOP, base: low ? 18 : 30, fa: low }];
    s.setAttribute('height', H); box.append(s); const make = (tag, at, text) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); if (text !== undefined) e.textContent = text; s.append(e); return e; };
    const paint = () => {
      const w = box.clientWidth; if (!w) return; const lit = new Set([...s.querySelectorAll('.is-on')].map((e) => e.dataset.id)), bar = w / cols, end = bar * bars; s.replaceChildren(); s.setAttribute('width', w); s.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
      STAFF.forEach((f) => {
        for (let i = 0; i < 5; i++) make('path', { d: 'M0 ' + (f.y + i * GAP) + 'H' + end, class: 'is-line' });
        if (f.fa) { make('path', { d: FA, transform: 'translate(3 ' + (f.y + .5) + ')', class: 'is-ink' }); [4, 12].forEach((y) => make('circle', { cx: 26, cy: f.y + y, r: 1.700, class: 'is-ink' })); }
        else { make('path', { d: root.Studio936Pentagram.CLEF, transform: 'translate(3 ' + (f.y + 3 * GAP) + ') scale(' + GAP / 360 + ')', class: 'is-ink' }); if (up) make('text', { x: 9, y: f.y + 4 * GAP + 23, class: 'is-ocho' }, '8'); }
      });
      const last = STAFF[STAFF.length - 1]; for (let b = 0; b <= bars; b++) make('path', { d: 'M' + Math.min(end - .5, Math.max(.5, b * bar)) + ' ' + TOP + 'V' + (last.y + 4 * GAP), class: 'is-line' });
      const xOf = (g) => { const lead = g.bar ? 0 : 16; return g.bar * bar + lead + g.beat * (bar - lead) / tiempos() + 18; }, marks = new Map(), beams = new Map();
      groups.forEach((g) => STAFF.forEach((f, n) => {
        const own = g.midis.filter((m) => !two || (m >= 60) === !n); if (!own.length) return; const x = xOf(g), id = g.id, bottom = f.y + 4 * GAP, heads = own.map((m) => ({ m, st: stepOf(m + up) })).sort((a, b) => a.st - b.st).map((h) => ({ ...h, y: bottom - (h.st - f.base) * GAP / 2 })), key = n + '/' + g.bar + '/', open = g.value >= 2;
        for (let y = bottom + GAP; y <= heads[0].y + 1; y += GAP) make('path', { d: 'M' + (x - 9) + ' ' + y + 'h18', class: 'is-ledger' }); for (let y = f.y - GAP; y >= heads[heads.length - 1].y - 1; y -= GAP) make('path', { d: 'M' + (x - 9) + ' ' + y + 'h18', class: 'is-ledger' });
        heads.forEach((h, i) => { const beside = i && h.st - heads[i - 1].st === 1 && !heads[i - 1].side; h.side = beside; make('ellipse', { cx: x + (beside ? 9 : 0), cy: h.y, rx: 4.900, ry: 3.700, transform: 'rotate(-18 ' + (x + (beside ? 9 : 0)) + ' ' + h.y + ')', class: 'is-head' + (open ? ' is-hollow' : ''), 'data-id': id }); const was = marks.get(key + h.st) || false; if (sharp(h.m) !== was) { make('text', { x: x - 8, y: h.y + 4.500, 'text-anchor': 'end', class: 'is-ink is-alt' }, sharp(h.m) ? '♯' : '♮'); marks.set(key + h.st, sharp(h.m)); } if (g.value % 1 && [3, 1.5, .75].includes(g.value) || g.value === 3) make('circle', { cx: x + 9 + (beside ? 9 : 0), cy: h.y - 2, r: 1.600, class: 'is-ink' }); });
        if (g.value >= 4) return; const mid = (heads[0].y + heads[heads.length - 1].y) / 2, one = { g, x, hi: heads[heads.length - 1].y, lo: heads[0].y, down: mid < f.y + 2 * GAP };
        const part = g.three ? Math.floor((g.beat + .01) / (g.value === .5 ? 1 : 2)) : Math.floor(g.beat + .01), k = key + part + (g.three ? 't' + g.value : ''); if (!beams.has(k)) beams.set(k, []); beams.get(k).push(one);
      }));
      // Las plicas; las corcheas de un mismo tiempo van unidas por su barra.
      beams.forEach((l) => {
        const short = l.filter((o) => o.g.value < 1), joined = short.length > 1, down = l.filter((o) => o.down).length * 2 >= l.length, side = down ? -4.500 : 4.500, tip = down ? Math.max(...short.map((o) => o.lo), 0) + 25 : Math.min(...short.map((o) => o.hi), 999) - 25;
        l.forEach((o) => { const beam = joined && o.g.value < 1, d = beam ? down : o.down, x = o.x + (d ? -4.500 : 4.500), y = beam ? tip : d ? o.lo + 25 : o.hi - 25; make('path', { d: 'M' + x + ' ' + (d ? o.hi : o.lo) + 'V' + y, class: 'is-stem' }); if (!beam && o.g.value < 1) for (let q = 0; q < (o.g.value < .5 ? 2 : 1); q++) make('path', { d: 'M' + x + ' ' + (y + (d ? -6 * q : 6 * q)) + (d ? 'c1 -7 8 -7 6 -15' : 'c1 7 8 7 6 15'), class: 'is-flag' }); });
        if (joined) { const a = short[0].x + side, b = short[short.length - 1].x + side, h = down ? -4 : 4; make('path', { d: 'M' + a + ' ' + tip + 'H' + b + 'v' + h + 'H' + a + 'z', class: 'is-ink' }); short.forEach((o, i) => { if (o.g.value > .4) return; const next = short[i + 1], to = next ? next.x + side : o.x + side - 8; if (next && next.g.value > .4 && i && short[i - 1].g.value < .4) return; const from = o.x + side, t2 = tip + h * 1.6; make('path', { d: 'M' + from + ' ' + t2 + 'H' + (next && next.g.value > .4 ? from + 8 : to) + 'v' + h + 'H' + from + 'z', class: 'is-ink' }); }); }
        if (l[0].g.three && l.length > 1) make('text', { x: (l[0].x + l[l.length - 1].x) / 2, y: down ? Math.min(H - 2, Math.max(...l.map((o) => o.lo)) + 37) : Math.max(9, Math.min(...l.map((o) => o.hi)) - 29), 'text-anchor': 'middle', class: 'is-tres' }, '3');
      });
      if (lit.size) light(lit);
    };
    const light = (ids) => s.querySelectorAll('[data-id]').forEach((e) => e.classList.toggle('is-on', ids.has(e.dataset.id)));
    new ResizeObserver(paint).observe(box); box.light = (ids) => light(new Set([...ids].map(String))); return box;
  }
  root.Studio936Partitura = { rhythm, draw };
})(typeof window !== 'undefined' ? window : globalThis);
