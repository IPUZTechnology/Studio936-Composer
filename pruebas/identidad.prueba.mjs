// node pruebas/identidad.prueba.mjs — qué nombre se ve en cada canción, y cómo se junta lo de este equipo con lo de la cuenta.
import assert from 'node:assert/strict';
import { enBlanco, esMia, ficha, junta, ligera, vista } from '../identidad/src/datos.mjs';
import { partir, siglas } from '../identidad/src/letrero.mjs';
const look = { who: 'banda', form: 'sello', type: 'pesada', color: '#ff7d5c', people: [], logo: 'L', photo: 'F' }, rec = { ...ficha(ficha(null, 'Bruma', look, 1), 'Los del Puerto', look, 2), sube: false };
assert.deepEqual(rec.antes, ['Bruma']); assert(enBlanco('Autor no definido') && enBlanco(' ') && !enBlanco('Ana'));
// La canción sin nombre, la mía y la de un nombre anterior llevan la de la cuenta; la de otro artista conserva el suyo.
for (const autor of ['', 'Autor no definido', 'los del puerto', 'Bruma', 'Ana']) { const v = vista({ autor, rec, usuario: 'Ana' }); assert.equal(v.name, 'Los del Puerto'); assert.equal(v.form, 'sello'); assert.equal(v.de, 'cuenta'); }
const otro = vista({ autor: 'Otra Banda', rec, usuario: 'Ana' }); assert.deepEqual([otro.name, otro.form, otro.de], ['Otra Banda', 'letrero', 'otro']);
// La propia de la canción manda, con el nombre de la canción.
const propia = vista({ autor: 'Dúo Nuevo', propia: { ...look, form: 'portada' }, rec }); assert.deepEqual([propia.name, propia.form, propia.de], ['Dúo Nuevo', 'portada', 'cancion']);
// Sin escoger nada: el nombre de la cuenta; sin cuenta, vacío para invitar a ponerlo.
assert.equal(vista({ autor: '', rec: null, usuario: 'Ana' }).name, 'Ana'); assert.equal(vista({ autor: 'Autor no definido', rec: null }).name, ''); assert(!esMia('Otra Banda', rec, 'Ana'));
// La nube: lo de aquí que no ha subido gana; si ya subió, gana la nube; lo de aquí sube si la cuenta no tiene.
const alla = { name: 'De la nube', look: { ...look, type: 'firma' }, at: 9 }; assert.equal(junta({ ...rec, sube: true }, alla).name, 'Los del Puerto'); const j = junta(rec, alla); assert.deepEqual([j.name, j.look.type, j.sube, j.antes], ['De la nube', 'firma', false, ['Bruma', 'Los del Puerto']]);
assert.equal(junta(rec, { name: 'Ana', look: null, at: 0 }).sube, true); assert.deepEqual(junta(undefined, { name: 'Ana', look: null }), { name: 'Ana', look: null }); assert.deepEqual([ligera(look).logo, ligera(look).photo, ligera({ ...look, form: 'letrero' }).logo], ['L', '', '']);
// Los renglones: ninguno termina en palabra suelta, y siempre hay una forma de partir.
assert(partir('LOS HERMANOS DEL RÍO Y SU ORQUESTA'.split(' '), 4).every((r) => r.length <= 4 && r.slice(0, -1).every((x) => !/ (DEL|Y|SU)$|^(LOS|DEL|Y|SU)$/.test(x)))); assert.deepEqual(partir(['de', 'la'], 1), [['de la']]);
assert.equal(siglas('Los Hermanos del Río'), 'HR'); assert.equal(siglas('ñandú'), 'Ñ'); assert.equal(siglas('La'), 'L'); assert.equal(siglas(''), '9'); console.log('TODO BIEN');
