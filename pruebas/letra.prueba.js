// La letra sobre la melodía: node pruebas/letra.prueba.js
const L = require('../js/letra.js'), assert = require('assert'), sp = (t) => t.split(' ').map((w) => L.split(w).join('-')).join(' ');
assert.equal(sp('Quizás no pueda ser este el lugar pues solo vine aquí a despertar oooohhh tiempo de la verdad'), 'Qui-zás no pue-da ser es-te el lu-gar pues so-lo vi-ne a-quí a des-per-tar oooohhh tiem-po de la ver-dad');
assert.equal(sp('Recibí luz eterna padre soy yo y allá realidad descalzos Madre Gaia Conectando volviendo unidad'), 'Re-ci-bí luz e-ter-na pa-dre soy yo y a-llá re-a-li-dad des-cal-zos Ma-dre Ga-ia Co-nec-tan-do vol-vien-do u-ni-dad');
assert.equal(sp('camino abrirá corazón alquimia florecerá vuelta ríe baila propia siempre encendida magia genio guitarra construir pingüino leer día'), 'ca-mi-no a-bri-rá co-ra-zón al-qui-mia flo-re-ce-rá vuel-ta rí-e bai-la pro-pia siem-pre en-cen-di-da ma-gia ge-nio gui-ta-rra cons-truir pin-güi-no le-er dí-a');
const syl = L.syllables('Quizás no pueda ser\nEste el lugar'), n = (at, syllable = '') => ({ bar: Math.floor(at / 4), beat: at % 4, duration: 1, midi: 60, syllable }), txt = (l) => l.map((x) => x.syllable).join('|');
assert.equal(syl.length, 11); assert.equal(syl[6].line, 1);
let l = []; [0, 1, 2, 3].forEach((t) => { l = L.give(l.concat(n(t)), syl, [t], L.next(l, syl, t)); }); assert.equal(txt(l), 'Qui-|zás|no|pue-');
assert.equal(L.next(l, syl, 4), 4); assert.equal(L.next(l, syl, 2), 2, 'al volver atrás, vuelve la sílaba');
const h = L.hold(l, syl, 2); assert.equal(txt(h), 'Qui-||zás|no', 'alargar corre lo que sigue'); assert.equal(L.next(h, syl, 4), 3);
assert.equal(L.hold(l, syl, 1), null, 'la primera nota no tiene qué alargar');
const j = L.joinNext(l, syl, 3); assert.equal(txt(j), 'Qui-|zás|no pue-|da', 'juntar'); assert.equal(L.next(j, syl, 4), 5);
assert.equal(txt(L.joinNext(l, syl, 1)), 'Quizás|no|pue-|da');
assert.equal(txt(L.give(l, syl, [1], 1)), txt(l), 'corregir una nota no mueve la letra');
assert.equal(txt(L.give(l.concat(n(1.5)), syl, [1.5], 2)), 'Qui-|zás|no|pue-|da', 'meter una nota corre lo que sigue');
assert.equal(L.next([n(0, 'Qui-'), n(1, 'zás')], syl, 9), 2, 'reconoce lo escrito antes'); assert.equal(txt(L.give([n(0, 'La'), n(1)], syl, [1], 0)), 'La|Qui-', 'no toca lo escrito a mano');
assert.equal(txt(L.give([n(0), n(1)], L.syllables('Sol'), [0, 1], 0)), 'Sol|', 'si sobra melodía, queda sin sílaba');
console.log('TODO BIEN');
// Un tarareo nunca queda en otro alfabeto
for (const [a, b] of [['گابابابا برا', 'gabababa bra'], ['تارارارا', 'tarararara'.slice(0, 8)], ['بببب', 'babababa'.slice(0, 7)], ['ла-ла-ла', 'la-la-la'], ['ラララ', 'rarara'], ['ババパ', 'babapa'], ['라라라', 'rarara'], ['बाबाबा', 'bababa'], ['λαλα', 'lala'], ['啦啦', 'lala'], ['Canción ñandú', 'Canción ñandú']]) { const r = L.latin(a); assert(!L.foreign(r), a + ' ' + r); assert.equal(r, b); }
assert(L.hummed('گابابابابابابابابابابا برا')); assert(!L.hummed('Я помню чудное мгновенье передо мной явилась ты'), 'una letra de verdad no es un tarareo');
const r0 = [n(0, 'گابابابابابابابابابابا'), n(1, 'برا'), n(2), n(3), n(4)], r1 = L.repair(r0); assert.equal(txt(r1), 'ga-|ba-|ba-|ba|bra'); assert.deepEqual(r1.map((x) => [x.bar, x.beat, x.duration, x.midi]), r0.map((x) => [x.bar, x.beat, x.duration, x.midi]), 'las notas no se mueven');
assert.equal(txt(L.repair([n(0, 'Luna'), n(1, 'لالالالا'), n(2), n(3, 'ven')])), 'Luna|la-|la|ven', 'lo que ya estaba bien no se toca');
assert.equal(L.repair(r1), null); assert.equal(L.repair(r0.map((x) => ({ ...x, asis: 1 }))), null, 'si se deshizo, no insiste'); assert.equal(L.repair([n(0, 'Я'), n(1, 'помню'), n(2, 'чудное')]), null);
// La puerta de la IA: Cántalo pregunta otra vez en el idioma del estudio; un karaoke en otro idioma queda como es
(async () => {
  const vm = require('vm'), asked = [], go = async (answers, lang, own) => { asked.length = 0; const w = { Studio936Letra: L }; vm.runInNewContext(require('fs').readFileSync(__dirname + '/../js/ia.js', 'utf8'), { window: w, document: { documentElement: { lang: 'es' } }, URLSearchParams, AbortSignal, fetch: async (u) => { asked.push(new URL(u).searchParams.get('lang')); const a = answers.shift(); return a ? { ok: true, json: async () => ({ lang: a[0], words: a[1].map((t, i) => [t, i, i + 1]) }) } : { ok: false, json: async () => ({ error: 'no_respondio' }) }; } }); return (await w.Studio936IA.lyrics(null, lang, '', own)).words.map((x) => x[0]).join(' '); };
  assert.equal(await go([['fa', ['گابابابا', 'برا']], ['es', ['Tararara', 'ra']]], '', true), 'Tararara ra'); assert.deepEqual(asked, [null, 'es']);
  assert.equal(await go([['fa', ['گابابابا', 'برا']], null], '', true), 'gabababa bra', 'si la segunda vez falla, no se pierde'); assert.equal(await go([['fa', ['گابابابا', 'برا']], ['es', []]], '', true), 'gabababa bra');
  assert.equal(await go([['es', ['Luna', 'ven']]], '', true), 'Luna ven'); assert.equal(asked.length, 1, 'lo normal se oye una sola vez');
  assert.equal(await go([['ru', ['Я', 'помню', 'чудное']]], '', false), 'Я помню чудное'); assert.equal(await go([['ru', ['Я', 'помню', 'чудное', 'мгновенье']]], '', true), 'Я помню чудное мгновенье', 'quien canta de verdad en otro idioma lo conserva'); assert.equal(asked.length, 1); assert.equal(await go([['fa', ['ترا', 'ری', 'را']], null], '', true), 'tra ri ra'); assert.equal(await go([['fa', ['بابابابا']]], '', false), 'babababa');
  console.log('NUESTRAS LETRAS BIEN');
})().catch((e) => { console.error(e); process.exit(1); });
