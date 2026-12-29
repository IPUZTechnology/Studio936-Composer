// node pruebas/portadas.prueba.mjs — las portadas de la Librería
import assert from 'node:assert/strict';
import { COLORES, ESCENAS, diseno, portada } from '../libreria/src/portadas.mjs';
const t = (n, f) => { try { f(); console.log('BIEN ', n); } catch (e) { console.log('FALLA', n, e.message); process.exitCode = 1; } };

t('cada canción tiene siempre la misma portada', () => assert.deepEqual(diseno('c1', 'Luna de enero'), diseno('c1', 'Luna de enero')));
t('lo que la persona eligió manda', () => { const d = diseno('c1', 'Luna de enero', { escena: 'planeta', colores: Object.keys(COLORES)[2] }); assert.equal(d.escena, 'planeta'); assert.equal(d.colores, Object.keys(COLORES)[2]); });
t('una elección que ya no existe no rompe nada', () => { const d = diseno('c1', 'X', { escena: 'no-existe', colores: 'tampoco' }); assert.ok(ESCENAS[d.escena] && COLORES[d.colores]); assert.ok(portada(d)); });
t('todos los dibujos salen en todos los colores, sin huecos', () => { for (const escena of Object.keys(ESCENAS)) for (const colores of Object.keys(COLORES)) { const s = portada({ escena, colores, semilla: 7 }); assert.ok(s.startsWith('<svg') && s.endsWith('</svg>'), escena); assert.ok(!/NaN|undefined|url\(#_/.test(s), escena + ' ' + colores); } });
t('dos portadas en la misma pantalla no comparten nombres internos', () => { const ids = (s) => [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]), d = diseno('a', 'a'), a = ids(portada(d)), b = ids(portada(d)); assert.ok(a.length && !a.some((x) => b.includes(x))); });
t('un nombre raro se escribe, no se ejecuta', () => { const s = portada(diseno('a', 'a'), { titulo: '<img src=x onerror=1> "&', autor: '<b>' }); assert.ok(!/<img|<b>/.test(s)); });
t('un nombre muy largo no se sale', () => assert.ok(!/NaN/.test(portada(diseno('a', 'a'), { titulo: 'palabra '.repeat(40) }))));
