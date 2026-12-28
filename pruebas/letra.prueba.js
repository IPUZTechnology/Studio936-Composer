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
