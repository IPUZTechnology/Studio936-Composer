// Mapas para los acordes que no están en el catálogo del Chart (m9, maj9, add9, dim, sus2, 6, 7b9…).
// Busca posiciones que quepan en una mano y solo devuelve las que tienen exactamente las notas del
// acorde. Los trastes van como en el Chart: de la cuerda aguda a la grave, "X" = no se toca.
(function (root) {
  'use strict';
  const INST = {
    guitar: { open: [40, 45, 50, 55, 59, 64], top: 12, reach: 3, min: 4, roots: [0, 1, 2], names: ['Raíz en 6.ª cuerda', 'Raíz en 5.ª cuerda', 'Raíz en 4.ª cuerda'] },
    ukulele: { open: [67, 60, 64, 69], top: 9, reach: 4, min: 4, roots: null },
    tiple: { get open() { return TIPLE().open(); }, top: 9, reach: 4, min: 4, roots: null } // sus cuatro órdenes, con la afinación escogida
  };
  const TIPLE = () => root.Studio936Tiple || require('./tiple.js');
  const mod = (n) => ((n % 12) + 12) % 12, cache = {};

  // Dedos que pide: la cejilla (desde el traste más bajo) cuenta como uno.
  function fingers(f) {
    const down = f.filter((x) => x > 0); if (!down.length) return 0; const low = Math.min(...down), first = f.indexOf(low), last = f.lastIndexOf(low), same = down.filter((x) => x === low).length;
    const bar = same > 1 && !f.slice(first, last + 1).some((x) => x === 0); return down.length - (bar ? same - 1 : 0);
  }
  function search(chord, inst) {
    const I = INST[inst], n = I.open.length, must = [...chord.tones], fifth = mod(chord.root + 7), out = [];
    // Lo que se puede dejar por fuera sin perder el carácter del acorde.
    const need = must.filter((p) => !(p === fifth && must.length > 3) && !(chord.eleven && p === mod(chord.root + 4))); if (!I.roots && need.length > 4) need.splice(need.indexOf(chord.root), 1);
    const spots = I.open.map((o) => { const l = [null]; for (let f = 0; f <= I.top + I.reach; f++) if (chord.tones.has(mod(o + f))) l.push(f); return l; });
    const seen = new Set();
    for (let at = 1; at <= I.top; at++) {
      const opts = spots.map((l) => l.filter((f) => f === null || f === 0 || (f >= at && f <= at + I.reach))), pick = new Array(n);
      (function go(i) {
        if (i < n) { for (const f of opts[i]) { if (f === null && !I.roots) continue; pick[i] = f; go(i + 1); } return; }
        const on = pick.map((f, k) => (f === null ? -1 : k)).filter((k) => k >= 0); if (on.length < I.min) return;
        const down = pick.filter((f) => f > 0), low = down.length ? Math.min(...down) : 0, high = down.length ? Math.max(...down) : 0; if (down.length && low !== at) return; if (!down.length && at > 1) return;
        const id = pick.join(); if (seen.has(id)) return;
        if (I.roots && (!I.roots.includes(on[0]) || mod(I.open[on[0]] + pick[on[0]]) !== chord.root)) return;
        const pcs = on.map((k) => mod(I.open[k] + pick[k])), has = new Set(pcs); if (need.some((p) => !has.has(p))) return;
        const hand = fingers(pick); if (hand > 4) return; const open = on.some((k) => pick[k] === 0); if (open && high > 4) return;
        const holes = on[on.length - 1] - on[0] + 1 - on.length; if (holes > 1) return; const midis = on.map((k) => I.open[k] + pick[k]); if (I.roots && new Set(midis).size < midis.length) return;
        // Segundas muy abajo suenan sucias.
        const sorted = [...midis].sort((a, b) => a - b); if (I.roots && sorted.some((m, k) => k && m - sorted[k - 1] < 3 && sorted[k - 1] < 50)) return;
        seen.add(id); const twice = pcs.filter((p) => p !== chord.root && p !== fifth).length - new Set(pcs.filter((p) => p !== chord.root && p !== fifth)).size, mudas = n - on.length - on[0];
        const cost = low * .55 + (high - low) * 1.1 + hand * .8 + holes * (on[0] === 0 && pick[1] === null ? 1.8 : 3.2) + twice * 1.2 + (has.has(fifth) || !must.includes(fifth) ? 0 : .5) + Math.max(0, 5 - on.length) * .5 + (mudas > 1 ? .8 : 0) - (open && high <= 3 ? .8 : 0);
        out.push({ frets: pick.map((f) => (f === null ? 'X' : f)).reverse(), cost, at: low, from: on[0] });
      })(0);
    }
    out.sort((a, b) => a.cost - b.cost); const kept = [];
    out.forEach((v) => { if (kept.length < 6 && v.cost < out[0].cost + 8 && !kept.some((k) => k.from === v.from && Math.abs(k.at - v.at) < 3)) kept.push(v); });
    return kept.map((v) => ({ frets: v.frets, label: I.names ? I.names[v.from] : v.at ? 'Traste ' + v.at : 'Al aire' }));
  }
  function find(name, inst, parse) {
    const read = parse || (root.Studio936Acordes && root.Studio936Acordes.parse), clean = String(name || '').trim(), id = inst + (inst === 'tiple' ? TIPLE().tuning() : '') + clean; if (!INST[inst] || !read) return [];
    if (!cache[id]) { const c = read(clean); if (c) c.eleven = /11/.test(clean) && !/#11/.test(clean) && c.kind === 'dom'; cache[id] = c ? search(c, inst) : []; }
    return cache[id].map((v) => ({ ...v, frets: [...v.frets] }));
  }
  const API = { find }; if (typeof module !== 'undefined') module.exports = API; else root.Studio936Mapas = API;
})(typeof window !== 'undefined' ? window : globalThis);
