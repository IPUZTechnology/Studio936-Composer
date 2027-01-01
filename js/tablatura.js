// La tablatura: dónde se toca cada nota de la melodía en la guitarra, el bajo o el ukelele, y su dibujo.
// Escoge el camino más cómodo para la mano: cerca del puente de cejilla, con pocos saltos. Se prueba en pruebas/tablatura.prueba.js.
(function (root) {
  'use strict';
  const TOP = 12;
  const spots = (midi, open, top) => open.map((o, k) => ({ k, f: midi - o })).filter((s) => s.f >= 0 && s.f <= top);
  const reach = (s) => s.f * .12 + Math.max(0, s.f - 7) * .4;
  // midis: la melodía en orden. open: las cuerdas al aire, de la primera a la última. Devuelve [{ k, f }] (k: cuerda desde 0).
  // La melodía entera sube o baja de octava si así queda en un lugar cómodo; una nota que no quepa se dobla sola.
  function place(midis, open, top = TOP) {
    if (!midis.length || !open?.length) return []; let move = 0, best = Infinity;
    for (const o of [0, -12, 12, -24, 24, -36]) { const c = midis.reduce((n, m) => n + Math.min(20, ...spots(m + o, open, top).map((s) => reach(s) + s.k * .22)), 0) + midis.length * Math.max(0, Math.abs(o) / 12 - 1) * .6; if (c < best - midis.length * .02) { best = c; move = o; } }
    const rows = midis.map((m) => { let n = m + move, s = spots(n, open, top), lo = Math.min(...open), i = 0; while (!s.length && i++ < 8) { n += n < lo ? 12 : -12; s = spots(n, open, top); } return s.length ? s.map((x) => ({ ...x, cost: Infinity, from: null })) : null; });
    let prev = null; const path = midis.map(() => null);
    rows.forEach((row) => { if (!row) return; row.forEach((s) => { if (!prev) { s.cost = reach(s); s.hand = s.f || 2; return; } prev.forEach((p) => { const jump = s.f ? Math.abs(s.f - p.hand) : 0, c = p.cost + reach(s) + jump * .15 + Math.max(0, jump - 3) * .9 + Math.abs(s.k - p.k) * .22; if (c < s.cost) { s.cost = c; s.from = p; s.hand = s.f || p.hand; } }); }); prev = row; });
    let now = prev && prev.reduce((a, b) => (b.cost < a.cost ? b : a)); for (let i = rows.length - 1; i >= 0 && now; i--) if (rows[i]) { path[i] = { k: now.k, f: now.f }; now = now.from; }
    return path;
  }
  // Lo que toca un instrumento: grupos de notas a la vez, [[midi…]…], en su altura real. Cada nota en una cuerda distinta y al alcance de la mano.
  // Devuelve por grupo [{ k, f } o null…] en el mismo orden. Una nota que no cabe en el instrumento se dobla; la que no alcance la mano, null.
  function hands(groups, open, top = 19) {
    const lo = Math.min(...open), hi = Math.max(...open) + top, fold = (m) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; };
    const shapes = new Map(), forms = (midis) => {
      const id = midis.join(); if (shapes.has(id)) return shapes.get(id); const n = midis.map(fold), order = n.map((_, i) => i).sort((a, b) => n[b] - n[a]); let out = [];
      const walk = (i, used, min, max, skip, got) => { if (out.length > 400) return; if (i === order.length) { out.push({ got: got.slice(), hand: max ? min : 0, cost: skip * 6 + (max ? (max - min) * .5 + min * .16 + Math.max(0, min - 7) * .12 : 0) + got.reduce((c, s) => c + (s && s.f ? .12 : 0), 0) }); return; }
        const at = order[i]; let any = false; spots(n[at], open, top).forEach((s) => { if (used & 1 << s.k) return; const a = s.f ? Math.min(min, s.f) : min, b = Math.max(max, s.f); if (b && b - a > 4) return; any = true; got[at] = { k: s.k, f: s.f }; walk(i + 1, used | 1 << s.k, a, b, skip, got); }); if (!any) { got[at] = null; walk(i + 1, used, min, max, skip + 1, got); } got[at] = null; };
      walk(0, 0, 99, 0, 0, n.map(() => null)); out = out.sort((a, b) => a.cost - b.cost).slice(0, 24); shapes.set(id, out); return out;
    };
    let prev = null; const rows = groups.map((g) => { const row = forms(g).map((x) => ({ ...x, sum: Infinity, from: null, at: x.hand })); row.forEach((s) => { if (!prev) { s.sum = s.cost; s.at = s.hand || 2; return; } prev.forEach((p) => { const jump = s.hand ? Math.abs(s.hand - p.at) : 0, same = s.got.length === 1 && p.got.length === 1 && s.got[0] && p.got[0] && s.got[0].k === p.got[0].k ? .06 : 0, c = p.sum + s.cost + jump * .22 + Math.max(0, jump - 3) * .5 + same; if (c < s.sum) { s.sum = c; s.from = p; s.at = s.hand || p.at; } }); }); return (prev = row); });
    let now = prev && prev.reduce((a, b) => (b.sum < a.sum ? b : a)); const out = []; for (let i = rows.length - 1; i >= 0; i--) { out[i] = now.got; now = now.from; } return out;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { place, hands }; return; }
  // Cuatro compases, alineados con el pentagrama de arriba. notes: [{ id, bar, beat, k, f }] con bar desde 0.
  const NS = 'http://www.w3.org/2000/svg', GAP = 15, PAD = 11;
  function draw(names, notes, bars, cols = 4) {
    const box = document.createElement('div'); box.className = 's936tab'; box.setAttribute('role', 'img'); const say = notes.map((n) => 'cuerda ' + (n.k + 1) + (n.f ? ' traste ' + n.f : ' al aire')).join(', '); box.setAttribute('aria-label', 'Tablatura: ' + (say || 'sin notas en estos compases'));
    const s = document.createElementNS(NS, 'svg'), H = PAD * 2 + GAP * (names.length - 1), make = (tag, at, text) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); if (text !== undefined) e.textContent = text; s.append(e); return e; }; s.setAttribute('height', H); box.append(s);
    const paint = () => {
      const w = box.clientWidth; if (!w) return; const lit = new Set([...s.querySelectorAll('.is-on')].map((e) => e.dataset.id)), bar = w / cols, end = bar * bars; s.replaceChildren(); s.setAttribute('width', w); s.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
      names.forEach((_, k) => make('path', { d: 'M0 ' + (PAD + k * GAP) + 'H' + end, class: 'is-line' })); for (let b = 0; b <= bars; b++) make('path', { d: 'M' + Math.min(end - .5, Math.max(.5, b * bar)) + ' ' + PAD + 'V' + (H - PAD), class: 'is-line' });
      names.forEach((n, k) => make('text', { x: 4, y: PAD + k * GAP - 3, class: 'is-name' }, n));
      notes.forEach((n) => { const lead = n.bar ? 0 : 16, x = n.bar * bar + lead + n.beat * (bar - lead) / (root.Studio936Compas?.n?.() || 4) + 18, y = PAD + n.k * GAP, t = String(n.f); make('rect', { x: x - 5 - t.length * 5, y: y - 8, width: 10 + t.length * 10, height: 16, rx: 5, class: 'is-back', 'data-id': n.id }); make('text', { x, y: y + 5.5, 'text-anchor': 'middle', class: 'is-note', 'data-id': n.id }, t); });
      if (lit.size) light(lit);
    };
    const light = (ids) => s.querySelectorAll('[data-id]').forEach((e) => e.classList.toggle('is-on', ids.has(e.dataset.id)));
    new ResizeObserver(paint).observe(box); box.light = (ids) => light(new Set([...ids].map(String))); return box;
  }
  root.Studio936Tablatura = { place, hands, draw };
})(typeof window !== 'undefined' ? window : globalThis);
