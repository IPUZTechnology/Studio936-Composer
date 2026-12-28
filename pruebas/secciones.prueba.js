// node pruebas/secciones.prueba.js
const assert = require('assert'), { toggle } = require('../js/secciones.js'), k = ['intro', 'verse', 'chorus', 'chorus__occ1'];
assert.deepEqual(toggle(k, [], 'verse'), ['intro', 'chorus', 'chorus__occ1']); // sola
assert.deepEqual(toggle(k, ['intro', 'chorus', 'chorus__occ1'], 'intro'), ['chorus', 'chorus__occ1']); // sumar otra
assert.deepEqual(toggle(k, ['chorus', 'chorus__occ1'], 'intro'), ['chorus', 'chorus__occ1', 'intro']); // quitarla
assert.deepEqual(toggle(k, ['intro', 'chorus', 'chorus__occ1'], 'verse'), []); // quitar la última: vuelven todas
assert.deepEqual(toggle(k, ['otra'], 'verse'), ['intro', 'chorus', 'chorus__occ1']); // lo de una parte que ya no existe no cuenta
console.log('TODO BIEN');
