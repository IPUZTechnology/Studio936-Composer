// La letra sobre la melodía: parte la letra en sílabas y le da a cada nota la suya.
// Cada nota recuerda qué sílabas lleva (s: la primera, e: la última). Una nota sin sílaba alarga la anterior.
(function (root) {
  'use strict';
  const V = 'aeiouáéíóúüàèìòùâêîôûãõäëïöy', STRONG = 'aeoáéíóúàèìòùâêîôûãõ', PAIRS = /^(?:[pbcgftd]r|[pbcgf]l|ch|ll|rr|qu|[bcdfglmnprstvz]h)$/;
  // Español: se-pa-ra dip-ton-gos de hia-tos y no parte ch, ll, rr, qu, ni pr, bl, tr…
  function split(word) {
    const w = word.toLowerCase(), n = w.length, vowel = (i) => {
      const c = w[i]; if (!c || !V.includes(c)) return false;
      if (c === 'y') return !V.replace('y', '').includes(w[i + 1] || '-');                  // «y», «soy»; pero no «yo»
      if (c === 'u' && /[qg]/.test(w[i - 1] || '') && /[eiéí]/.test(w[i + 1] || '')) return false; // qui, gue: la u no suena
      return !(c === 'i' && i && 'aeo'.includes(w[i - 1]) && 'aeoáéó'.includes(w[i + 1] || '-')); // Ga-ia
    };
    const cores = []; for (let i = 0; i < n; i++) if (vowel(i)) {
      const last = cores[cores.length - 1];
      if (last && last[1] === i - 1) { const a = w[i - 1], b = w[i], apart = STRONG.includes(a) && STRONG.includes(b) && !(a === b && (w[i + 1] === b || w[i - 2] === b)); if (!apart) { last[1] = i; continue; } } // «oooh» es una sola
      cores.push([i, i]);
    }
    if (cores.length < 2) return [word];
    const cuts = []; for (let k = 1; k < cores.length; k++) { const a = cores[k - 1][1] + 1, b = cores[k][0], c = w.slice(a, b); cuts.push(c.length < 2 ? a : PAIRS.test(c.slice(-2)) ? b - 2 : b - 1); }
    return [0, ...cuts].map((c, i) => word.slice(c, cuts[i]));
  }
  // [{text, join, line}] join: la palabra sigue en la próxima sílaba.
  function syllables(text) {
    const out = []; String(text || '').split(/\n+/).map((l) => l.trim()).filter(Boolean).forEach((line, n) => line.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).forEach((w) => { const p = split(w); p.forEach((t, i) => out.push({ text: t, join: i < p.length - 1, line: n })); }));
    return out;
  }
  const pos = (n) => n.bar * (root.Studio936Compas?.n?.() || 4) + n.beat, sorted = (l) => l.slice().sort((a, b) => pos(a) - pos(b)), plain = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\d]/gu, '');
  function textOf(syl, s, e) { let t = ''; for (let i = s; i <= e && i < syl.length; i++) t += syl[i].text + (syl[i].join ? (i === e ? '-' : '') : i === e ? '' : ' '); return t; }
  const put = (n, syl, s, e) => (s >= 0 && s < syl.length ? { ...n, syllable: textOf(syl, s, Math.min(e, syl.length - 1)), s, e: Math.min(e, syl.length - 1) } : clear(n));
  function clear(n) { const { s, e, ...rest } = n; return { ...rest, syllable: '' }; }
  // Reconoce qué sílaba lleva cada nota, también en melodías escritas antes o a mano.
  function index(list, syl) {
    let at = 0; return sorted(list).map((n) => {
      if (!plain(n.syllable)) return n; const { s, e, ...rest } = n;
      if (s != null && plain(textOf(syl, s, e)) === plain(n.syllable)) { at = e + 1; return n; }
      for (let i = at; i < Math.min(syl.length, at + 12); i++) for (let j = i; j < Math.min(syl.length, i + 3); j++) if (plain(textOf(syl, i, j)) === plain(n.syllable)) { at = j + 1; return { ...rest, s: i, e: j }; }
      return rest;
    });
  }
  // La sílaba que sigue al llegar a ese tiempo.
  function next(list, syl, at) { let k = 0; index(list, syl).forEach((n) => { if (n.e != null && pos(n) < at - 1e-6) k = n.e + 1; }); return k; }
  const shift = (list, syl, after, d) => (d ? list.map((n) => (n.s != null && pos(n) > after + 1e-6 ? put(n, syl, n.s + d, n.e + d) : n)) : list);
  // Da a las notas nuevas (starts) las sílabas desde k; lo que sigue se corre solo si chocaría.
  function give(list, syl, starts, k) {
    const mine = (n) => starts.some((s) => Math.abs(s - pos(n)) < 1e-6), out = index(list, syl).map((n) => (mine(n) ? put(n, syl, k, k++) : n)), end = Math.max(...starts), after = out.find((n) => n.s != null && pos(n) > end + 1e-6);
    return after && after.s < k ? shift(out, syl, end, k - after.s) : out;
  }
  const lastBefore = (list, at) => sorted(list).filter((n) => pos(n) < at - 1e-6).pop();
  // La última nota sigue en la sílaba anterior: la suya pasa a la nota que viene.
  function hold(list, syl, at) {
    const all = index(list, syl), n = lastBefore(all, at); if (!n || n.s == null || !all.some((m) => m.s != null && pos(m) < pos(n))) return null; const d = n.s - n.e - 1;
    return shift(all, syl, pos(n), d).map((m) => (pos(m) === pos(n) ? clear(m) : m));
  }
  // La última nota lleva también la sílaba que sigue: «ne‿a».
  function joinNext(list, syl, at) {
    const all = index(list, syl), n = lastBefore(all, at); if (!n || n.s == null || n.e + 1 >= syl.length) return null; const after = all.find((m) => m.s != null && pos(m) > pos(n));
    return shift(all, syl, pos(n), after && after.s <= n.e + 1 ? 1 : 0).map((m) => (pos(m) === pos(n) ? put(m, syl, n.s, n.e + 1) : m));
  }
  const api = { split, syllables, index, next, give, hold, joinNext, textOf };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // La letra de una parte. Los textos de muestra («Escribe aquí la letra…») no son letra.
  api.of = function (key) {
    const type = String(key).replace(/__occ\d+$/, ''), empty = ['intro', 'verse4', 'interlude', 'bridge', 'solo', 'outro']; let t = '';
    try { t = (root.Studio936AppBridge?.getEditorState?.()?.lyrics || JSON.parse(localStorage.getItem('studio936ComposerV25SongStructure') || '{}').lyrics || {})[type] || ''; } catch (_) {}
    try { if (empty.includes(type) && t.trim() === root.Studio936SongModel.defaultLyrics()[type].trim()) t = ''; } catch (_) {}
    return syllables(t);
  };
  root.Studio936Letra = api;
})(typeof window !== 'undefined' ? window : globalThis);
