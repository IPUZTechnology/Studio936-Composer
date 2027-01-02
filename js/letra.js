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
  // ── Siempre en nuestras letras ──
  // Al oír un tarareo («ba ba ba») la IA a veces adivina otro idioma y lo escribe en árabe, ruso o japonés. Aquí se pasa, por su sonido, a letras latinas.
  const FAR = /(?![\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}])\p{L}/u, foreign = (t) => FAR.test(String(t || ''));
  const pairs = (a, b) => Object.fromEntries([...a].map((c, i) => [c, b.split(' ')[i]]));
  const SOUND = {
    ...pairs('ابپتثجچحخدذرزژسشصضطظعغفقکكگلمنهةوؤیيىئآأإءں', 'a b p t s y ch j j d d r s y s sh s d t s a g f k k k g l m n h a u u i i a i a a i a n'),
    ...pairs('אבגדהוזחטיכךלמםנןסעפףצץקרשת', 'a b g d h u s j t i k k l m m n n s a p f ts ts k r sh t'),
    ...pairs('абвгґдеёєжзиіїйклмнопрстуўфхцчшщыэюя', 'a b v g g d e yo ye y s i i yi i k l m n o p r s t u u f j ts ch sh sh i e yu ya'), ъ: '', ь: '',
    ...pairs('αβγδεζηθικλμνξοπρσςτυφχψω', 'a v g d e s i t i k l m n x o p r s s t i f j ps o')
  };
  const HINDI = pairs('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह', 'k k g g n ch ch y y ñ t t d d n t t d d n p f b b m y r l v sh sh s h'), SIGN = pairs('ािीुूेैोौृ', 'a i i u u e ai o au ri'), ALONE = pairs('अआइईउऊएऐओऔ', 'a a i i u u e ai o au');
  const KANA = pairs('あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょぁぃぅぇぉ', 'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa o n  ya yu yo a i u e o'), THICK = { k: 'g', s: 's', t: 'd', h: 'b', f: 'b', c: 'y' };
  const H1 = 'g kk n d tt r m b pp s ss  ch ch ch k t p h'.split(' '), H2 = 'a e ya ye o e yo ye o wa we we yo u wo we wi yu u ui i'.split(' '), H3 = ' k k k n n n t l k m l l l p l m p p t t ng t t k t p t'.split(' ');
  function word(w) {
    let out = ''; const l = [...w.normalize('NFC').toLowerCase()]; l.forEach((c, i) => {
      const code = c.charCodeAt(0), kana = code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 96) : c, [base, mark] = kana.normalize('NFD');
      if (code >= 0xac00 && code <= 0xd7a3) { const k = code - 0xac00; out += H1[Math.floor(k / 588)] + H2[Math.floor(k % 588 / 28)] + H3[k % 28]; }
      else if (KANA[base] != null) { const s = KANA[base]; out += mark === '\u309a' ? 'p' + s.slice(1) : mark ? (THICK[s[0]] || s[0]) + s.slice(/^(sh|ch|ts)/.test(s) ? 2 : 1) : s; }
      else if (HINDI[c]) out += HINDI[c] + (SIGN[l[i + 1]] || l[i + 1] === '्' ? '' : 'a');
      else if (c === 'ं' || c === 'ँ') out += 'n'; else if (SIGN[c] || ALONE[c]) out += SIGN[c] || ALONE[c];
      else if (SOUND[c] != null) { const s = SOUND[c], p = out.slice(-1); // el árabe y el hebreo no escriben las vocales cortas: se pone una «a» donde no se podría cantar
        if (/[\u0590-\u06ff]/.test(c) && /^[^aeiou]/.test(s) && /[^aeiou]/.test(p) && !(/[pbtdkgf]/.test(p) && /^[rl]/.test(s))) out += 'a'; out += s; }
      else if (/\p{M}/u.test(c) || c === 'ー') { /* un signo suelto no suena */ } else if (foreign(c)) out += /\p{Script=Han}/u.test(c) ? 'la' : out.endsWith('la') ? '' : 'la'; else out += c;
    });
    if (/\p{L}/u.test(out) && !/[aeiouáéíóú]/i.test(out)) out += 'a'; return out.replace(/a{3,}/g, 'aa');
  }
  const latin = (text) => String(text || '').split(/(\s+|-)/).map((w) => (foreign(w) ? word(w) : w)).join('');
  // ¿Es un tarareo? Casi todo es la misma sílaba, o unas pocas que vuelven. Una letra de verdad en otro idioma no lo es, y no se toca. few: tres o cuatro sílabas sueltas también cuentan.
  function hummed(text, few) { const l = syllables(latin(text)).map((s) => plain(s.text)), n = {}; l.forEach((s) => { n[s] = (n[s] || 0) + 1; }); if (l.length < 5 && few) return l.length > 0; return l.length > 3 && (Math.max(...Object.values(n)) / l.length >= .6 || (l.length > 5 && Object.keys(n).length <= l.length / 2)); }
  // El tarareo que ya quedó en otro alfabeto: una sílaba por nota, sin mover ni una nota. Devuelve la lista nueva, o null si no hay nada que corregir.
  function repair(list) {
    const l = sorted(list), odd = (n) => !n.asis && foreign(n.syllable), said = (a) => a.map((n) => String(n.syllable || '')).filter(Boolean).map((s) => (s.endsWith('-') ? s.slice(0, -1) : s + ' ')).join(''); if (!hummed(said(l.filter(odd)))) return null;
    const out = l.slice(); for (let i = 0; i < l.length; i++) {
      if (!odd(l[i])) continue; let z = i + 1; while (z < l.length && (odd(l[z]) || !l[z].syllable)) z++;
      const s = syllables(latin(said(l.slice(i, z)))); for (let k = 1; s.length > z - i && k < s.length;) { if (plain(s[k].text) === plain(s[k - 1].text)) { s[k - 1].join = s[k].join; s.splice(k, 1); } else k++; } // sobran «ba»: una por nota basta
      for (let k = i; k < z; k++) { const { s: a, e: b, ...n } = l[k]; out[k] = { ...n, syllable: k - i >= s.length ? '' : textOf(s, k - i, k === z - 1 ? s.length - 1 : k - i) }; } i = z - 1;
    }
    return out;
  }
  const api = { split, syllables, index, next, give, hold, joinNext, textOf, foreign, latin, hummed, repair };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // La letra de una parte. Los textos de muestra («Escribe aquí la letra…») no son letra.
  api.of = function (key) {
    const type = String(key).replace(/__occ\d+$/, ''), empty = ['intro', 'verse4', 'interlude', 'bridge', 'solo', 'outro']; let t = '';
    try { t = (root.Studio936AppBridge?.getEditorState?.()?.lyrics || JSON.parse(localStorage.getItem('studio936ComposerV25SongStructure') || '{}').lyrics || {})[type] || ''; } catch (_) {}
    try { if (empty.includes(type) && t.trim() === root.Studio936SongModel.defaultLyrics()[type].trim()) t = ''; } catch (_) {}
    return syllables(t);
  };
  root.Studio936Letra = api;

  // Una canción que ya tenía el tarareo en otro alfabeto se corrige al abrirla, y se dice. «Deshacer» la deja como estaba y no se vuelve a tocar.
  const NOTES = 's936_section_pentagram_v1', notes = () => { try { return JSON.parse(localStorage.getItem(NOTES) || '{}') || {}; } catch (_) { return {}; } };
  function mend() {
    const P = root.Studio936Pentagram, say = root.Studio936Tono?.say; if (!P?.setNotes || !say) return; const all = notes(), was = []; // en Cántalo no hay pentagrama: allá lo corrige su propia sesión
    Object.keys(all).forEach((key) => { const l = all[key]?.notes, r = !key.includes('__quitada_') && Array.isArray(l) && repair(l); if (r) { was.push([key, l, JSON.stringify(r)]); P.setNotes(key, r); } }); if (!was.length) return;
    const draw = () => root.dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })), en = document.documentElement.lang === 'en'; draw();
    say(en ? ['Your humming was in another alphabet', 'It is now written in our letters, on the same notes. Save the song to keep it.'] : ['Tu tarareo estaba en otro alfabeto', 'Ya quedó en nuestras letras, en las mismas notas. Guarda la canción para que quede así.'], '', () => {
      const now = notes(); was.forEach(([key, l, r]) => { if (JSON.stringify(now[key]?.notes) === r) P.setNotes(key, l.map((n) => (foreign(n.syllable) ? { ...n, asis: 1 } : n))); }); draw(); root.Studio936Tono.close();
    });
  }
  let soon = 0; const look = () => { clearTimeout(soon); soon = setTimeout(mend, 400); };
  root.addEventListener?.('load', look); ['studio936:chart-drawn', 'studio936:chart-mounted'].forEach((n) => root.addEventListener?.(n, look));
})(typeof window !== 'undefined' ? window : globalThis);
